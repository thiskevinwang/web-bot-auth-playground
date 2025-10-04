# Feature Specification: RFC9421 HTTP Message Signatures App

**Feature Branch**: `001-build-a-simple`  
**Created**: 2025-10-03  
**Status**: Draft  
**Input**: User description: "Build a simple app that revolves around RFC9421 (HTTP message signatures). The app should include one web-server that verifies incoming HTTP Message Signatures, and one executable script that Signs and sends HTTP Message signatures."

---

## ⚡ Quick Guidelines
- ✅ Focus on WHAT users need and WHY
- ❌ Avoid HOW to implement (no tech stack, APIs, code structure)
- 👥 Keep it simple - favor clarity over completeness
- 🚀 Ship fast - specs should enable quick iteration, not delay shipping

---

## User Scenarios *(mandatory)*

### Primary User Story
A developer needs to implement secure HTTP communication between a client script and a server using RFC9421 HTTP Message Signatures for authentication and integrity verification. The client script signs outgoing HTTP requests, and the server verifies these signatures before processing requests.

### Acceptance Scenarios
1. **Given** a server is running, **When** a client script sends a signed HTTP request with valid signature, **Then** the server successfully verifies the signature and processes the request
2. **Given** a server is running, **When** a client script sends a request with an invalid or missing signature, **Then** the server rejects the request and returns an appropriate error
3. **Given** a client script with signing capabilities, **When** a user executes the script with request parameters, **Then** the script generates a valid RFC9421 signature and sends the HTTP request
4. **Given** the server receives a signed request, **When** the signature verification succeeds, **Then** the server logs the successful verification and returns a success response

### Edge Cases *(optional - include only if critical)*
- What happens when the signing key is missing or invalid?
- How does the server handle requests with expired timestamps in signatures?
- What happens when required signature components are missing from the request?
- How does the system handle replay attacks (same signature sent multiple times)?

## Requirements *(mandatory)*

### Functional Requirements

**Server Requirements:**
- **FR-001**: Server MUST accept incoming HTTP requests and extract signature headers
- **FR-002**: Server MUST verify HTTP Message Signatures according to RFC9421 specification
- **FR-003**: Server MUST validate signature components (covered components, timestamp, nonce if present)
- **FR-004**: Server MUST reject requests with invalid, missing, or malformed signatures
- **FR-005**: Server MUST return appropriate HTTP status codes (200 for valid, 401/403 for invalid signatures)
- **FR-006**: Server MUST support at least one cryptographic algorithm (suggest HMAC-SHA256 or RSA-PSS-SHA256 as default to ship faster)

**Client Script Requirements:**
- **FR-007**: Client script MUST generate HTTP Message Signatures according to RFC9421 specification
- **FR-008**: Client script MUST sign request components (method, path, headers, body digest if present)
- **FR-009**: Client script MUST add signature headers to outgoing HTTP requests
- **FR-010**: Client script MUST be executable from command line with configurable parameters
- **FR-011**: Client script MUST support sending GET and POST requests (minimum viable set)

**Common Requirements:**
- **FR-012**: System MUST use shared cryptographic keys or key pairs for signing and verification
- **FR-013**: System MUST handle signature metadata (algorithm, key identifier, created timestamp)
- **FR-014**: Error messages MUST clearly indicate signature verification failures

### Key Entities *(include if feature involves data)*

- **HTTP Request**: Contains method, path, headers, optional body; carries signature in Signature and Signature-Input headers
- **Signature**: Contains signature bytes, algorithm identifier, key identifier, covered components list, creation timestamp
- **Cryptographic Key**: Shared secret (HMAC) or key pair (RSA/ECDSA); identified by key ID; used for signing and verification
- **Signature Components**: Request elements included in signature (e.g., @method, @path, @authority, content-digest, specific headers)

---

## Review & Acceptance Checklist
*GATE: Automated checks run during main() execution*

### Content Quality
- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Simple and concise (Constitution Principle I: Radical Simplicity)
- [x] Mandatory sections completed

### Requirement Completeness
- [x] Critical [NEEDS CLARIFICATION] markers resolved (minor ones can ship with defaults)
- [x] Requirements are actionable
- [x] Scope is clearly bounded
- [x] Enables fast iteration (Constitution Principle III: Ship Fast)

---

## Execution Status
*Updated by main() during processing*

- [x] User description parsed
- [x] Key concepts extracted
- [x] Ambiguities marked (edge cases noted, defaults suggested)
- [x] User scenarios defined
- [x] Requirements generated
- [x] Entities identified
- [x] Review checklist passed

---

## Notes

**Scope Boundaries:**
- Focus on core RFC9421 signature creation and verification only
- Single algorithm support initially (can expand later)
- Basic error handling (detailed error codes optional)
- No user management or key rotation in initial version
- No advanced features like signature rotation or multi-signature support

**Suggested Defaults (to ship faster):**
- Use HMAC-SHA256 for simplicity (symmetric key, easier to implement)
- Support minimal signature components: @method, @path, @authority, content-digest
- Use simple file-based key storage (e.g., environment variable or config file)
- Log to stdout/stderr (no structured logging initially)

**RFC9421 Key Concepts:**
- Signature-Input header: Contains signature metadata (algorithm, components, timestamps)
- Signature header: Contains actual signature bytes (base64 encoded)
- Covered components: Request parts included in signature calculation
- Signature base: Canonical representation of covered components for signing
