/**
 * RFC9421 HTTP Message Signatures - Core Library
 * Implements Ed25519 signing and verification for HTTP requests
 * Zero dependencies - uses Bun built-in crypto module
 */

import { createHash, sign, verify, KeyObject } from "crypto";

/**
 * Compute JWK Thumbprint per RFC 7638 for Ed25519 public keys
 * Returns base64url-encoded SHA-256 hash of canonical JWK representation
 */
export function computeJWKThumbprint(publicKey: KeyObject): string {
  // Extract raw public key bytes (32 bytes for Ed25519)
  const publicKeyBytes = publicKey.export({ type: "spki", format: "der" });

  // For Ed25519, the last 32 bytes of the DER-encoded SPKI are the raw public key
  // DER SPKI structure is: SEQUENCE + AlgorithmIdentifier + BIT STRING wrapper + raw key
  const rawPublicKey = publicKeyBytes.slice(-32);

  // Build JWK object per RFC 8037 Section 2 (Ed25519 JWK)
  // Must use lexicographic order of member names for canonical JSON
  const jwk = {
    crv: "Ed25519",
    kty: "OKP",
    x: Buffer.from(rawPublicKey).toString("base64url"),
  };

  // Create canonical JSON representation (already in sorted order)
  const canonicalJson = JSON.stringify(jwk);

  // Compute SHA-256 hash
  const hash = createHash("sha256");
  hash.update(canonicalJson);

  // Return base64url-encoded thumbprint
  return hash.digest("base64url");
}

/**
 * Generate cryptographically secure random nonce
 * Returns base64url-encoded random bytes (default: 64 bytes)
 */
export function generateNonce(byteLength: number = 64): string {
  const randomBytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return Buffer.from(randomBytes).toString("base64url");
}

/**
 * SignatureInput represents metadata from the Signature-Input header
 */
export interface SignatureInput {
  keyid: string;
  algorithm: string;
  created: number;
  expires: number; // Unix timestamp (required for web-bot-auth)
  tag: string; // "web-bot-auth" (required for web-bot-auth)
  nonce?: string; // Base64url-encoded random bytes (optional)
  coveredComponents: string[];
}

/**
 * Parse Signature-Input header to SignatureInput object
 * Format (web-bot-auth): sig1=("@method" "@path");created=1696348800;expires=1696435200;tag="web-bot-auth";nonce="abc...";keyid="thumbprint";alg="ed25519"
 * Note: expires, tag, and nonce are new web-bot-auth parameters
 */
export function parseSignatureInput(header: string): SignatureInput {
  // Extract the part after "sig1=" with a more flexible regex
  // This regex captures: components, created, and then extracts other params
  const baseMatch = header.match(/sig1=\(([^)]+)\);(.+)/);

  if (!baseMatch) {
    throw new Error("Malformed Signature-Input header");
  }

  const [, componentsStr, paramsStr] = baseMatch;

  // Parse covered components: "@method" "@path" "@authority" "content-digest"
  const coveredComponents = componentsStr
    .split('" "')
    .map((c) => c.replace(/"/g, ""));

  // Parse individual parameters from the params string
  const params: Record<string, string> = {};

  // Match key="value" or key=number patterns
  const paramRegex = /(\w+)=(?:"([^"]+)"|(\d+))/g;
  let paramMatch;

  while ((paramMatch = paramRegex.exec(paramsStr)) !== null) {
    const [, key, quotedValue, numValue] = paramMatch;
    params[key] = quotedValue || numValue;
  }

  // Extract required fields
  const created = parseInt(params.created, 10);
  const keyid = params.keyid;
  const algorithm = params.alg;

  // Extract web-bot-auth fields with defaults for backward compatibility
  const expires = params.expires
    ? parseInt(params.expires, 10)
    : created + 86400;
  const tag = params.tag || "";
  const nonce = params.nonce; // Optional

  if (!keyid || !algorithm || isNaN(created)) {
    throw new Error(
      "Missing required signature parameters (created, keyid, alg)"
    );
  }

  return {
    keyid,
    algorithm,
    created,
    expires,
    tag,
    nonce,
    coveredComponents,
  };
}

/**
 * Parse Signature header to extract base64-encoded signature bytes
 * Format: sig1=:base64bytes=:
 */
export function parseSignature(header: string): string {
  const match = header.match(/sig1=:([^:]+):/);

  if (!match) {
    throw new Error("Malformed Signature header");
  }

  return match[1]; // Return base64-encoded signature
}

