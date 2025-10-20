# Feature Specification: Web-Bot-Auth Implementation

**Feature Branch**: `003-web-bot-auth`  
**Created**: October 3, 2025  
**Status**: Draft  
**Input**: User description: "web-bot-auth - extend the project with web-bot-auth capabilities based on draft-meunier-web-bot-auth-architecture"

## Execution Flow (main)
```
1. Parse user description from Input ✓
2. Extract key concepts: bot authentication, HTTP message signatures, cryptographic verification
3. User Scenarios & Testing defined
4. Functional Requirements generated
5. Key Entities identified
6. Review Checklist pending
7. Return: Spec ready for planning
```

---

## ⚡ Quick Guidelines
- ✅ Focus on WHAT bots need to authenticate and WHY servers need to verify them
- ❌ Avoid implementation specifics (defer to planning phase)
- 👥 Enable automated traffic identification with cryptographic confidence
- 🚀 Build on existing Ed25519 infrastructure for rapid deployment

---

## User Scenarios *(mandatory)*

### Primary User Story
As an **automated HTTP client (bot)**, I need to cryptographically sign my outbound requests so that **HTTP servers** can verify my identity with confidence and distinguish me from malicious actors attempting to impersonate legitimate automated traffic.

As an **HTTP server operator**, I want to verify cryptographic signatures on incoming bot requests so that I can trust the claimed identity, enforce access policies, and prevent spoofing attacks.

### Acceptance Scenarios

1. **Given** a bot with an Ed25519 private key and the server's public key directory URL  
   **When** the bot makes an HTTP request  
   **Then** the request includes `Signature`, `Signature-Input`, and `Signature-Agent` headers with tag "web-bot-auth"

2. **Given** a server with access to bot public keys via directory discovery  
   **When** the server receives a signed request  
   **Then** it fetches the public key using the `Signature-Agent` header, validates the signature, and processes the request if valid

3. **Given** a server receives a request without a valid signature  
   **When** the signature is missing, malformed, or verification fails  
   **Then** the server responds with 403 Forbidden and optionally includes `Accept-Signature` header requesting a signature

4. **Given** a bot request includes a nonce in signature parameters  
   **When** the server validates the signature  
   **Then** it checks nonce uniqueness within the signature validity window (created to expires) to prevent replay attacks

5. **Given** a bot's signing key is compromised  
   **When** the bot operator rotates to a new key  
   **Then** the new public key is published in the directory, and requests signed with the old key are rejected after a grace period

### Edge Cases

- **What happens when the directory URL is unreachable?**  
  Server may cache previously fetched public keys, or respond with 503 Service Unavailable if verification cannot proceed.

- **How does the system handle clock skew between client and server?**  
  Server should allow a reasonable time window (e.g., ±5 minutes) when validating `created` and `expires` timestamps.

- **What if multiple signature algorithms are supported?**  
  Initial implementation focuses on `ed25519` only; future extensions may support other algorithms registered with IANA.

- **How are requests without TLS handled?**  
  Server SHOULD reject signatures over non-TLS connections per security best practices (Section 5.1 of spec).

## Requirements *(mandatory)*

### Functional Requirements

**FR-001**: Client MUST generate HTTP signatures using Ed25519 algorithm with tag `web-bot-auth` in `@signature-params`

**FR-002**: Client MUST include `@authority` in signed components and MAY include `signature-agent` header referencing the bot's public key directory URL

**FR-003**: Client MUST set `created` and `expires` timestamps in `@signature-params`, with expiry RECOMMENDED to be no more than 24 hours from creation

**FR-004**: Client SHOULD include a cryptographically random nonce (base64url-encoded, 64-byte array recommended) in `@signature-params` to prevent replay attacks

**FR-005**: Client MUST use a `keyid` parameter that is a base64url JWK SHA-256 Thumbprint of the Ed25519 public key per RFC 7638 Appendix A.3

**FR-006**: Server MUST validate incoming signatures by parsing `Signature-Input` and `Signature` headers, reconstructing the signature base, and verifying with the bot's Ed25519 public key

**FR-007**: Server MAY fetch bot public keys from the directory URL specified in `Signature-Agent` header using the `.well-known` endpoint (per draft-meunier-http-message-signatures-directory)

