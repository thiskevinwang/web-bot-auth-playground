# Data Model: Web-Bot-Auth Implementation

**Feature**: 003-web-bot-auth  
**Date**: 2025-10-03  
**Status**: Complete

## Overview

This document defines the core entities and their relationships for web-bot-auth implementation. Since this is an extension to the existing signature infrastructure, most entities are enhancements to existing types rather than new database models.

---

## Core Entities

### 1. SignatureInput (Enhanced)

**Purpose**: Represents parsed metadata from `Signature-Input` header

**Attributes**:
```typescript
interface SignatureInput {
  keyid: string;              // JWK SHA-256 thumbprint (base64url)
  algorithm: string;          // "ed25519"
  created: number;            // Unix timestamp (seconds)
  expires: number;            // Unix timestamp (seconds) [NEW]
  tag: string;                // "web-bot-auth" [NEW]
  nonce?: string;             // Base64url-encoded random bytes [NEW]
  coveredComponents: string[]; // ["@authority", "signature-agent", ...]
}
```

**Changes from Feature 002**:
- Added `expires` (required for web-bot-auth)
- Added `tag` (must equal "web-bot-auth")
- Added optional `nonce` (for replay protection)

**Validation Rules**:
- `expires > created`
- `expires - created <= 86400` (24 hours recommended)
- `tag === "web-bot-auth"`
- `keyid` matches base64url format (RFC 4648)
- `nonce` (if present) is base64url-encoded, 64+ bytes recommended

**Relations**:
- Parsed from `Signature-Input` HTTP header
- Used to construct signature base string
- Validated by server before signature verification

---

### 2. PublicKeyCache (New)

**Purpose**: In-memory cache of bot public keys fetched from directories

**Attributes**:
```typescript
interface PublicKeyCacheEntry {
  keyid: string;              // JWK thumbprint (cache key)
  publicKey: KeyObject;       // Ed25519 public key (crypto module)
  directoryUrl: string;       // Source URL (for refresh)
  cachedAt: number;           // Unix timestamp (milliseconds)
  expiresAt: number;          // Unix timestamp (milliseconds)
}

class PublicKeyCache {
  private cache: Map<string, PublicKeyCacheEntry>;
  private ttlSeconds: number; // Default: 3600 (1 hour)
}
```

**Operations**:
- `get(keyid: string): PublicKeyCacheEntry | null` - Lookup key, check expiry
- `set(keyid: string, publicKey: KeyObject, directoryUrl: string)` - Cache with TTL
- `has(keyid: string): boolean` - Check if valid (non-expired) entry exists
- `clear()` - Empty cache (for testing)
- `prune()` - Remove expired entries (periodic cleanup)

**Storage**: In-memory `Map` only (no persistence)

**Expiry Strategy**:
- TTL configurable via `PUBLIC_KEY_CACHE_TTL_SECONDS` (default 3600)
- Lazy expiry check on `get()`
- Periodic pruning via `setInterval()` (every 5 minutes)

**Relations**:
- Populated from `DirectoryDocument` (fetched via HTTP)
- Used by server during signature verification
- Keyed by `keyid` from `SignatureInput`

---

### 3. NonceTracker (New, Optional)

**Purpose**: Track used nonces to prevent replay attacks (when enabled)

**Attributes**:
```typescript
interface NonceEntry {
  nonce: string;              // Base64url nonce value (unique key)
  usedAt: number;             // Unix timestamp (milliseconds)
  expiresAt: number;          // Unix timestamp (milliseconds)
}

class NonceTracker {
  private nonces: Map<string, NonceEntry>;
  private enabled: boolean;   // From ENABLE_NONCE_VALIDATION env var
}
```

**Operations**:
- `check(nonce: string, signatureExpires: number): boolean` - Returns true if nonce is unique
- `record(nonce: string, signatureExpires: number)` - Store nonce with expiry
- `prune()` - Remove expired nonces (periodic cleanup)
- `isEnabled(): boolean` - Check if validation is active

