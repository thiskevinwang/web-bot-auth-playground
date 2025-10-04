/**
 * RFC9421 HTTP Message Signatures - Core Library
 * Implements Ed25519 signing and verification for HTTP requests
 * Zero dependencies - uses Bun built-in crypto module
 */

import { createHash, sign, verify, KeyObject } from "crypto";

/**
 * SignatureInput represents metadata from the Signature-Input header
 */
export interface SignatureInput {
  keyid: string;
  algorithm: string;
  created: number;
  coveredComponents: string[];
}

/**
 * Parse Signature-Input header to SignatureInput object
 * Format: sig1=("@method" "@path" "@authority" "content-digest");created=1696348800;keyid="shared-key";alg="hmac-sha256"
 */
export function parseSignatureInput(header: string): SignatureInput {
  // Extract the part after "sig1="
  const match = header.match(
    /sig1=\(([^)]+)\);created=(\d+);keyid="([^"]+)";alg="([^"]+)"/
  );

  if (!match) {
    throw new Error("Malformed Signature-Input header");
  }

  const [, componentsStr, createdStr, keyid, algorithm] = match;

  // Parse covered components: "@method" "@path" "@authority" "content-digest"
  const coveredComponents = componentsStr
    .split('" "')
    .map((c) => c.replace(/"/g, ""));

  return {
    keyid,
    algorithm,
    created: parseInt(createdStr, 10),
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

  // Add @signature-params as final line
  const componentsStr = signatureInput.coveredComponents
    .map((c) => `"${c}"`)
    .join(" ");
  const paramsLine = `"@signature-params": (${componentsStr});created=${signatureInput.created};keyid="${signatureInput.keyid}";alg="${signatureInput.algorithm}"`;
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
 */
export function formatSignatureHeaders(
  signatureInput: SignatureInput,
  signatureBase64: string
): { "signature-input": string; signature: string } {
  // Format covered components: ("@method" "@path" "@authority" "content-digest")
  const componentsStr = signatureInput.coveredComponents
    .map((c) => `"${c}"`)
    .join(" ");

  // Signature-Input header
  const signatureInputHeader = `sig1=(${componentsStr});created=${signatureInput.created};keyid="${signatureInput.keyid}";alg="${signatureInput.algorithm}"`;

  // Signature header
  const signatureHeader = `sig1=:${signatureBase64}:`;

  return {
    "signature-input": signatureInputHeader,
    signature: signatureHeader,
  };
}
