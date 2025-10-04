/**
 * RFC9421 HTTP Message Signatures - Client
 * Signs and sends HTTP requests with HMAC-SHA256 signatures
 */

import {
  computeContentDigest,
  buildSignatureBase,
  signRequest,
  formatSignatureHeaders,
  type SignatureInput,
} from "./lib/signature";

// Load shared secret from environment
const HMAC_SECRET = Bun.env.HMAC_SECRET;

if (!HMAC_SECRET) {
  console.error("ERROR: HMAC_SECRET environment variable not set");
  console.error("Generate with: openssl rand -hex 32");
  console.error("Set in .env file or export HMAC_SECRET=<your-key>");
  process.exit(1);
}

const secret = Buffer.from(HMAC_SECRET, "hex");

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
      keyid: "shared-key",
      algorithm: "hmac-sha256",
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

    // Generate signature
    const signatureBase64 = signRequest(signatureBase, secret);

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