/**
 * Build canonical signature base per RFC9421 Section 2.5
 * Each component formatted as: "component-name": value\n
 * Final line is @signature-params with metadata
 */
export function buildSignatureBase(
  method: string,
  path: string,
  authority: string,
  headers: Map<string, string>,
  signatureInput: SignatureInput
): string {
  const lines: string[] = [];

  // Process each covered component
  for (const component of signatureInput.coveredComponents) {
    let value: string;

    if (component === "@method") {
      value = method.toUpperCase();
    } else if (component === "@path") {
      value = path;
    } else if (component === "@authority") {
      value = authority;
    } else {
      // Regular header (e.g., content-digest)
      const headerValue = headers.get(component.toLowerCase());
      if (headerValue === undefined) {
        throw new Error(`Missing required header: ${component}`);
      }
      value = headerValue;
    }

    lines.push(`"${component}": ${value}`);
  }

  // Add @signature-params as final line (must match Signature-Input header format)
  const componentsStr = signatureInput.coveredComponents
    .map((c) => `"${c}"`)
    .join(" ");

  // Build parameters for @signature-params (same format as Signature-Input header)
  const params: string[] = [
    `created=${signatureInput.created}`,
    `expires=${signatureInput.expires}`,
  ];

  if (signatureInput.tag) {
    params.push(`tag="${signatureInput.tag}"`);
  }

  if (signatureInput.nonce) {
    params.push(`nonce="${signatureInput.nonce}"`);
  }

  params.push(`keyid="${signatureInput.keyid}"`);
  params.push(`alg="${signatureInput.algorithm}"`);

  const paramsLine = `"@signature-params": (${componentsStr});${params.join(
    ";"
  )}`;
  lines.push(paramsLine);

  return lines.join("\n");
}

/**
 * Generate Ed25519 signature from signature base
 * Returns base64-encoded signature (64 bytes)
 */
export function signRequest(
  signatureBase: string,
  privateKey: KeyObject
): string {
  const signatureBuffer = sign(null, Buffer.from(signatureBase), privateKey);
  return signatureBuffer.toString("base64");
}

/**
 * Verify Ed25519 signature matches expected signature
 * Returns true if valid, false otherwise
 */
export function verifySignature(
  signatureBase: string,
  receivedSignature: string,
  publicKey: KeyObject
): boolean {
  const signatureBuffer = Buffer.from(receivedSignature, "base64");
  return verify(null, Buffer.from(signatureBase), publicKey, signatureBuffer);
}

/**
 * Compute SHA-256 digest of request body
 * Returns formatted content-digest header value: sha-256=base64hash
 */
export function computeContentDigest(body: string): string {
  const hash = createHash("sha256");
  hash.update(body);
  const digest = hash.digest("base64");
  return `sha-256=${digest}`;
}

/**
 * Format Signature and Signature-Input headers for HTTP request
 * Returns object with both headers ready to add to request
 * Supports web-bot-auth parameters: expires, tag, nonce
 */
export function formatSignatureHeaders(
  signatureInput: SignatureInput,
  signatureBase64: string
): { "signature-input": string; signature: string } {
  // Format covered components: ("@method" "@path" "@authority" "content-digest")
  const componentsStr = signatureInput.coveredComponents
    .map((c) => `"${c}"`)
    .join(" ");

  // Build parameters array for Signature-Input header
  const params: string[] = [
    `created=${signatureInput.created}`,
    `expires=${signatureInput.expires}`,
  ];

  // Add tag parameter (web-bot-auth)
  if (signatureInput.tag) {
    params.push(`tag="${signatureInput.tag}"`);
  }

  // Add nonce parameter (optional, web-bot-auth)
  if (signatureInput.nonce) {
    params.push(`nonce="${signatureInput.nonce}"`);
  }

  // Add standard parameters
  params.push(`keyid="${signatureInput.keyid}"`);
  params.push(`alg="${signatureInput.algorithm}"`);

  // Signature-Input header: sig1=(...);param1=value1;param2=value2;...
  const signatureInputHeader = `sig1=(${componentsStr});${params.join(";")}`;

  // Signature header
  const signatureHeader = `sig1=:${signatureBase64}:`;

  return {
    "signature-input": signatureInputHeader,
    signature: signatureHeader,
  };
}
