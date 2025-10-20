# Research: Web-Bot-Auth Implementation

**Feature**: 003-web-bot-auth  
**Date**: 2025-10-03  
**Status**: Complete

## Overview

This document resolves technical decisions and clarifications from the specification to enable implementation planning.

---

## Clarifications Resolved

### CLARIFICATION-001: Client Directory Support

**Question**: Should the client implementation support fetching public keys from a directory, or only publishing them?

**Decision**: **Publishing only for initial scope**

**Rationale**:
- The client's primary role is to sign outbound requests with its private key
- Publishing the public key in a directory (via `Signature-Agent` header) allows servers to fetch and verify
- Client-side key fetching would be for verifying server signatures (not in spec scope)
- Keeps implementation simple and focused on bot→server authentication
- Directory fetching is a server-side concern (CLARIFICATION-002)

**Implementation**:
- Client will include `Signature-Agent` header pointing to a static directory URL
- Directory can be a simple HTTPS endpoint serving a JSON file with the bot's public key
- Directory endpoint implementation is optional (can be external/third-party)

---

### CLARIFICATION-002: Server Public Key Caching

**Question**: Should the server cache public keys from directories, and if so, for how long?

**Decision**: **In-memory cache with configurable TTL, default 1 hour**

**Rationale**:
- Fetching public keys on every request adds latency and external dependency
- Public keys rarely change (only on key rotation)
- In-memory cache keeps it simple (no Redis/database complexity)
- 1-hour TTL balances freshness with performance
- Configurable TTL allows operators to adjust for their security posture

**Implementation**:
- Use TypeScript `Map<keyid, {publicKey, expiresAt}>` for cache
- On signature verification:
  1. Check cache for keyid
  2. If miss or expired: fetch from `Signature-Agent` URL
  3. Cache with TTL (default 3600 seconds)
  4. Use cached key for verification
- Environment variable: `PUBLIC_KEY_CACHE_TTL_SECONDS` (default: 3600)

**Alternatives Considered**:
- No caching: Too slow, creates external dependency on every request
- Persistent cache (file/DB): Adds complexity, violates Principle I (Radical Simplicity)
- Infinite cache: Prevents key rotation, security risk

---

### CLARIFICATION-003: Nonce Validation Requirement

**Question**: Should nonce validation be mandatory or optional for servers?

**Decision**: **Optional but documented for production deployments**

**Rationale**:
- Nonce validation requires state (cache/database) which adds complexity
- Different deployments have different replay attack risk profiles
- Simple deployments (localhost, dev) don't need replay protection
- Production deployments should enable nonce validation
- Aligns with Principle III (Ship Fast) - ship without nonce first, add later if needed

**Implementation**:
- Server accepts nonce parameter but validation is controlled by flag
- Environment variable: `ENABLE_NONCE_VALIDATION` (default: false)
- When enabled:
  - Use in-memory `Map<nonce, expiresAt>` for tracking
  - Check nonce uniqueness within signature validity window
  - Reject duplicate nonces with 429 Too Many Requests
  - Auto-expire nonces after signature expiry time
- When disabled:
  - Parse nonce but don't validate uniqueness
  - Log warning if nonce missing (security recommendation)

**Nonce Storage Strategy**:
- In-memory Map for simplicity (startup phase)
- Future: Could add Redis adapter if multi-instance deployment needed
- Defer persistent storage until proven necessary (Principle III)

**Alternatives Considered**:
- Mandatory nonce: Blocks simple use cases, adds complexity
- No nonce support: Leaves servers vulnerable to replay attacks
- Database-backed: Over-engineered for initial scope

---

## Technical Decisions

### JWK Thumbprint Generation

**Decision**: Use Bun's built-in crypto module to compute SHA-256 thumbprint per RFC 7638