**FR-008**: Server MUST verify that `tag` parameter equals `web-bot-auth` and MAY reject signatures with unsupported tags

**FR-009**: Server SHOULD validate that `created` timestamp is not in the future (with clock skew tolerance) and `expires` timestamp has not passed

**FR-010**: Server MAY enforce nonce uniqueness constraints (global, location-based, or time-window-based) to prevent replay attacks

**FR-011**: Server SHOULD respond with 403 Forbidden when signature verification fails and MAY include `Accept-Signature` header to request proper authentication

**FR-012**: Server SHOULD respond with 429 Too Many Requests if it suspects replay attacks or requests a new signature even when nonce is provided

**FR-013**: Server SHOULD reject signatures received over non-TLS connections for security reasons

**FR-014**: System MUST NOT use HMAC shared secrets for web-bot-auth signatures (asymmetric keys only per Section 5.5 of spec)

**FR-015**: Bot operators MUST use unique signing keys per distinct bot identity (key reuse across different bots prohibited per Section 5.6 of spec)

### Key Entities

- **Bot (Automated Client)**: An HTTP user agent that signs outbound requests with its Ed25519 private key; identified by a unique key pair and optional directory URL

- **Origin (HTTP Server)**: An HTTP server that receives and verifies signed bot requests using published Ed25519 public keys

- **Signature**: Cryptographic signature over request components (authority, signature-agent, etc.) using Ed25519 algorithm; includes metadata (created, expires, nonce, keyid, tag)

- **Signature-Agent Directory**: A public HTTPS endpoint hosting the bot's public key in JWK format, published at a well-known URL for discovery

- **Key Pair**: Ed25519 asymmetric cryptographic key pair; private key held by bot (never shared), public key published in directory for server verification

- **Nonce**: Base64url-encoded random byte array included in signature parameters to prevent replay attacks; MUST be unique within signature validity window

---

## Review & Acceptance Checklist

### Content Quality
- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value (bot authentication, server verification)
- [x] Simple and concise (Constitution Principle I: Radical Simplicity)
- [x] Mandatory sections completed

### Requirement Completeness
- [x] Requirements are actionable and testable
- [x] Scope is clearly bounded (Ed25519, web-bot-auth tag, RFC 9421 compliance)
- [x] Enables fast iteration (builds on existing Ed25519 infrastructure)
- [ ] Critical [NEEDS CLARIFICATION] markers resolved:
  - **CLARIFICATION-001**: Should the client implementation support fetching public keys from a directory, or only publishing them? (Recommend: publishing only for initial scope)
  - **CLARIFICATION-002**: Should the server cache public keys from directories, and if so, for how long? (Recommend: in-memory cache with configurable TTL, default 1 hour)
  - **CLARIFICATION-003**: Should nonce validation be mandatory or optional for servers? (Recommend: optional but documented for production deployments)

---

## Execution Status

- [x] User description parsed
- [x] Key concepts extracted (bot signing, server verification, directory discovery, replay prevention)
- [x] Ambiguities marked (3 clarifications needed)
- [x] User scenarios defined
- [x] Requirements generated (15 functional requirements)
- [x] Entities identified (6 key entities)
- [ ] Review checklist passed (pending clarifications)

---

## Notes

This specification builds directly on the existing Ed25519 signing infrastructure (feature 002). The core HTTP Message Signatures implementation (RFC 9421) is already present; this feature adds:

1. **Web-bot-auth specific parameters**: tag, keyid format (JWK thumbprint), nonce handling
2. **Signature-Agent header**: for directory-based public key discovery
3. **Server-side directory fetching**: retrieving bot public keys from well-known endpoints
4. **Enhanced validation**: nonce uniqueness checks, timestamp validation, tag verification
5. **Security hardening**: TLS enforcement, replay attack mitigation, key reuse prevention

The specification defers implementation details (caching strategies, nonce storage, directory format) to the planning phase while ensuring all functional requirements align with draft-meunier-web-bot-auth-architecture-03.

**Constitutional Alignment:**
- Principle I (Radical Simplicity): Leverages existing Ed25519 code, adds minimal new concepts
- Principle III (Ship Fast): Can iterate on basic signature flow first, add directory discovery later
- Principle V (No Premature Optimization): Nonce validation and caching left as configurable options

---
