/**
 * RFC9421 HTTP Message Signatures - Server
 * Verifies incoming HTTP requests with Ed25519 signatures
 */
import { parseArgs } from "util";

import {
  parseSignatureInput,
  parseSignature,
  buildSignatureBase,
  verifySignature,
} from "./lib/signature";
import { createPublicKey, KeyObject } from "crypto";

/**
 * PublicKeyCache - In-memory cache for bot public keys (T013)
 */
interface PublicKeyCacheEntry {
  keyid: string;
  publicKey: KeyObject;
  directoryUrl: string;
  cachedAt: number; // milliseconds
  expiresAt: number; // milliseconds
}

class PublicKeyCache {
  private cache: Map<string, PublicKeyCacheEntry>;
  private ttlSeconds: number;

  constructor(ttlSeconds: number = 3600) {
    this.cache = new Map();
    this.ttlSeconds = ttlSeconds;

    // Prune expired entries every 5 minutes
    setInterval(() => this.prune(), 5 * 60 * 1000);
  }

  get(keyid: string): KeyObject | null {
    const entry = this.cache.get(keyid);
    if (!entry) return null;

    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(keyid);
      return null;
    }

    return entry.publicKey;
  }

  set(keyid: string, publicKey: KeyObject, directoryUrl: string): void {
    const now = Date.now();
    const entry: PublicKeyCacheEntry = {
      keyid,
      publicKey,
      directoryUrl,
      cachedAt: now,
      expiresAt: now + this.ttlSeconds * 1000,
    };
    this.cache.set(keyid, entry);
  }

  has(keyid: string): boolean {
    const entry = this.cache.get(keyid);
    if (!entry) return false;

    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(keyid);
      return false;
    }

    return true;
  }

  clear(): void {
    this.cache.clear();
  }

  prune(): void {
    const now = Date.now();
    for (const [keyid, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(keyid);
      }
    }
  }
}

/**
 * NonceTracker - Track used nonces to prevent replay attacks (T014)
 */
interface NonceEntry {
  nonce: string;
  usedAt: number; // milliseconds
  expiresAt: number; // milliseconds (when signature expires)
}

class NonceTracker {
  private nonces: Map<string, NonceEntry>;
  private enabled: boolean;