**Storage**: In-memory `Map` only (no persistence)

**Expiry Strategy**:
- Nonce expires when signature expires (`signatureExpires` timestamp)
- Prevents unbounded growth (old nonces auto-removed)
- Periodic pruning via `setInterval()` (every 1 minute)

**Replay Prevention Logic**:
```typescript
function check(nonce: string, signatureExpires: number): boolean {
  // If nonce validation disabled, always pass
  if (!this.enabled) return true;
  
  // Check if nonce already used
  if (this.nonces.has(nonce)) {
    return false; // Replay detected
  }
  
  // Nonce is unique - record it
  this.record(nonce, signatureExpires);
  return true;
}
```

**Relations**:
- Nonce value from `SignatureInput.nonce`
- Expiry from `SignatureInput.expires`
- Failure triggers 429 Too Many Requests response

---

### 4. DirectoryDocument (External)

**Purpose**: JSON document fetched from `Signature-Agent` URL containing bot's public key

**Format** (per draft-meunier-http-message-signatures-directory-01):
```typescript
interface DirectoryDocument {
  keys: JWKKey[];
  signature_agent: string;    // Self-referential URL
  purpose?: string;           // Optional (e.g., "bot-authentication")
}

interface JWKKey {
  kty: "OKP";                 // Key type (Octet Key Pair)
  crv: "Ed25519";             // Curve name
  kid: string;                // Key ID (JWK thumbprint)
  x: string;                  // Base64url public key bytes
  use: "sig";                 // Key usage (signature)
  alg?: "EdDSA";              // Algorithm (optional)
  nbf?: number;               // Not before (Unix timestamp, optional)
  exp?: number;               // Expiry (Unix timestamp, optional)
}
```

**Fetching**:
- URL from `Signature-Agent` header (e.g., `https://bot.example.com/.well-known/web-bot-auth`)
- HTTP GET request (TLS required)
- Parse JSON response
- Extract matching `kid` from `keys` array
- Convert JWK to `KeyObject` using crypto module

**Caching**:
- Fetched document stored in `PublicKeyCache`
- Refetched on cache miss or expiry
- Failure to fetch: Use cached key if available, else return 503 Service Unavailable

**Relations**:
- `kid` matches `SignatureInput.keyid`
- Loaded into `PublicKeyCache` for subsequent requests
- URL from HTTP `Signature-Agent` header

---

## Entity Relationships

```
┌─────────────────────┐
│ HTTP Request        │
│ Headers:            │
│ - Signature-Input   │──┐
│ - Signature         │  │
│ - Signature-Agent   │  │
└─────────────────────┘  │
                         │ Parse
                         ▼
                ┌────────────────────┐
                │ SignatureInput     │
                │ - keyid            │
                │ - tag              │
                │ - created/expires  │
                │ - nonce (optional) │
                └────────────────────┘
                         │
         ┌───────────────┼───────────────┐
         │               │               │
         ▼               ▼               ▼
┌─────────────────┐ ┌──────────────┐ ┌─────────────┐
│ PublicKeyCache  │ │ NonceTracker │ │ Validation  │
│ - Lookup keyid  │ │ - Check nonce│ │ - Timestamps│
│ - Fetch if miss │ │ - Record use │ │ - Tag value │
└─────────────────┘ └──────────────┘ └─────────────┘
         │                                      │
         │ If cache miss                        │
         ▼                                      │
┌─────────────────────┐                        │
│ DirectoryDocument   │                        │
│ (fetched via HTTPS) │                        │
│ - Parse JWK         │                        │
│ - Convert to KeyObj │                        │
└─────────────────────┘                        │
                                                ▼
                                    ┌──────────────────┐
                                    │ Signature Verify │
                                    │ (Ed25519)        │
                                    └──────────────────┘
                                                │
                                                ▼
                                    ┌──────────────────┐
                                    │ Accept/Reject    │
                                    │ 200 / 403 / 429  │
                                    └──────────────────┘
```

