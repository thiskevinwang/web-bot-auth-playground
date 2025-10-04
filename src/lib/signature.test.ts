/**
 * Tests for RFC9421 HTTP Message Signatures Library
 * Run with: bun test
 */

import { describe, test, expect } from "bun:test";
import {
  parseSignatureInput,
  parseSignature,
  buildSignatureBase,
  signRequest,
  verifySignature,
  computeContentDigest,
  formatSignatureHeaders,
  type SignatureInput,
} from "./signature";

describe("parseSignatureInput", () => {
  test("should parse valid Signature-Input header", () => {
    const header =
      'sig1=("@method" "@path" "@authority");created=1696348800;keyid="shared-key";alg="hmac-sha256"';
    const result = parseSignatureInput(header);

    expect(result.keyid).toBe("shared-key");
    expect(result.algorithm).toBe("hmac-sha256");
    expect(result.created).toBe(1696348800);
    expect(result.coveredComponents).toEqual([
      "@method",
      "@path",
      "@authority",
    ]);
  });

  test("should parse Signature-Input with content-digest", () => {
    const header =
      'sig1=("@method" "@path" "@authority" "content-digest");created=1696348800;keyid="shared-key";alg="hmac-sha256"';
    const result = parseSignatureInput(header);

    expect(result.coveredComponents).toEqual([
      "@method",
      "@path",
      "@authority",
      "content-digest",
    ]);
  });

  test("should throw error for malformed header", () => {
    const invalidHeader = "invalid-header-format";
    expect(() => parseSignatureInput(invalidHeader)).toThrow(
      "Malformed Signature-Input header"
    );
  });

  test("should throw error for missing created parameter", () => {
    const header = 'sig1=("@method");keyid="shared-key";alg="hmac-sha256"';
    expect(() => parseSignatureInput(header)).toThrow(
      "Malformed Signature-Input header"
    );
  });
});

describe("parseSignature", () => {
  test("should parse valid Signature header", () => {
    const header = "sig1=:dGVzdHNpZ25hdHVyZQ==:";
    const result = parseSignature(header);

    expect(result).toBe("dGVzdHNpZ25hdHVyZQ==");
  });

  test("should throw error for malformed Signature header", () => {
    const invalidHeader = "invalid-signature";
    expect(() => parseSignature(invalidHeader)).toThrow(
      "Malformed Signature header"
    );
  });

  test("should parse signature with special characters", () => {
    const header = "sig1=:ABC123+/=:";
    const result = parseSignature(header);

    expect(result).toBe("ABC123+/=");
  });
});

describe("buildSignatureBase", () => {
  test("should build signature base for GET request without headers", () => {
    const signatureInput: SignatureInput = {
      keyid: "shared-key",
      algorithm: "hmac-sha256",
      created: 1696348800,
      coveredComponents: ["@method", "@path", "@authority"],
    };

    const headers = new Map<string, string>();
    const result = buildSignatureBase(
      "GET",
      "/api/echo",
      "localhost:3000",
      headers,
      signatureInput
    );

    const expected = [
      '"@method": GET',
      '"@path": /api/echo',
      '"@authority": localhost:3000',
      '"@signature-params": ("@method" "@path" "@authority");created=1696348800;keyid="shared-key";alg="hmac-sha256"',
    ].join("\n");

    expect(result).toBe(expected);
  });

  test("should build signature base with content-digest header", () => {
    const signatureInput: SignatureInput = {
      keyid: "shared-key",
      algorithm: "hmac-sha256",
      created: 1696348800,
      coveredComponents: ["@method", "@path", "@authority", "content-digest"],
    };

    const headers = new Map<string, string>([
      [
        "content-digest",
        "sha-256=X48E9qOokqqrvdts8nOJRJN3OWDUoyWxBf7kbu9DBPE=",
      ],
    ]);

    const result = buildSignatureBase(
      "POST",
      "/api/verify",
      "localhost:3000",
      headers,
      signatureInput
    );

    expect(result).toContain('"@method": POST');
    expect(result).toContain(
      '"content-digest": sha-256=X48E9qOokqqrvdts8nOJRJN3OWDUoyWxBf7kbu9DBPE='
    );
  });

  test("should throw error when required header is missing", () => {
    const signatureInput: SignatureInput = {
      keyid: "shared-key",
      algorithm: "hmac-sha256",
      created: 1696348800,
      coveredComponents: ["@method", "content-digest"],
    };

    const headers = new Map<string, string>();
    expect(() =>
      buildSignatureBase(
        "POST",
        "/api/verify",
        "localhost:3000",
        headers,
        signatureInput
      )
    ).toThrow("Missing required header: content-digest");
  });

  test("should normalize method to uppercase", () => {
    const signatureInput: SignatureInput = {
      keyid: "shared-key",
      algorithm: "hmac-sha256",
      created: 1696348800,
      coveredComponents: ["@method"],
    };

    const headers = new Map<string, string>();
    const result = buildSignatureBase(
      "post",
      "/api/verify",
      "localhost:3000",
      headers,
      signatureInput
    );

    expect(result).toContain('"@method": POST');
  });
});