  constructor(enabled: boolean = false) {
    this.nonces = new Map();
    this.enabled = enabled;

    // Prune expired nonces every 1 minute
    setInterval(() => this.prune(), 60 * 1000);
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  check(nonce: string, signatureExpires: number): boolean {
    if (!this.enabled) return true; // Pass if validation disabled

    if (this.nonces.has(nonce)) {
      return false; // Nonce already used (replay attack)
    }

    // Record nonce with expiration matching signature expiration
    this.record(nonce, signatureExpires);
    return true;
  }

  record(nonce: string, signatureExpires: number): void {
    const now = Date.now();
    const entry: NonceEntry = {
      nonce,
      usedAt: now,
      expiresAt: signatureExpires * 1000, // Convert to milliseconds
    };
    this.nonces.set(nonce, entry);
  }

  prune(): void {
    const now = Date.now();
    for (const [nonce, entry] of this.nonces.entries()) {
      if (now > entry.expiresAt) {
        this.nonces.delete(nonce);
      }
    }
  }
}

/**
 * Timestamp validation function (T015)
 * Returns true if timestamps are valid, false otherwise
 */
function validateTimestamps(created: number, expires: number): boolean {
  const now = Math.floor(Date.now() / 1000);
  const clockSkewTolerance = parseInt(clockSkewToleranceStr || "0", 10); // seconds

  // Check created not in future (with tolerance)
  if (created > now + clockSkewTolerance) {
    return false;
  }

  // Check expires not in past (with tolerance)
  if (expires < now - clockSkewTolerance) {
    return false;
  }

  // Check expires > created
  if (expires <= created) {
    return false;
  }

  return true;
}

/**
 * Tag validation function (T016)
 * Returns true if tag is valid, false otherwise
 *
 * [4.2. Generating HTTP Message Signature](https://datatracker.ietf.org/doc/html/draft-meunier-web-bot-auth-architecture#name-generating-http-message-sig)
 * > _tag MUST be web-bot-auth_
 */
function validateTag(tag: string): boolean {
  return tag === "web-bot-auth";
}

/**
 * Fetch public key from directory (T017)
 * Returns KeyObject or null on failure
 */
async function fetchPublicKeyFromDirectory(
  directoryUrl: string,
  keyid: string
): Promise<KeyObject | null> {
  try {
    const response = await fetch(directoryUrl);
    if (!response.ok) {
      console.error(`[WARN] Directory fetch failed: ${response.status}`);
      return null;
    }

    const directory = (await response.json()) as {
      keys?: Array<{ kid: string; kty: string; crv: string; x: string }>;
    };

    // Find matching key in directory
    const keyEntry = directory.keys?.find((k) => k.kid === keyid);
    if (!keyEntry) {
      console.error(`[WARN] Key ${keyid} not found in directory`);
      return null;
    }

    // Convert JWK to KeyObject
    const jwk = {
      kty: keyEntry.kty,
      crv: keyEntry.crv,
      x: keyEntry.x,
    };

    const publicKey = createPublicKey({ format: "jwk", key: jwk });
    return publicKey;
  } catch (error) {
    console.error(
      `[ERROR] Directory fetch error: ${
        error instanceof Error ? error.message : error
      }`
    );
    return null;
  }
}

// Initialize global instances
const PUBLIC_KEY_CACHE_TTL_SECONDS = parseInt(
  Bun.env.PUBLIC_KEY_CACHE_TTL_SECONDS || "3600",
  10
);
const ENABLE_NONCE_VALIDATION =
  Bun.env.ENABLE_NONCE_VALIDATION === "true" || false;

const publicKeyCache = new PublicKeyCache(PUBLIC_KEY_CACHE_TTL_SECONDS);
const nonceTracker = new NonceTracker(ENABLE_NONCE_VALIDATION);

// Main execution
const {
  values: { clockSkew: clockSkewToleranceStr },
} = parseArgs({
  args: Bun.argv,
  options: {
    clockSkew: { type: "string", short: "c", default: "0" },
  },
  strict: true,
  allowPositionals: true,
});

// Load optional Ed25519 public key from environment (T030)
// This serves as a fallback for single-bot deployments
// If omitted, server relies entirely on Signature-Agent header for dynamic key lookup
const ED25519_PUBLIC_KEY = Bun.env.ED25519_PUBLIC_KEY;

let publicKey: KeyObject | null = null;

if (ED25519_PUBLIC_KEY) {
  try {
    publicKey = createPublicKey(ED25519_PUBLIC_KEY);
    if (publicKey.asymmetricKeyType !== "ed25519") {
      throw new Error("Key must be Ed25519 type");
    }
    console.log(
      "[INFO] Server started with fallback public key (single-bot mode)"
    );
  } catch (error) {
    console.error("ERROR: Invalid ED25519_PUBLIC_KEY format");
    console.error(error instanceof Error ? error.message : "Unknown error");
    process.exit(1);
  }
} else {
  console.log(
    "[INFO] Server started in multi-bot mode (Signature-Agent header required)"
  );
}

/**
 * Verify HTTP Message Signature with web-bot-auth validation (T018)
 * Returns { valid: boolean, error?: string, status?: number }
 */
async function verifyRequestSignature(req: Request): Promise<{
  valid: boolean;
  error?: string;
  status?: number;
}> {
  try {
    // Extract signature headers
    const signatureInputHeader = req.headers.get("signature-input");
    const signatureHeader = req.headers.get("signature");

    if (!signatureInputHeader || !signatureHeader) {
      return {
        valid: false,
        error: "Missing Signature or Signature-Input header",
        status: 400,
      };
    }
    console.log(`[DEBUG] Signature-Input: ${signatureInputHeader}`);

    // Parse headers
    const signatureInput = parseSignatureInput(signatureInputHeader);
    const receivedSignature = parseSignature(signatureHeader);

    // Validate tag (T016)
    if (signatureInput.tag && !validateTag(signatureInput.tag)) {
      return {
        valid: false,
        error: `Invalid tag: expected "web-bot-auth", got "${signatureInput.tag}"`,
        status: 400,
      };
    }

    // Validate timestamps (T015)
    if (!validateTimestamps(signatureInput.created, signatureInput.expires)) {
      return {
        valid: false,
        error: "Signature expired or invalid timestamps",
        status: 403,
      };
    }

    // Validate nonce (T014) - check for replay attacks
    if (signatureInput.nonce && nonceTracker.isEnabled()) {
      if (!nonceTracker.check(signatureInput.nonce, signatureInput.expires)) {
        return {
          valid: false,
          error: "Nonce already used (replay attack detected)",
          status: 429,
        };
      }
    }

    // Validate algorithm
    if (signatureInput.algorithm !== "ed25519") {
      return {
        valid: false,
        error: "Unsupported algorithm (only ed25519 supported)",
        status: 400,
      };
    }

    // Lookup public key - first check cache (T013), then directory (T017)
    let verificationKey: KeyObject | null = publicKeyCache.get(
      signatureInput.keyid
    );

    if (!verificationKey) {
      // Check if Signature-Agent header present for directory lookup
      const signatureAgentUrl = req.headers.get("signature-agent");

      if (signatureAgentUrl) {
        // Fetch from directory (T017)
        verificationKey = await fetchPublicKeyFromDirectory(
          signatureAgentUrl,
          signatureInput.keyid
        );

        if (verificationKey) {
          // Cache the fetched key (T013)
          publicKeyCache.set(
            signatureInput.keyid,
            verificationKey,
            signatureAgentUrl
          );
        } else {
          // Directory fetch failed (T032)
          if (publicKey) {
            // Fall back to configured public key if available
            verificationKey = publicKey;
          } else {
            return {
              valid: false,
              error:
                "Failed to fetch public key from directory and no fallback configured",
              status: 503,
            };
          }
        }
      } else {
        // No Signature-Agent header (T031, T032)
        if (publicKey) {
          // Use configured fallback key (single-bot mode)
          verificationKey = publicKey;
        } else {
          // No directory URL and no fallback configured
          return {
            valid: false,
            error:
              "Signature-Agent header required when ED25519_PUBLIC_KEY not configured",
            status: 400,
          };
        }
      }
    }

    if (!verificationKey) {
      return {
        valid: false,
        error: "Public key not found",
        status: 403,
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
      verificationKey
    );

    return {
      valid: isValid,
      error: isValid ? undefined : "Invalid signature",
      status: isValid ? 200 : 403,
    };
  } catch (error) {
    return {
      valid: false,
      error:
        error instanceof Error
          ? error.message
          : "Signature verification failed",
      status: 500,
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
        const verification = await verifyRequestSignature(req);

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
              status: verification.status || 403,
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
        const verification = await verifyRequestSignature(req);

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
              status: verification.status || 403,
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
