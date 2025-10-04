
# Implementation Plan: RFC9421 HTTP Message Signatures App

**Branch**: `001-build-a-simple` | **Date**: 2025-10-03 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-build-a-simple/spec.md`

## Execution Flow (/plan command scope)
```
1. Load feature spec from Input path
   → If not found: ERROR "No feature spec at {path}"
2. Fill Technical Context (scan for NEEDS CLARIFICATION)
   → Detect Project Type from file system structure or context (web=frontend+backend, mobile=app+api)
   → Set Structure Decision based on project type
3. Fill the Constitution Check section based on the content of the constitution document.
4. Evaluate Constitution Check section below
   → If violations exist: Document in Complexity Tracking
   → If no justification possible: ERROR "Simplify approach first"
   → Update Progress Tracking: Initial Constitution Check
5. Execute Phase 0 → research.md
   → If NEEDS CLARIFICATION remain: ERROR "Resolve unknowns"
6. Execute Phase 1 → contracts, data-model.md, quickstart.md, agent-specific template file (e.g., `CLAUDE.md` for Claude Code, `.github/copilot-instructions.md` for GitHub Copilot, `GEMINI.md` for Gemini CLI, `QWEN.md` for Qwen Code, or `AGENTS.md` for all other agents).
7. Re-evaluate Constitution Check section
   → If new violations: Refactor design, return to Phase 1
   → Update Progress Tracking: Post-Design Constitution Check
8. Plan Phase 2 → Describe task generation approach (DO NOT create tasks.md)
9. STOP - Ready for /tasks command
```

**IMPORTANT**: The /plan command STOPS at step 7. Phases 2-4 are executed by other commands:
- Phase 2: /tasks command creates tasks.md
- Phase 3-4: Implementation execution (manual or via tools)

## Summary
Build an RFC9421 HTTP Message Signatures implementation with two components: a web server that verifies incoming signed requests and a client script that signs and sends requests. Uses HMAC-SHA256 for simplicity, Bun runtime for modern JavaScript performance, and minimal dependencies following the Radical Simplicity principle.

## Technical Context
**Language/Version**: TypeScript with Bun v1.1+ (latest stable)
**Primary Dependencies**: Minimal - Bun built-in HTTP server, Node.js crypto module (included with Bun)
**Storage**: Environment variables or .env file for shared HMAC key
**Testing**: Manual testing via quickstart.md scenarios - testing not mandatory per constitution
**Target Platform**: macOS/Linux with Bun runtime
**Project Type**: Single project (server + client script in same codebase)
**Performance Goals**: <50ms signature verification, <10ms signature generation
**Constraints**: RFC9421 compliance, HMAC-SHA256 only initially, no external HTTP libraries
**Scale/Scope**: Single server process, single client script, shared secret authentication

## Constitution Check
*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### I. Radical Simplicity Check
- [x] Can this be solved without new dependencies? (Prefer standard library)
  - **YES**: Using Bun built-ins + Node crypto (bundled), no external HTTP libraries
- [x] Can this be flat instead of nested? (Avoid deep abstractions)
  - **YES**: Flat structure - server.ts, client.ts, signature.ts library
- [x] Is every file/class/function necessary? (Delete before adding)
  - **YES**: Minimal files - 3-4 TypeScript files total
- [x] Can you explain the approach in one sentence?
  - **YES**: "Server verifies HMAC-SHA256 signatures from HTTP headers, client generates them before sending requests"

### II. Modern Stack Check
- [x] Using latest stable language version? (e.g., Node 22+, Python 3.12+, Go 1.23+)
  - **YES**: Bun v1.1+ (latest stable), TypeScript 5.3+
- [x] All dependencies at current versions? (No legacy compatibility)
  - **YES**: Zero external dependencies, using Bun's modern runtime
- [x] Leveraging modern language features to reduce code?
  - **YES**: Native fetch, Web Crypto API, top-level await, native TypeScript

### III. Ship Fast Check
- [x] Is this the simplest thing that works? (Not the perfect thing)
  - **YES**: HMAC-SHA256 only, no key rotation, basic error handling
- [x] Can we ship a working prototype in <3 days?
  - **YES**: Estimated 1-2 days for basic implementation
- [x] Are we deferring optimization until needed?
  - **YES**: No caching, no performance tuning initially
- [x] Is documentation minimal? (README only until needed)
  - **YES**: README with quickstart, inline comments only where necessary

**Complexity Violations**: None - all checks pass

## Project Structure

### Documentation (this feature)
```
specs/001-build-a-simple/
├── plan.md              # This file (/plan command output)
├── research.md          # Phase 0 output (/plan command)
├── data-model.md        # Phase 1 output (/plan command)
├── quickstart.md        # Phase 1 output (/plan command)
├── contracts/           # Phase 1 output (/plan command)
│   └── server-api.yaml  # OpenAPI spec for server endpoints
└── tasks.md             # Phase 2 output (/tasks command - NOT created by /plan)
```

### Source Code (repository root)
```
src/
├── lib/
│   └── signature.ts     # RFC9421 signature generation & verification logic
├── server.ts            # HTTP server with signature verification
└── client.ts            # CLI script for signing and sending requests