describe("signRequest", () => {
  test("should generate consistent HMAC-SHA256 signature", () => {
    const signatureBase = '"@method": GET\n"@path": /test';
    const secret = Buffer.from(
      "d40ead8ea0b58acbd517f9795525b08eff9554c4b10b7a5d39d11264cdb83506",
      "hex"
    );

    const signature1 = signRequest(signatureBase, secret);
    const signature2 = signRequest(signatureBase, secret);

    expect(signature1).toBe(signature2);
    expect(signature1).toMatch(/^[A-Za-z0-9+/]+=*$/); // Valid base64
  });

  test("should generate different signatures for different inputs", () => {
    const secret = Buffer.from(
      "d40ead8ea0b58acbd517f9795525b08eff9554c4b10b7a5d39d11264cdb83506",
      "hex"
    );

    const sig1 = signRequest('"@method": GET', secret);
    const sig2 = signRequest('"@method": POST', secret);

    expect(sig1).not.toBe(sig2);
  });

  test("should generate different signatures for different secrets", () => {
    const signatureBase = '"@method": GET';
    const secret1 = Buffer.from("00".repeat(32), "hex");
    const secret2 = Buffer.from("ff".repeat(32), "hex");

    const sig1 = signRequest(signatureBase, secret1);
    const sig2 = signRequest(signatureBase, secret2);

    expect(sig1).not.toBe(sig2);
  });
});

describe("verifySignature", () => {
  test("should verify valid signature", () => {
    const signatureBase = '"@method": GET\n"@path": /api/echo';
    const secret = Buffer.from(
      "d40ead8ea0b58acbd517f9795525b08eff9554c4b10b7a5d39d11264cdb83506",
      "hex"
    );

    const signature = signRequest(signatureBase, secret);
    const isValid = verifySignature(signatureBase, signature, secret);

    expect(isValid).toBe(true);
  });

  test("should reject invalid signature", () => {
    const signatureBase = '"@method": GET';
    const secret = Buffer.from(
      "d40ead8ea0b58acbd517f9795525b08eff9554c4b10b7a5d39d11264cdb83506",
      "hex"
    );

    const isValid = verifySignature(
      signatureBase,
      "INVALID_SIGNATURE_BASE64==",
      secret
    );

    expect(isValid).toBe(false);
  });

  test("should reject signature with wrong secret", () => {
    const signatureBase = '"@method": GET';
    const secret1 = Buffer.from("00".repeat(32), "hex");
    const secret2 = Buffer.from("ff".repeat(32), "hex");

    const signature = signRequest(signatureBase, secret1);
    const isValid = verifySignature(signatureBase, signature, secret2);

    expect(isValid).toBe(false);
  });

  test("should reject signature for modified content", () => {
    const secret = Buffer.from(
      "d40ead8ea0b58acbd517f9795525b08eff9554c4b10b7a5d39d11264cdb83506",
      "hex"
    );

    const originalBase = '"@method": GET';
    const modifiedBase = '"@method": POST';

    const signature = signRequest(originalBase, secret);
    const isValid = verifySignature(modifiedBase, signature, secret);

    expect(isValid).toBe(false);
  });
});

describe("computeContentDigest", () => {
  test("should compute SHA-256 digest of request body", () => {
    const body = '{"message":"Hello, RFC9421!"}';
    const digest = computeContentDigest(body);

    expect(digest).toMatch(/^sha-256=[A-Za-z0-9+/]+=*$/);
    expect(digest.startsWith("sha-256=")).toBe(true);
  });

  test("should generate consistent digests for same content", () => {
    const body = '{"test":"data"}';
    const digest1 = computeContentDigest(body);
    const digest2 = computeContentDigest(body);

    expect(digest1).toBe(digest2);
  });

  test("should generate different digests for different content", () => {
    const digest1 = computeContentDigest('{"a":1}');
    const digest2 = computeContentDigest('{"a":2}');

    expect(digest1).not.toBe(digest2);
  });

  test("should handle empty body", () => {
    const digest = computeContentDigest("");
    expect(digest).toBe("sha-256=47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=");
  });

  test("should handle unicode characters", () => {
    const body = '{"emoji":"🚀","text":"日本語"}';
    const digest = computeContentDigest(body);

    expect(digest).toMatch(/^sha-256=[A-Za-z0-9+/]+=*$/);
  });
});

