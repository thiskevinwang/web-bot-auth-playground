/**
 * RFC9421 HTTP Message Signatures - Client
 * Signs and sends HTTP requests with Ed25519 signatures
 */

import {
  computeContentDigest,
  buildSignatureBase,
  signRequest,
  formatSignatureHeaders,
  type SignatureInput,
} from "./lib/signature";
import { createPrivateKey, KeyObject } from "crypto";

// Load Ed25519 private key from environment
const ED25519_PRIVATE_KEY = Bun.env.ED25519_PRIVATE_KEY;

if (!ED25519_PRIVATE_KEY) {
  console.error("ERROR: ED25519_PRIVATE_KEY environment variable not set");
  console.error("Generate with: bun run scripts/generate-keys.ts");
  console.error("Set in .env file or export ED25519_PRIVATE_KEY=<your-key>");
  process.exit(1);
}

let privateKey: KeyObject;
try {
  privateKey = createPrivateKey(ED25519_PRIVATE_KEY);
  if (privateKey.asymmetricKeyType !== "ed25519") {
    throw new Error("Key must be Ed25519 type");
  }
} catch (error) {
  console.error("ERROR: Invalid Ed25519 private key format");
  console.error(error instanceof Error ? error.message : "Unknown error");
  process.exit(1);
}

/**
 * Parse command line arguments
 */
function parseArgs(): {
  method: string;
  url: string;
  body?: string;
  verbose: boolean;
} {
  const args = process.argv.slice(2);
  let method = "GET";
  let url = "";
  let body: string | undefined;
  let verbose = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === "--method" && i + 1 < args.length) {
      method = args[++i].toUpperCase();
    } else if (arg === "--url" && i + 1 < args.length) {
      url = args[++i];
    } else if (arg === "--body" && i + 1 < args.length) {
      body = args[++i];
    } else if (arg === "--verbose") {
      verbose = true;
    }
  }

  if (!url) {
    console.error(
      "Usage: bun run src/client.ts --method <GET|POST> --url <url> [--body <json>] [--verbose]"
    );
    console.error("\nExamples:");
    console.error(
      "  bun run src/client.ts --method GET --url http://localhost:3000/api/echo"
    );
    console.error(
      '  bun run src/client.ts --method POST --url http://localhost:3000/api/verify --body \'{"message":"test"}\''
    );
    process.exit(1);
  }

  return { method, url, body, verbose };
}

/**
 * Generate signature and send HTTP request
 */
async function sendSignedRequest(
  method: string,
  url: string,
  body?: string
): Promise<void> {
  try {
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

    // Create signature input metadata
    const signatureInput: SignatureInput = {
      keyid: "client-key-001",
      algorithm: "ed25519",
      created: Math.floor(Date.now() / 1000), // Unix timestamp in seconds
      coveredComponents,
    };

    // Build headers map
    const headers = new Map<string, string>();
    if (contentDigest) {
      headers.set("content-digest", contentDigest);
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

    if (body) {
      requestHeaders["content-type"] = "application/json";
    }

    // Display request details
    console.log(`\nSending signed request to ${url}`);
    console.log(`Method: ${method}`);
    console.log(`Signature-Input: ${signatureHeaders["signature-input"]}`);
    console.log(`Signature: ${signatureHeaders.signature}`);
    if (contentDigest) {
      console.log(`Content-Digest: ${contentDigest}`);
    }

    // Send HTTP request
    const response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: body || undefined,
    });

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
const { method, url, body, verbose } = parseArgs();

if (verbose) {
  console.log(`Method: ${method}`);
  console.log(`URL: ${url}`);
  if (body) {
    console.log(`Body: ${body}`);
  }
}

sendSignedRequest(method, url, body);