---

## State Management

### Client State (Ephemeral)

**Cached at Startup**:
- Private key (from environment variable)
- JWK thumbprint (computed once)

**Per-Request State**:
- Nonce (generated fresh each time)
- Created timestamp (current time)
- Expires timestamp (created + 24 hours)

**No Persistence**: Client is stateless, no database needed

---

### Server State (In-Memory)

**Cached Data**:
1. **PublicKeyCache**: Map of keyid → PublicKeyCacheEntry
   - Size: ~10-100 entries typical (one per bot)
   - Memory: ~1KB per entry (public key + metadata)
   - Cleanup: Auto-prune expired entries every 5 minutes

2. **NonceTracker**: Map of nonce → NonceEntry
   - Size: Unbounded (depends on request rate)
   - Memory: ~100 bytes per nonce
   - Cleanup: Auto-prune expired nonces every 1 minute
   - Risk: Memory growth if high traffic (mitigated by expiry-based pruning)

**No Persistence**: All state in-memory, lost on restart (acceptable for MVP)

**Future Considerations** (if needed):
- Redis for nonce tracking (multi-instance deployments)
- Persistent public key cache (faster cold starts)
- Metrics tracking (cache hit rates, nonce replay attempts)

---

## Configuration (Environment Variables)

```typescript
interface WebBotAuthConfig {
  // Public key caching
  PUBLIC_KEY_CACHE_TTL_SECONDS: number;     // Default: 3600 (1 hour)
  
  // Nonce validation
  ENABLE_NONCE_VALIDATION: boolean;         // Default: false
  NONCE_CLEANUP_INTERVAL_SECONDS: number;   // Default: 60
  
  // Timestamp validation
  CLOCK_SKEW_TOLERANCE_SECONDS: number;     // Default: 300 (5 minutes)
  MAX_SIGNATURE_LIFETIME_SECONDS: number;   // Default: 86400 (24 hours)
  
  // TLS enforcement
  REQUIRE_TLS: boolean;                     // Default: true (production)
  
  // Directory fetching
  DIRECTORY_FETCH_TIMEOUT_MS: number;       // Default: 5000 (5 seconds)
  
  // Client configuration
  SIGNATURE_AGENT_URL: string | undefined;  // Optional directory URL
  SIGNATURE_EXPIRES_AFTER_SECONDS: number;  // Default: 86400 (24 hours)
}
```

---

## File Locations

### Existing Files (Modified)

1. **src/lib/signature.ts**:
   - Update `SignatureInput` interface
   - Add JWK thumbprint functions
   - Add nonce generation
   - Update signature base building

2. **src/client.ts**:
   - Add nonce generation per request
   - Compute and cache JWK thumbprint
   - Include web-bot-auth parameters

3. **src/server.ts**:
   - Add validation functions (timestamps, tag, nonce)
   - Add PublicKeyCache class
   - Add NonceTracker class
   - Add directory fetching

### New Files

4. **src/lib/web-bot-auth.ts** (optional, for organization):
   - `PublicKeyCache` class
   - `NonceTracker` class
   - `DirectoryDocument` types
   - Validation helpers

5. **tests/integration/web-bot-auth.test.ts**:
   - Integration test suite
   - Test data fixtures

---

## Summary

The data model extends existing signature types with minimal new entities:
- **SignatureInput**: Add 3 new fields (expires, tag, nonce)
- **PublicKeyCache**: New in-memory cache (simple Map)
- **NonceTracker**: New in-memory tracker (simple Map, optional)
- **DirectoryDocument**: External JSON (fetched, not stored)

All state is ephemeral (in-memory), no database required. Aligns with Principle I (Radical Simplicity).

Ready to proceed to contracts and quickstart generation.
