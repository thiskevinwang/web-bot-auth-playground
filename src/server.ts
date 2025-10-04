/**
 * RFC9421 HTTP Message Signatures - Server
 * Verifies incoming HTTP requests with Ed25519 signatures
 */

import {
  parseSignatureInput,
  parseSignature,
  buildSignatureBase,
  verifySignature,
} from "./lib/signature";
import { createPublicKey, KeyObject } from "crypto";

// Load Ed25519 public key from environment
const ED25519_PUBLIC_KEY = Bun.env.ED25519_PUBLIC_KEY;

if (!ED25519_PUBLIC_KEY) {
  console.error("ERROR: ED25519_PUBLIC_KEY environment variable not set");
  console.error("Generate with: bun run scripts/generate-keys.ts");
  console.error("Copy public key from generation output");
  process.exit(1);
}

let publicKey: KeyObject;
try {
  publicKey = createPublicKey(ED25519_PUBLIC_KEY);
  if (publicKey.asymmetricKeyType !== "ed25519") {
    throw new Error("Key must be Ed25519 type");
  }
} catch (error) {
  console.error("ERROR: Invalid Ed25519 public key format");
  console.error(error instanceof Error ? error.message : "Unknown error");
  process.exit(1);
}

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
    if (signatureInput.algorithm !== "ed25519") {
      return {
        valid: false,
        error: "Unsupported algorithm (only ed25519 supported)",
      };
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

    // Verify signature with Ed25519 public key
    const isValid = verifySignature(
      signatureBase,
      receivedSignature,
      publicKey
    );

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