package.json             # Bun project config (minimal dependencies)
.env.example             # Example shared secret key
README.md                # Quick start guide
```

**Structure Decision**: Single project structure selected. This is a simple application with server and client in the same codebase, sharing the signature library. No frontend/backend split needed - both components are TypeScript using Bun runtime. Flat structure aligns with Constitution Principle I (Radical Simplicity).

## Phase 0: Outline & Research

**Completed**: 2025-10-03

### Research Topics Investigated:

1. **RFC9421 Specification**: Chose HMAC-SHA256, minimal components (@method, @path, @authority, content-digest)
2. **Bun Runtime**: Native HTTP server (Bun.serve), Node.js crypto compatibility, zero external dependencies
3. **Signature Canonicalization**: RFC9421 Section 2.5 format, component-per-line structure
4. **Key Management**: Single shared secret in environment variable (simplest approach)
5. **Error Handling**: HTTP status codes (401/400/200) with clear messages
6. **Timestamp Validation**: Include `created` timestamp, no expiration check in MVP
7. **Request Body Handling**: SHA-256 content-digest for POST requests

### Key Decisions:
- **Algorithm**: HMAC-SHA256 (symmetric, simple, fast) over RSA/Ed25519
- **Runtime**: Bun 1.1+ for native TypeScript, built-in HTTP, zero dependencies
- **Components**: Minimal viable set - @method, @path, @authority, content-digest
- **Key Storage**: Environment variable (no files, no DB)
- **No Dependencies**: Bun built-ins only (HTTP server, crypto, fetch)

**Output**: [research.md](./research.md) - All technical decisions documented

## Phase 1: Design & Contracts

**Completed**: 2025-10-03

### Data Model Created:

**Core Entities** (5 total):
1. **SignatureInput**: Metadata from Signature-Input header (keyid, algorithm, created, coveredComponents)
2. **SignatureBase**: Canonical string representation per RFC9421
3. **HTTPRequest**: Request with method, URL, headers, body
4. **Signature**: Computed HMAC-SHA256 signature bytes and base64
5. **SharedKey**: HMAC secret (id + secret bytes)

**State Transitions**:
- Client signing flow: HTTPRequest → SignatureInput → SignatureBase → Signature
- Server verification flow: HTTPRequest → parse headers → reconstruct SignatureBase → verify Signature

### API Contracts Created:

**Endpoints** (3 total):
1. **POST /api/verify**: Primary test endpoint, verifies signed POST requests with body
2. **GET /api/echo**: Echo endpoint, verifies signed GET requests without body
3. **GET /health**: Health check, no signature required

**Contract Format**: OpenAPI 3.1 specification in [contracts/server-api.yaml](./contracts/server-api.yaml)

### Quickstart Scenarios Created:

**Manual Test Scenarios** (8 primary + edge cases):
1. Start server and verify health
2. Send signed POST request
3. Send signed GET request
4. Invalid signature rejection
5. Missing signature rejection
6. Wrong shared secret detection
7. Content-digest verification
8. Timestamp validation

**Output**: 
- [data-model.md](./data-model.md) - 5 entities with TypeScript interfaces
- [contracts/server-api.yaml](./contracts/server-api.yaml) - OpenAPI spec
- [quickstart.md](./quickstart.md) - 8 manual test scenarios

### Post-Design Constitution Re-Check:

**I. Radical Simplicity**: ✅ PASS
- 5 simple entities, no ORM, no database, no caching
- 3 endpoints, flat structure, minimal logic
- Zero external dependencies maintained

**II. Modern Stack**: ✅ PASS
- Bun 1.1+, TypeScript 5.3+, modern APIs
- No legacy compatibility

**III. Ship Fast**: ✅ PASS
- Design supports <3 day implementation
- Manual testing (no test infrastructure)
- Minimal documentation (README + quickstart)

**All gates pass - ready for task generation**

## Phase 2: Task Planning Approach
*This section describes what the /tasks command will do - DO NOT execute during /plan*

**Task Generation Strategy**:

From **data-model.md**:
- SignatureInput, SignatureBase, Signature entities → signature.ts library (single file, parallel-safe)
- HTTPRequest, SharedKey → used in server.ts and client.ts

From **contracts/server-api.yaml**:
- POST /api/verify → implementation task
- GET /api/echo → implementation task  
- GET /health → implementation task (simple, no signature)

From **quickstart.md**:
- Each scenario → manual test checklist (no automated tests)

**Ordering Strategy**:
1. **Setup**: Initialize Bun project, package.json, .env.example
2. **Core Library**: Build signature.ts (RFC9421 signing & verification logic)
3. **Server**: Implement server.ts with 3 endpoints
4. **Client**: Implement client.ts CLI script
5. **Polish**: README, manual testing, cleanup

**Task Breakdown** (estimated 12-15 tasks):
- T001-T003: Project setup, dependencies (none), configuration
- T004: signature.ts library [P] - can work independently
- T005: server.ts skeleton [P] - can work independently  
- T006: client.ts skeleton [P] - can work independently
- T007: POST /api/verify endpoint (depends on T004, T005)
- T008: GET /api/echo endpoint (depends on T004, T005)
- T009: GET /health endpoint (depends on T005)
- T010: Client CLI argument parsing (depends on T006)
- T011: Client signature generation (depends on T004, T010)
- T012: README with quickstart (depends on all)
- T013: Manual testing via quickstart.md (final validation)

**Parallelization**:
- T004, T005, T006 can run in parallel (different files)
- T007, T008, T009 sequential (same server.ts file)
- T010, T011 sequential (same client.ts file)

**Estimated Output**: ~13 numbered tasks in tasks.md

**IMPORTANT**: This phase is executed by the /tasks command, NOT by /plan

## Phase 3+: Future Implementation
*These phases are beyond the scope of the /plan command*

**Phase 3**: Task execution (/tasks command creates tasks.md)  
**Phase 4**: Implementation (execute tasks.md following constitutional principles)  
**Phase 5**: Validation (manual testing via quickstart.md, performance checks if needed)

## Complexity Tracking
*Fill ONLY if Constitution Check has violations that must be justified*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| [e.g., 4th project] | [current need] | [why 3 projects insufficient] |
| [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient] |


## Progress Tracking
*This checklist is updated during execution flow*

**Phase Status**:
- [x] Phase 0: Research complete (/plan command)
- [x] Phase 1: Design complete (/plan command)
- [x] Phase 2: Task planning complete (/plan command - describe approach only)
- [x] Phase 3: Tasks generated (/tasks command)
- [ ] Phase 4: Implementation complete
- [ ] Phase 5: Validation passed

**Gate Status**:
- [x] Initial Constitution Check: PASS
- [x] Post-Design Constitution Check: PASS
- [x] All NEEDS CLARIFICATION resolved
- [x] Complexity deviations documented (none - all checks pass)

---
*Based on Constitution v1.0.0 - See `.specify/memory/constitution.md`*
