# Feature Specification: Ed25519 Signing

**Feature ID**: 002-ed25519-signing  
**Branch**: `002-ed25519-signing`  
**Date**: October 3, 2025  
**Status**: Planning

## Overview

Migrate the HTTP message signature implementation from HMAC-SHA256 symmetric signing to Ed25519 asymmetric signing. This enables better key management practices where the server holds only the public key for verification, while clients use private keys for signing.

## Problem Statement

The current implementation uses HMAC-SHA256 with a shared secret (symmetric cryptography). This requires:
- Both client and server to possess the same secret key
- Secure distribution of the shared secret to all clients
- No ability to revoke individual client access without rotating the shared secret

Ed25519 asymmetric signing solves these issues by:
- Clients sign with their private keys (never shared)
- Server verifies with public keys (safe to distribute)
- Individual client keys can be revoked without affecting others
- Stronger cryptographic properties with smaller key sizes

## User Stories

### US1: Generate Ed25519 Key Pair
**As a** developer  
**I want** to generate Ed25519 key pairs  
**So that** I can sign requests with the private key and share the public key with the server

**Acceptance Criteria:**
- CLI tool or script generates Ed25519 key pair
- Private key saved securely (PEM format recommended)
- Public key exported for server configuration
- Keys compatible with Node.js/Bun crypto APIs

### US2: Client Signs Requests with Ed25519
**As a** client application  
**I want** to sign HTTP requests using my Ed25519 private key  
**So that** the server can verify my identity without sharing secrets

**Acceptance Criteria:**
- Client loads Ed25519 private key from environment or file
- Signature base string constructed per RFC9421
- Signature generated using Ed25519 (not HMAC-SHA256)
- Signature-Input header updated with algorithm "ed25519"
- Backward compatible error messages if key missing/invalid

### US3: Server Verifies Ed25519 Signatures
**As a** server application  
**I want** to verify incoming Ed25519 signatures using public keys  
**So that** I can authenticate clients without possessing their private keys

**Acceptance Criteria:**
- Server loads Ed25519 public key(s) from environment or file
- Signature verification uses Ed25519 algorithm
- Rejects requests with invalid/missing signatures
- Returns clear error messages for signature failures
- Health endpoint remains unauthenticated

## Technical Requirements

### Functional Requirements

**FR1: Ed25519 Key Generation**
- Generate 32-byte Ed25519 private key
- Derive corresponding 32-byte public key
- Export keys in standard format (PEM or hex)
- Documentation for key generation process

**FR2: Client Signing**
- Replace `signRequest()` to use Ed25519 instead of HMAC
- Update algorithm identifier to "ed25519" in Signature-Input
- Maintain RFC9421 signature base string format
- Use Bun/Node.js built-in crypto module (zero dependencies)

**FR3: Server Verification**
- Replace `verifySignature()` to use Ed25519 verification
- Accept algorithm "ed25519" (reject others)
- Load public key from environment variable or file
- Maintain existing error handling patterns

**FR4: Configuration**
- Replace `HMAC_SECRET` with `ED25519_PRIVATE_KEY` (client)
- Replace `HMAC_SECRET` with `ED25519_PUBLIC_KEY` (server)
- Support both PEM and hex-encoded keys
- Clear error messages if keys missing/malformed

### Non-Functional Requirements

**NFR1: Security**
- Private keys never transmitted or logged
- Keys stored with appropriate file permissions (0600)
- Public keys safe to distribute/log
- Constant-time signature verification (inherent in Ed25519)

**NFR2: Performance**
- Ed25519 signing/verification faster than HMAC-SHA256
- No measurable latency impact on request/response cycle
- Key loading occurs once at startup (not per-request)

**NFR3: Compatibility**
- Maintain RFC9421 compliance
- Signature base string format unchanged
- Only algorithm field changes ("hmac-sha256" → "ed25519")
- Existing test patterns applicable

**NFR4: Simplicity (Constitutional)**
- Zero new dependencies (use Bun/Node.js crypto)
- Minimal code changes to existing signature.ts
- Flat structure maintained (no new directories)
- Key generation via simple script or README instructions

## Success Criteria

1. **Working Ed25519 Implementation**
   - Client signs requests with Ed25519 private key
   - Server verifies signatures with Ed25519 public key
   - All existing endpoints functional (health, echo, verify)

2. **Zero External Dependencies**
   - Uses only Bun/Node.js built-in `crypto` module
   - No npm packages added to package.json

3. **Documentation Updated**
   - README shows key generation steps
   - Environment variable names updated (.env.example)
   - Quick start guide reflects new setup

4. **Manual Testing Passes**
   - Server starts without errors
   - Client sends signed request successfully
   - Invalid signature rejected by server
   - Health endpoint works without signature

## Out of Scope

- Multiple key support (multiple clients with different keys)
- Key rotation mechanisms
- Certificate-based identity
- Integration with key management services (KMS)
- Automated testing infrastructure (manual smoke tests sufficient per constitution)

## Assumptions & Constraints

**Assumptions:**
- Bun 1.1+ provides Ed25519 support in built-in crypto module
- RFC9421 allows "ed25519" as algorithm identifier
- Users can generate keys via OpenSSL or similar tools

**Constraints:**
- Must maintain zero-dependency principle
- Cannot add testing frameworks (manual testing only)
- Must ship working prototype in <3 days
- Performance must not degrade vs HMAC

## Dependencies & Integration

**Internal Dependencies:**
- `src/lib/signature.ts` - Core signing/verification logic
- `src/client.ts` - CLI client that signs requests
- `src/server.ts` - HTTP server that verifies signatures
- `.env` - Environment configuration

**External Dependencies:**
- None (Bun built-in crypto only)

**Integration Points:**
- Bun `crypto` module for Ed25519 operations
- RFC9421 signature base string format (unchanged)

## Open Questions

None - straightforward migration from symmetric to asymmetric signing using standard Ed25519 algorithm.

## Clarifications

### Session 1: Initial Specification
**Date**: October 3, 2025  
**Participant**: User

**Decisions Made:**
1. Migrate from HMAC-SHA256 to Ed25519 asymmetric signing
2. Update both client and server implementations
3. Maintain RFC9421 compliance throughout
4. Use Bun built-in crypto module (zero dependencies)
5. Manual smoke testing sufficient for validation

**Context Established:**
- Existing implementation uses HMAC-SHA256 with shared secret
- Zero-dependency principle from constitution must be maintained
- Simple migration path: replace signing/verification functions
- Keep RFC9421 signature base string format unchanged

**Ambiguities Resolved:**
- Algorithm identifier: "ed25519" (per RFC9421 recommendations)
- Key format: PEM or hex-encoded (both acceptable, hex simpler)
- Configuration: Environment variables for keys (existing pattern)
- Testing: Manual testing via client CLI (per constitution Ship Fast principle)