**Implementation**:
```typescript
import { createHash } from 'crypto';

function computeJWKThumbprint(publicKey: KeyObject): string {
  // Extract Ed25519 public key bytes (32 bytes)
  const keyBytes = publicKey.export({ type: 'spki', format: 'der' });
  
  // Build JWK representation per RFC 8037
  const jwk = {
    crv: 'Ed25519',
    kty: 'OKP',
    x: base64url(keyBytes)
  };
  
  // Canonical JSON serialization
  const canonicalJWK = JSON.stringify(jwk, Object.keys(jwk).sort());
  
  // SHA-256 hash and base64url encode
  return base64url(createHash('sha256').update(canonicalJWK).digest());
}
```

**Rationale**:
- RFC 7638 Appendix A.3 specifies thumbprint for EdDSA keys
- Built-in crypto module has all needed primitives
- Zero external dependencies (Principle I)

---

### Tag Validation

**Decision**: Server MUST validate `tag="web-bot-auth"` and SHOULD reject other tags

**Implementation**:
- Parse `@signature-params` and extract `tag` value
- Reject signatures where `tag !== "web-bot-auth"` with 400 Bad Request
- Log rejected tags for monitoring/debugging

**Rationale**:
- Distinguishes web-bot-auth from other HTTP signature uses
- Prevents confusion with other signature schemes
- Spec explicitly requires this (FR-008)

---

### Timestamp Validation

**Decision**: Validate `created` and `expires` with ±5 minute clock skew tolerance

**Implementation**:
```typescript
const CLOCK_SKEW_SECONDS = 300; // 5 minutes

function validateTimestamps(created: number, expires: number): boolean {
  const now = Math.floor(Date.now() / 1000);
  
  // created must not be in the future (with skew)
  if (created > now + CLOCK_SKEW_SECONDS) {
    return false;
  }
  
  // expires must not be in the past (with skew)
  if (expires < now - CLOCK_SKEW_SECONDS) {
    return false;
  }
  
  // expires must be after created
  if (expires <= created) {
    return false;
  }
  
  return true;
}
```

**Rationale**:
- 5 minutes handles typical NTP drift
- Prevents replay of expired signatures
- Catches clock misconfiguration early

---

### Directory Format

**Decision**: Simple JSON file with JWK public key, served over HTTPS

**Format**:
```json
{
  "keys": [{
    "kty": "OKP",
    "crv": "Ed25519",
    "kid": "base64url-thumbprint",
    "x": "base64url-encoded-public-key",
    "use": "sig",
    "alg": "EdDSA"
  }],
  "signature_agent": "https://example.com/.well-known/web-bot-auth",
  "purpose": "bot-authentication"
}
```

**Implementation**:
- Server fetches directory URL from `Signature-Agent` header
- Parses JSON, extracts matching `kid` (keyid)
- Converts JWK to KeyObject for verification
- Caches as per CLARIFICATION-002

**Rationale**:
- Follows draft-meunier-http-message-signatures-directory-01
- Standard JWK format (RFC 7517)
- Simple to generate and serve statically

---

## Testing Strategy

### Manual Testing (Primary)

**Quickstart scenarios**:
1. Client signs request with web-bot-auth tag → Server verifies successfully
2. Client sends request with nonce → Server accepts (nonce validation off)
3. Server enables nonce validation → Client sends duplicate nonce → 429 rejected
4. Client sends expired signature → Server rejects with 403
5. Server fetches public key from directory → Caches → Reuses cached key

### Integration Tests (Per Principle IV)

**Single test file**: `tests/integration/web-bot-auth.test.ts`

**Test cases** (<5 seconds total):
1. End-to-end signature flow: client signs → server verifies → 200 OK
2. Invalid signature: client signs with wrong key → server rejects → 403
3. Missing headers: request without signature → server rejects → 403
4. Tag validation: wrong tag → server rejects → 400
5. Nonce replay: duplicate nonce → server rejects → 429 (when enabled)
6. Timestamp validation: expired signature → server rejects → 403

**Infrastructure**:
- Use Bun's built-in test runner (`bun test`)
- Spin up real HTTP server in test process
- Make actual HTTP requests (not mocks)
- Teardown server after tests complete

---

## Dependencies

