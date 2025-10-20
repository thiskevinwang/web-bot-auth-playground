/**
 * RFC9421 HTTP Message Signatures - Client
 * Signs and sends HTTP requests with Ed25519 signatures
 */
import { parseArgs } from "util";
import { createPrivateKey, createPublicKey, KeyObject } from "crypto";

import {
  computeContentDigest,
  buildSignatureBase,
  signRequest,
  formatSignatureHeaders,
  computeJWKThumbprint,
  generateNonce,
  type SignatureInput,
} from "./lib/signature";

// Load Ed25519 private key from environment
const ED25519_PRIVATE_KEY = Bun.env.ED25519_PRIVATE_KEY;

if (!ED25519_PRIVATE_KEY) {
  console.error("ERROR: ED25519_PRIVATE_KEY environment variable not set");
  console.error("Generate with: bun run scripts/generate-keys.ts");
  console.error("Set in .env file or export ED25519_PRIVATE_KEY=<your-key>");
  process.exit(1);
}

let privateKey: KeyObject;
let cachedKeyId: string; // JWK thumbprint computed at startup

try {
  privateKey = createPrivateKey({
    key: ED25519_PRIVATE_KEY,
    passphrase: "your-secure-passphrase", // if the key is encrypted, provide the passphrase
  });
  if (privateKey.asymmetricKeyType !== "ed25519") {
    throw new Error("Key must be Ed25519 type");
  }

  // Derive public key from private key and compute JWK thumbprint (T008)
  const publicKey = createPublicKey(privateKey);
  cachedKeyId = computeJWKThumbprint(publicKey);
} catch (error) {
  console.error("ERROR: Invalid Ed25519 private key format");
  console.error(error instanceof Error ? error.message : "Unknown error");
  throw error;
}

// Load optional configuration for web-bot-auth
const SIGNATURE_EXPIRES_AFTER_SECONDS = parseInt(
  Bun.env.SIGNATURE_EXPIRES_AFTER_SECONDS || "86400", // 24 hours default
  10
);
const SIGNATURE_AGENT_URL = Bun.env.SIGNATURE_AGENT_URL; // Optional directory URL

/**
 * Create a signed HTTP request with RFC9421 message signatures
 * @returns Standard Request object ready to be sent
 */
function createSignedRequest(
  method: string,
  url: string,
  body?: string
): Request {
  const parsedUrl = new URL(url);
  const path = parsedUrl.pathname + parsedUrl.search;
  const authority = parsedUrl.host;

  // Build covered components list
  const coveredComponents = ["@method", "@path", "@authority"];

  // Compute content-digest if body present
  let contentDigest: string | undefined;
  if (body) {
    contentDigest = computeContentDigest(body);
    coveredComponents.push("content-digest");
  }

  // Add Signature-Agent header if configured (T012)
  if (SIGNATURE_AGENT_URL) {
    coveredComponents.push("signature-agent");
  }

  // Create signature input metadata with web-bot-auth parameters
  const created = Math.floor(Date.now() / 1000); // Unix timestamp in seconds
  const expires = created + SIGNATURE_EXPIRES_AFTER_SECONDS; // T010
  const nonce = generateNonce(); // T009 - Generate nonce per request

  const signatureInput: SignatureInput = {
    keyid: cachedKeyId, // T008 - Use cached JWK thumbprint
    algorithm: "ed25519",
    created,
    expires, // T010 - Configurable expiration
    tag: "web-bot-auth", // T011 - web-bot-auth tag
    nonce, // T009 - Unique nonce per request
    coveredComponents,
  };

  // Build headers map
  const headers = new Map<string, string>();
  if (contentDigest) {
    headers.set("content-digest", contentDigest);
  }

  // Add Signature-Agent header if configured (T012)
  if (SIGNATURE_AGENT_URL) {
    headers.set("signature-agent", SIGNATURE_AGENT_URL);
  }

  // Build signature base
  const signatureBase = buildSignatureBase(
    method,
    path,
    authority,
    headers,
    signatureInput
  );

  // Generate signature with Ed25519 private key
  const signatureBase64 = signRequest(signatureBase, privateKey);

  // Format signature headers
  const signatureHeaders = formatSignatureHeaders(
    signatureInput,
    signatureBase64
  );

  // Build request headers
  const requestHeaders: Record<string, string> = {
    ...signatureHeaders,
  };

  if (contentDigest) {
    requestHeaders["content-digest"] = contentDigest;
  }

  // Add Signature-Agent header if configured (T012)
  if (SIGNATURE_AGENT_URL) {
    requestHeaders["signature-agent"] = SIGNATURE_AGENT_URL;
  }

  if (body) {
    requestHeaders["content-type"] = "application/json";
  }

  // Create and return standard Request object
  return new Request(url, {
    method,
    headers: requestHeaders,
    body: body || undefined,
  });
}

/**
 * Send an HTTP request and display the response
 */
async function sendRequest(request: Request): Promise<void> {
  try {
    // Display request details
    console.log(`\nSending signed request to ${request.url}`);
    console.log(`\tMethod: ${request.method}`);
    console.log(`\tSignature-Input: ${request.headers.get("signature-input")}`);
    console.log(`\tSignature: ${request.headers.get("signature")}`);

    const contentDigest = request.headers.get("content-digest");
    if (contentDigest) {
      console.log(`\tContent-Digest: ${contentDigest}`);
    }

    // Send HTTP request
    const response = await fetch(request);

    // Display response
    console.log(`\nResponse: ${response.status} ${response.statusText}`);

    const responseText = await response.text();
    try {
      const json = JSON.parse(responseText);
      console.log(JSON.stringify(json, null, 2));
    } catch {
      console.log(responseText);
    }

    // Exit with appropriate code
    if (response.ok) {
      process.exit(0);
    } else {
      process.exit(1);
    }
  } catch (error) {
    console.error(`\nError: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }
}

// Main execution
const {
  values: { method, url, body, delaySec },
} = parseArgs({
  args: Bun.argv,
  options: {
    method: { type: "string", short: "m", default: "GET" },
    url: { type: "string", short: "u", default: "" },
    body: { type: "string", short: "b", default: "" },
    delaySec: { type: "string", short: "d", default: "0" },
  },
  strict: true,
  allowPositionals: true,
});

const request = createSignedRequest(method, url, body);

console.log(`Delaying request by ${delaySec} s`);

// sleep for the delay duration to simulate network latency
await new Promise((resolve) => setTimeout(resolve, delaySec * 1000));

await sendRequest(request);
