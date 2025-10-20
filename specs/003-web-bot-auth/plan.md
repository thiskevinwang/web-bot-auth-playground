
# Implementation Plan: Signature-Agent Dynamic Key Lookup

**Branch**: `003-web-bot-auth` | **Date**: 2025-10-04 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/Users/kevin/repos/web-bot-auth-playground/specs/003-web-bot-auth/spec.md`
**Update**: Make server public key lookup fully dynamic via Signature-Agent header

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

**Current State**: 
- Client already sends `Signature-Agent` header with directory URL (T012 complete)
- Server has `fetchPublicKeyFromDirectory()` and `PublicKeyCache` infrastructure (T013, T017 complete)
- Server currently requires hardcoded `ED25519_PUBLIC_KEY` environment variable and falls back to it

**Requirement**: 
Make server public key lookup fully dynamic based on incoming `Signature-Agent` header per Web-Bot-Auth spec (FR-007). This enables the server to verify signatures from multiple different bots, each with their own keys published at their own directory URLs.

**Technical Approach**:
1. Make `ED25519_PUBLIC_KEY` environment variable optional on server
2. Remove fallback to hardcoded public key in verification flow
3. Require `Signature-Agent` header when no fallback key configured
4. Update error messages to guide operators on configuration options

## Technical Context
**Language/Version**: TypeScript 5.3+ / Bun 1.1+
**Primary Dependencies**: None (Bun built-in crypto module only)  
**Storage**: In-memory (Map-based PublicKeyCache and NonceTracker)  
**Testing**: Integration tests in `tests/integration/web-bot-auth.test.ts` (optional, per Principle IV)
**Target Platform**: Bun runtime on macOS/Linux  
**Project Type**: Single project (src/ at repository root)
**Performance Goals**: <100ms signature verification latency  
**Constraints**: Zero external dependencies, HTTP-only (no database)  
**Scale/Scope**: Development/prototype stage, single-instance deployment

**User-Provided Context**:
Update the server to look up public keys from the request's signature agent header as per the web bot auth spec. Update the client to also send the signature agent header as per the web bot auth spec.

## Constitution Check
*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### I. Radical Simplicity Check
- [x] Can this be solved without new dependencies? (Prefer standard library)
  - ✅ Only modifying existing code, no new dependencies
- [x] Can this be flat instead of nested? (Avoid deep abstractions)
  - ✅ Simple if/else logic in existing verification function
- [x] Is every file/class/function necessary? (Delete before adding)
  - ✅ Actually REMOVING code (hardcoded fallback)
- [x] Can you explain the approach in one sentence?
  - ✅ "Make ED25519_PUBLIC_KEY optional and rely on Signature-Agent header for dynamic key lookup"

### II. Modern Stack Check
- [x] Using latest stable language version? (e.g., Node 22+, Python 3.12+, Go 1.23+)
  - ✅ TypeScript 5.3+ / Bun 1.1+
- [x] All dependencies at current versions? (No legacy compatibility)
  - ✅ No dependencies, using Bun built-in crypto
- [x] Leveraging modern language features to reduce code?
  - ✅ Using Map, async/await, KeyObject APIs

### III. Ship Fast Check
- [x] Is this the simplest thing that works? (Not the perfect thing)
  - ✅ Minimal change: make env var optional, remove fallback
- [x] Can we ship a working prototype in <3 days?
  - ✅ Can ship in <1 hour (simple code change)
- [x] Are we deferring optimization until needed?
  - ✅ Using existing cache, no premature optimization
- [x] Is documentation minimal? (README only until needed)
  - ✅ Update README with new optional env var behavior

### IV. Lightweight Integration Testing Check (MEDIUM PRIORITY)
- [x] Are critical HTTP flows identified for integration testing?
  - ✅ Already have tests in `tests/integration/web-bot-auth.test.ts`
- [x] Can integration tests be single-file and run in <5 seconds?
  - ✅ Existing test suite meets this requirement
- [x] Are we using real HTTP client/server (not mocks) for signature flows?
  - ✅ Tests use actual Bun HTTP server
- [x] Are integration tests deferred until after initial ship? (Ship first, test second)
  - ✅ Tests already exist, will update after code change

**Complexity Violations**: None - this change actually reduces complexity by removing the hardcoded fallback

## Project Structure

### Documentation (this feature)
```
specs/[###-feature]/
├── plan.md              # This file (/plan command output)
├── research.md          # Phase 0 output (/plan command)
├── data-model.md        # Phase 1 output (/plan command)
├── quickstart.md        # Phase 1 output (/plan command)
├── contracts/           # Phase 1 output (/plan command)
└── tasks.md             # Phase 2 output (/tasks command - NOT created by /plan)
```

### Source Code (repository root)
<!--
  ACTION REQUIRED: Replace the placeholder tree below with the concrete layout
  for this feature. Delete unused options and expand the chosen structure with
  real paths (e.g., apps/admin, packages/something). The delivered plan must
  not include Option labels.
-->
```
# [REMOVE IF UNUSED] Option 1: Single project (DEFAULT)
src/
├── models/
├── services/
└── lib/

tests/       # Optional - only if testing proves necessary
└── smoke/

# [REMOVE IF UNUSED] Option 2: Web application (when "frontend" + "backend" detected)
backend/
├── src/
│   ├── models/
│   ├── services/
│   └── api/
└── tests/   # Optional

frontend/
├── src/
│   ├── components/
│   ├── pages/
│   └── services/
└── tests/   # Optional

# [REMOVE IF UNUSED] Option 3: Mobile + API (when "iOS/Android" detected)
api/
└── [same as backend above]

ios/ or android/
└── [platform-specific structure: feature modules, UI flows, platform tests]
```
src/
├── client.ts            # ✅ Already sends Signature-Agent header (T012 complete)
├── server.ts            # ⚠️ UPDATE: Make ED25519_PUBLIC_KEY optional, remove hardcoded fallback
├── lib/
│   └── signature.ts     # No changes needed
tests/
└── integration/
    └── web-bot-auth.test.ts  # Update tests for dynamic key lookup
```

**Structure Decision**: Single project structure. This is a minor update to existing server.ts to make public key lookup fully dynamic via Signature-Agent header. Client already compliant.

## Phase 0: Outline & Research ✅ COMPLETE
**Status**: Research already complete in `research.md`

**Key Findings**:
- Client sends Signature-Agent header with directory URL (CLARIFICATION-001)
- Server caches public keys with 1-hour TTL (CLARIFICATION-002)
- Nonce validation is optional, controlled by env var (CLARIFICATION-003)
- Directory format: Simple JSON with JWK public keys

**Current Gap**: Server still requires hardcoded ED25519_PUBLIC_KEY environment variable as fallback, preventing full dynamic key lookup capability.

**Output**: ✅ research.md exists and all clarifications resolved

## Phase 1: Design & Contracts ✅ COMPLETE
*Prerequisites: research.md complete*

**Status**: All Phase 1 artifacts already exist

**Existing Artifacts**:
- ✅ `data-model.md` - Defines SignatureInput, PublicKeyCache, NonceTracker entities
- ✅ `contracts/server-api.yaml` - OpenAPI spec for server endpoints
- ✅ `quickstart.md` - 8 manual test scenarios for web-bot-auth flows
- ✅ `.github/copilot-instructions.md` - Auto-generated from feature plans

**Update Required**: 
Minor update to reflect optional ED25519_PUBLIC_KEY in server configuration section of data-model.md

**Output**: ✅ All Phase 1 artifacts exist

## Phase 2: Task Planning Approach
*This section describes what the /tasks command will do - DO NOT execute during /plan*

**Task Update Strategy**:
- Update existing `tasks.md` with new tasks for dynamic key lookup
- Focus on server.ts modifications to make ED25519_PUBLIC_KEY optional
- Update integration tests to validate dynamic lookup behavior
- Keep changes minimal - this is a simplification, not an expansion

**New Tasks Required**:
1. **T030**: Make ED25519_PUBLIC_KEY environment variable optional in server.ts
2. **T031**: Remove hardcoded public key fallback in verifyRequestSignature()
3. **T032**: Update error messages to indicate Signature-Agent header required when no fallback
4. **T033**: Update integration tests to test dynamic key lookup without fallback
5. **T034**: Update README.md to document optional ED25519_PUBLIC_KEY behavior

**Ordering Strategy**:
- T030-T032: Sequential (same file, server.ts)
- T033-T034: Parallel [P] (different files)

**Estimated Output**: 5 new tasks appended to existing tasks.md

**IMPORTANT**: This phase is executed by the /tasks command, NOT by /plan

## Phase 3+: Future Implementation
*These phases are beyond the scope of the /plan command*

**Phase 3**: Task execution (/tasks command creates tasks.md)  
**Phase 4**: Ship and validate (manual implementation or coding agent)

---

## Progress Tracking

- [x] **Initial Constitution Check** (Step 4)
  - All checks passed, no complexity violations
  - Actually reducing complexity by removing hardcoded fallback
  
- [x] **Phase 0: Research Complete** (Step 5)
  - research.md exists with all clarifications resolved
  - No remaining NEEDS CLARIFICATION items
  
- [x] **Phase 1: Design & Contracts Complete** (Step 6)
  - data-model.md, contracts/, quickstart.md all exist
  - Agent instructions file up to date
  
- [x] **Post-Design Constitution Check** (Step 7)
  - Re-evaluated, no new violations introduced
  - Design maintains simplicity and modern stack principles
  
- [x] **Phase 2: Task Approach Planned** (Step 8)
  - Task generation strategy documented above
  - Tasks T030-T034 added to tasks.md
  - Ready for execution

- [x] **Implementation Complete** (T030-T032, T034)
  - Server now supports optional ED25519_PUBLIC_KEY
  - Multi-bot mode with dynamic Signature-Agent header lookup
  - Single-bot mode with backward compatibility
  - Documentation updated in README.md and .env.example
  - T033 (integration tests) deferred as optional

**Status**: ✅ Implementation complete - Server now supports dynamic public key lookup via Signature-Agent header

---

## Implementation Notes

### Current State Analysis

**Client (src/client.ts)** - ✅ Already Compliant:
- Sends `Signature-Agent` header when `SIGNATURE_AGENT_URL` env var set (line 122-128)
- Includes `signature-agent` in covered components list (line 122)
- No changes needed to client

**Server (src/server.ts)** - ⚠️ Needs Update:
- Has all infrastructure: `PublicKeyCache`, `fetchPublicKeyFromDirectory()` (lines 13-227)
- Already checks for `Signature-Agent` header and fetches from directory (lines 328-345)
- **Issue**: Still requires `ED25519_PUBLIC_KEY` at startup (lines 238-259)
- **Issue**: Falls back to hardcoded key when directory lookup fails (line 348)

### Required Changes

**server.ts modifications**:
1. Make `ED25519_PUBLIC_KEY` optional (remove startup error if missing)
2. Update `verifyRequestSignature()` to not fall back to hardcoded key
3. Return clear error when no key found and no Signature-Agent header
4. Update startup logs to indicate optional vs required configuration

**Testing updates**:
1. Add test case for dynamic lookup without fallback key
2. Add test case for missing Signature-Agent header with no fallback
3. Verify existing tests still pass with optional key

### Migration Path

**For existing deployments**:
- Backward compatible: Can still set `ED25519_PUBLIC_KEY` as before
- New capability: Can omit it and rely purely on Signature-Agent header
- Gradual migration: Move from single-bot (hardcoded) to multi-bot (dynamic) authentication

**Security Considerations**:
- Directory URLs must be HTTPS (enforce in fetchPublicKeyFromDirectory)
- Cache TTL prevents stale keys (already configurable)
- No change to signature verification cryptography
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
- [ ] Phase 0: Research complete (/plan command)
- [ ] Phase 1: Design complete (/plan command)
- [ ] Phase 2: Task planning complete (/plan command - describe approach only)
- [ ] Phase 3: Tasks generated (/tasks command)
- [ ] Phase 4: Implementation complete
- [ ] Phase 5: Validation passed

**Gate Status**:
- [ ] Initial Constitution Check: PASS
- [ ] Post-Design Constitution Check: PASS
- [ ] All NEEDS CLARIFICATION resolved
- [ ] Complexity deviations documented

---
*Based on Constitution v1.0.0 - See `.specify/memory/constitution.md`*
