/**
 * RFC9421 HTTP Message Signatures - Server
 * Verifies incoming HTTP requests with HMAC-SHA256 signatures
 */

import {
  parseSignatureInput,
  parseSignature,
  buildSignatureBase,
  verifySignature,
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
 * Verify HTTP Message Signature
 * Returns { valid: boolean, error?: string }
 */
function verifyRequestSignature(req: Request): {
  valid: boolean;
  error?: string;
} {
  try {
    // Extract signature headers
    const signatureInputHeader = req.headers.get("signature-input");
    const signatureHeader = req.headers.get("signature");

    if (!signatureInputHeader || !signatureHeader) {
      return {
        valid: false,
        error: "Missing Signature or Signature-Input header",
      };
    }

    // Parse headers
    const signatureInput = parseSignatureInput(signatureInputHeader);
    const receivedSignature = parseSignature(signatureHeader);

    // Validate algorithm
    if (signatureInput.algorithm !== "hmac-sha256") {
      return { valid: false, error: "Unsupported algorithm" };
    }

    // Extract request components
    const url = new URL(req.url);
    const method = req.method;
    const path = url.pathname + url.search;
    const authority = url.host;

    // Build headers map
    const headers = new Map<string, string>();
    req.headers.forEach((value, key) => {
      headers.set(key.toLowerCase(), value);
    });

    // Build signature base
    const signatureBase = buildSignatureBase(
      method,
      path,
      authority,
      headers,
      signatureInput
    );

    // Verify signature
    const isValid = verifySignature(signatureBase, receivedSignature, secret);

    return { valid: isValid, error: isValid ? undefined : "Invalid signature" };
  } catch (error) {
    return {
      valid: false,
      error:
        error instanceof Error
          ? error.message
          : "Signature verification failed",
    };
  }
}

// Start HTTP server
const server = Bun.serve({
  port: 3000,
  async fetch(req) {
    const url = new URL(req.url);
    const pathname = url.pathname;

    try {
      // Route: GET /health (no signature required)
      if (pathname === "/health" && req.method === "GET") {
        return new Response(
          JSON.stringify({
            status: "ok",
            timestamp: new Date().toISOString(),
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }

      // Route: POST /api/verify (signature required)
      if (pathname === "/api/verify" && req.method === "POST") {
        // Verify signature
        const verification = verifyRequestSignature(req);

        if (!verification.valid) {
          console.error(
            `[ERROR] POST /api/verify - Signature verification: FAILED - ${verification.error}`
          );
          return new Response(
            JSON.stringify({
              status: "error",
              message: verification.error,
            }),
            {
              status: 401,
              headers: { "Content-Type": "application/json" },
            }
          );
        }

        // Parse request body
        const body = await req.json();

        console.log(
          `[INFO] POST /api/verify - Signature verification: SUCCESS`
        );

        return new Response(
          JSON.stringify({
            status: "success",
            message: "Signature verified",
            verified_at: new Date().toISOString(),
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }

      // Route: GET /api/echo (signature required)
      if (pathname === "/api/echo" && req.method === "GET") {
        // Verify signature
        const verification = verifyRequestSignature(req);

        if (!verification.valid) {
          console.error(
            `[ERROR] GET /api/echo - Signature verification: FAILED - ${verification.error}`
          );
          return new Response(
            JSON.stringify({
              status: "error",
              message: verification.error,
            }),
            {
              status: 401,
              headers: { "Content-Type": "application/json" },
            }
          );
        }

        console.log(`[INFO] GET /api/echo - Signature verification: SUCCESS`);

        return new Response(
          JSON.stringify({
            status: "success",
            method: req.method,
            path: pathname,
            verified_at: new Date().toISOString(),
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }

      // 404 Not Found
      return new Response(
        JSON.stringify({
          status: "error",
          message: "Not Found",
        }),
        {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }
      );
    } catch (error) {
      console.error(`[ERROR] ${req.method} ${pathname} - ${error}`);
      return new Response(
        JSON.stringify({
          status: "error",
          message: "Internal server error",
        }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }
  },
});

console.log(`Server listening on http://localhost:${server.port}`);
