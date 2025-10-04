# Research: RFC9421 HTTP Message Signatures

**Feature**: RFC9421 HTTP Message Signatures App  
**Date**: 2025-10-03  
**Status**: Complete

## Research Topics

### 1. RFC9421 Specification Overview

**Decision**: Implement HMAC-SHA256 signature scheme with minimal required components

**Rationale**:
- RFC9421 defines HTTP Message Signatures for request/response integrity and authentication
- HMAC-SHA256 is simplest algorithm (symmetric key, widely supported, fast)
- Minimum viable components: `@method`, `@path`, `@authority`, `content-digest` (if body present)
- Signature-Input and Signature headers are standard-defined

**Alternatives Considered**:
- RSA-PSS-SHA256: More complex (key pair management), slower, overkill for simple auth
- Ed25519: Not widely supported in Bun's Web Crypto API yet
- Multiple algorithms: Adds complexity, violates Radical Simplicity principle

**Key RFC9421 Concepts**:
- **Signature Base**: Canonical string representation of covered components
- **Signature-Input Header**: Metadata (keyid, algorithm, created timestamp, covered components list)
- **Signature Header**: Base64-encoded signature bytes
- **Covered Components**: Request elements included in signature (`@method`, `@path`, headers, etc.)
- **Derived Components**: Special components prefixed with `@` (method, path, authority, etc.)

### 2. Bun Runtime Capabilities

**Decision**: Use Bun's native HTTP server and Node.js crypto compatibility

**Rationale**:
- Bun 1.1+ includes native HTTP server (Bun.serve) - fast, simple, no dependencies
- Node.js crypto module fully supported in Bun (HMAC, SHA-256, base64)
- Native TypeScript support - no build step needed
- Top-level await supported
- Fetch API built-in for client

**Alternatives Considered**:
- Express.js: Unnecessary dependency, Constitution forbids frameworks with magic
- Node.js native http: Bun.serve is faster and simpler
- Hono/Elysia: Additional dependencies, premature optimization

**Bun APIs to Use**:
- `Bun.serve()`: HTTP server
- `crypto.createHmac()`: HMAC-SHA256 signing/verification
- `fetch()`: HTTP client for sending signed requests
- `Bun.env`: Environment variable access for shared key

### 3. Signature Component Canonicalization

**Decision**: Implement simple string-based canonicalization per RFC9421 Section 2.5

**Rationale**:
- RFC9421 defines exact format for signature base construction
- Each component formatted as: `"component-name": value\n`
- Derived components use `@` prefix and lowercase
- Headers normalized to lowercase
- Preserves order of components as listed in Signature-Input

**Implementation Pattern**:
```
@method: POST
@path: /api/verify
@authority: localhost:3000
content-digest: sha-256=<base64-hash>
```

**Alternatives Considered**:
- JSON serialization: Not RFC9421 compliant
- Custom format: Violates spec, breaks interoperability

### 4. Key Management

**Decision**: Single shared secret in environment variable

**Rationale**:
- HMAC requires shared secret between client and server
- Environment variable is simplest storage (no files, no DB)
- Use `.env` file locally, environment variable in production
- Key ID defaults to "shared-key" (single key supported)

**Alternatives Considered**:
- File-based key storage: More complex, file I/O overhead
- Key rotation: Not needed for MVP, can add later
- Multiple keys: Adds complexity, violates Ship Fast principle
- Asymmetric keys: Requires key pair management, certificate handling

**Security Note**: Shared secret must be kept confidential. Use strong random key (32+ bytes hex).

### 5. Error Handling Strategy

**Decision**: Return clear HTTP status codes and simple error messages

**Rationale**:
- 401 Unauthorized: Missing or invalid signature
- 400 Bad Request: Malformed signature headers
- 200 OK: Valid signature, request processed
- Log errors to stderr for debugging

**Error Messages**:
- "Missing Signature or Signature-Input header"
- "Invalid signature"
- "Malformed Signature-Input header"
- "Unsupported algorithm"

**Alternatives Considered**:
- Detailed error codes: Premature, adds complexity
- Structured error responses: Not needed for MVP
- Silent failures: Poor debugging experience

### 6. Timestamp Validation

**Decision**: Include `created` parameter, no expiration check initially

**Rationale**:
- RFC9421 allows `created` timestamp in Signature-Input
- Helps with debugging and logging
- Expiration check (`expires` parameter) deferred to later
- No replay attack protection in MVP (can add nonce later)

**Alternatives Considered**:
- Clock skew tolerance: Adds complexity, not needed for single-machine testing
- Expiration validation: Requires clock synchronization, deferred
- Nonce-based replay protection: Complex, not in MVP scope

### 7. Request Body Handling

**Decision**: Support `content-digest` for POST requests with body

**Rationale**:
- RFC9421 requires body digest if body present
- Use SHA-256 hash of body, base64-encoded
- Format: `sha-256=<base64-hash>`
- Included in covered components for POST requests

**Implementation**:
- Client: Hash body before signing, add `Content-Digest` header
- Server: Verify body digest matches before signature verification
- GET requests: No body, no digest

**Alternatives Considered**:
- Skip body verification: Violates RFC9421, security risk
- Multiple digest algorithms: Unnecessary complexity

## Technical Decisions Summary

| Area | Decision | Rationale |
|------|----------|-----------|
| Runtime | Bun 1.1+ | Modern, fast, native TypeScript, zero dependencies |
| Algorithm | HMAC-SHA256 | Simplest, symmetric key, widely supported |
| Server | Bun.serve | Native HTTP server, no framework needed |
| Client | Bun fetch API | Built-in, standards-compliant |
| Key Storage | Environment variable | Simplest, no external storage |
| Components | @method, @path, @authority, content-digest | Minimal viable set |
| Error Handling | HTTP status codes + simple messages | Clear, debuggable, no complexity |
| Timestamp | Created only, no expiration | Logging/debugging aid, no validation |

## Dependencies

**External**: None (Bun includes everything needed)  
**Bun Built-ins**:
- `Bun.serve`: HTTP server
- `crypto`: HMAC, SHA-256, base64
- `fetch`: HTTP client
- `Bun.env`: Environment variables

## References

- [RFC9421: HTTP Message Signatures](https://www.rfc-editor.org/rfc/rfc9421.html)
- [Bun Documentation](https://bun.sh/docs)
- [Web Crypto API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)