**Zero new dependencies** - All functionality available in Bun runtime:
- `crypto` module: Ed25519, SHA-256, JWK operations
- `fetch` API: Directory fetching (server-side)
- Built-in HTTP server: Testing
- Built-in test runner: Integration tests

---

## Performance Considerations

### Signature Generation (Client)
- JWK thumbprint: Computed once at startup, cached
- Nonce generation: `crypto.randomBytes(64)` per request (~1ms)
- Signature computation: Ed25519 native implementation (~2ms)
- **Total overhead**: <5ms per request

### Signature Verification (Server)
- Tag/timestamp validation: <1ms (string checks, arithmetic)
- Public key cache lookup: O(1) Map access (~0.1ms)
- Directory fetch (cache miss): 50-200ms (external HTTP call)
- Signature verification: Ed25519 native implementation (~3ms)
- Nonce check (if enabled): O(1) Map access (~0.1ms)
- **Total overhead**: <5ms (cached), <200ms (cache miss)

**Optimization deferred** (per Principle III):
- Persistent nonce storage: Only if multi-instance needed
- Public key preloading: Only if cold start latency is issue
- Signature batching: Only if throughput becomes bottleneck

---

## Security Considerations

### Key Management
- Private keys stored in environment variables (`.env` file, 0600 permissions)
- Public keys published in directory (safe to distribute)
- JWK thumbprint prevents keyid collision attacks

### Replay Protection
- Nonce validation (optional, recommended for production)
- Timestamp validation (always enabled)
- Combined: Prevents replay within signature validity window

### TLS Enforcement
- Server SHOULD reject non-HTTPS requests with signatures
- Environment variable: `REQUIRE_TLS` (default: true in production)
- Prevents signature interception and replay over insecure channels

### Clock Skew
- 5-minute tolerance handles NTP drift
- Does not weaken replay protection (nonce still required)
- Logs warnings if skew exceeds threshold (monitoring)

---

## Migration from Feature 002

**Existing Code**:
- `src/lib/signature.ts`: Core signature functions
- `src/client.ts`: Request signing
- `src/server.ts`: Signature verification

**Changes Required**:
1. **signature.ts**:
   - Add `computeJWKThumbprint()` function
   - Add `generateNonce()` function  
   - Update `SignatureInput` interface: add `tag`, `nonce`, `expires`
   - Update `formatSignatureHeaders()`: include new parameters

2. **client.ts**:
   - Compute JWK thumbprint at startup (cache)
   - Generate nonce per request
   - Set `expires` = `created` + 24 hours (configurable)
   - Add `tag="web-bot-auth"` to signature params
   - Include `Signature-Agent` header (optional, via env var)

3. **server.ts**:
   - Add timestamp validation
   - Add tag validation
   - Add nonce tracking (if enabled)
   - Add public key cache
   - Add directory fetching (if Signature-Agent present)

**Backward Compatibility**:
- Keep existing signature format working (tag optional for now)
- Add feature flag: `ENABLE_WEB_BOT_AUTH_MODE` (default: false)
- When enabled: Enforce web-bot-auth requirements
- When disabled: Accept legacy signatures (for gradual migration)

---

## Open Questions (Deferred)

1. **Multi-key support**: How to handle multiple bot identities?
   - **Decision**: Single key for MVP, defer until needed
   
2. **Key rotation**: How to handle graceful key transitions?
   - **Decision**: Manual process (generate new key, update directory, wait for cache expiry)
   - Future: Support key rollover with `nbf` (not before) in JWK

3. **Directory server**: Should we provide a reference implementation?
   - **Decision**: Document how to create static JSON file, defer server implementation
   - Can use GitHub Pages, S3, or any HTTPS server

4. **Nonce persistence**: Redis vs. database vs. in-memory?
   - **Decision**: In-memory Map for MVP
   - Future: Add adapter pattern if multi-instance deployment needed

---

## Summary

All CLARIFICATION items resolved with pragmatic decisions that prioritize:
- Simplicity (in-memory caching, no external services)
- Flexibility (optional nonce validation, configurable TTLs)
- Speed (ship basic flow first, add complexity later)

Ready to proceed to Phase 1 (data model and contracts).