describe("formatSignatureHeaders", () => {
  test("should format Signature-Input and Signature headers", () => {
    const signatureInput: SignatureInput = {
      keyid: "shared-key",
      algorithm: "hmac-sha256",
      created: 1696348800,
      coveredComponents: ["@method", "@path", "@authority"],
    };

    const signatureBase64 = "dGVzdHNpZ25hdHVyZQ==";
    const headers = formatSignatureHeaders(signatureInput, signatureBase64);

    expect(headers["signature-input"]).toBe(
      'sig1=("@method" "@path" "@authority");created=1696348800;keyid="shared-key";alg="hmac-sha256"'
    );
    expect(headers.signature).toBe("sig1=:dGVzdHNpZ25hdHVyZQ==:");
  });

  test("should format headers with content-digest component", () => {
    const signatureInput: SignatureInput = {
      keyid: "shared-key",
      algorithm: "hmac-sha256",
      created: 1696348800,
      coveredComponents: ["@method", "@path", "@authority", "content-digest"],
    };

    const headers = formatSignatureHeaders(signatureInput, "ABC123==");

    expect(headers["signature-input"]).toContain('"content-digest"');
    expect(headers.signature).toBe("sig1=:ABC123==:");
  });

  test("should handle different keyid values", () => {
    const signatureInput: SignatureInput = {
      keyid: "my-custom-key",
      algorithm: "hmac-sha256",
      created: 1696348800,
      coveredComponents: ["@method"],
    };

    const headers = formatSignatureHeaders(signatureInput, "test==");

    expect(headers["signature-input"]).toContain('keyid="my-custom-key"');
  });
});

describe("end-to-end signature workflow", () => {
  test("should sign and verify a complete GET request", () => {
    const secret = Buffer.from(
      "d40ead8ea0b58acbd517f9795525b08eff9554c4b10b7a5d39d11264cdb83506",
      "hex"
    );

    // Create signature input
    const signatureInput: SignatureInput = {
      keyid: "shared-key",
      algorithm: "hmac-sha256",
      created: Math.floor(Date.now() / 1000),
      coveredComponents: ["@method", "@path", "@authority"],
    };

    // Build signature base
    const headers = new Map<string, string>();
    const signatureBase = buildSignatureBase(
      "GET",
      "/api/echo",
      "localhost:3000",
      headers,
      signatureInput
    );

    // Sign request
    const signature = signRequest(signatureBase, secret);

    // Format headers
    const formattedHeaders = formatSignatureHeaders(signatureInput, signature);

    // Parse headers back (simulating server-side)
    const parsedInput = parseSignatureInput(
      formattedHeaders["signature-input"]
    );
    const parsedSignature = parseSignature(formattedHeaders.signature);

    // Verify signature
    const isValid = verifySignature(signatureBase, parsedSignature, secret);

    expect(isValid).toBe(true);
    expect(parsedInput.keyid).toBe("shared-key");
    expect(parsedInput.algorithm).toBe("hmac-sha256");
  });

  test("should sign and verify a complete POST request with body", () => {
    const secret = Buffer.from(
      "d40ead8ea0b58acbd517f9795525b08eff9554c4b10b7a5d39d11264cdb83506",
      "hex"
    );

    const body = '{"message":"Hello, RFC9421!"}';
    const contentDigest = computeContentDigest(body);

    // Create signature input
    const signatureInput: SignatureInput = {
      keyid: "shared-key",
      algorithm: "hmac-sha256",
      created: Math.floor(Date.now() / 1000),
      coveredComponents: ["@method", "@path", "@authority", "content-digest"],
    };

    // Build signature base
    const headers = new Map<string, string>([
      ["content-digest", contentDigest],
    ]);
    const signatureBase = buildSignatureBase(
      "POST",
      "/api/verify",
      "localhost:3000",
      headers,
      signatureInput
    );

    // Sign and verify
    const signature = signRequest(signatureBase, secret);
    const isValid = verifySignature(signatureBase, signature, secret);

    expect(isValid).toBe(true);
  });

  test("should reject request with tampered body", () => {
    const secret = Buffer.from(
      "d40ead8ea0b58acbd517f9795525b08eff9554c4b10b7a5d39d11264cdb83506",
      "hex"
    );

    const originalBody = '{"amount":100}';
    const tamperedBody = '{"amount":999}';

    const originalDigest = computeContentDigest(originalBody);
    const tamperedDigest = computeContentDigest(tamperedBody);

    expect(originalDigest).not.toBe(tamperedDigest);

    // Sign with original body
    const signatureInput: SignatureInput = {
      keyid: "shared-key",
      algorithm: "hmac-sha256",
      created: Math.floor(Date.now() / 1000),
      coveredComponents: ["@method", "content-digest"],
    };

    const originalHeaders = new Map([["content-digest", originalDigest]]);
    const originalBase = buildSignatureBase(
      "POST",
      "/api/verify",
      "localhost:3000",
      originalHeaders,
      signatureInput
    );
    const signature = signRequest(originalBase, secret);

    // Verify with tampered body (different digest)
    const tamperedHeaders = new Map([["content-digest", tamperedDigest]]);
    const tamperedBase = buildSignatureBase(
      "POST",
      "/api/verify",
      "localhost:3000",
      tamperedHeaders,
      signatureInput
    );
    const isValid = verifySignature(tamperedBase, signature, secret);

    expect(isValid).toBe(false);
  });
});
