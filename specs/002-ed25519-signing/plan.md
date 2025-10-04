
# Implementation Plan: Ed25519 Signing

**Branch**: `002-ed25519-signing` | **Date**: October 3, 2025 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/002-ed25519-signing/spec.md`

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

Migrate HTTP message signature implementation from HMAC-SHA256 symmetric signing to Ed25519 asymmetric signing. This enables better key management where the server holds only public keys for verification while clients use private keys for signing. The change maintains RFC9421 compliance with zero new dependencies, using only Bun's built-in crypto module.

## Technical Context
**Language/Version**: TypeScript 5.3+ / Bun 1.1+  
**Primary Dependencies**: None (Bun built-in crypto module only)  
**Storage**: Environment variables for keys (.env file)  
**Testing**: Manual smoke tests via CLI client (per constitution Ship Fast principle)  
**Target Platform**: Bun runtime on macOS/Linux  
**Project Type**: Single (monolithic TypeScript project)  
**Performance Goals**: No measurable latency impact vs HMAC-SHA256  
**Constraints**: Zero external dependencies, maintain RFC9421 compliance, Ed25519 faster than HMAC  
**Scale/Scope**: Single client-server pair, 3 endpoints, ~200 LOC signature library

## Constitution Check
*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### I. Radical Simplicity Check
- [x] Can this be solved without new dependencies? (Prefer standard library)
  - **YES**: Uses only Bun built-in crypto module for Ed25519
- [x] Can this be flat instead of nested? (Avoid deep abstractions)
  - **YES**: Updates existing signature.ts functions in place, no new files/layers
- [x] Is every file/class/function necessary? (Delete before adding)
  - **YES**: Modifies 3 existing functions, no additions needed
- [x] Can you explain the approach in one sentence?
  - **YES**: Replace HMAC-SHA256 signing/verification with Ed25519 using Bun crypto built-ins

### II. Modern Stack Check
- [x] Using latest stable language version? (e.g., Node 22+, Python 3.12+, Go 1.23+)
  - **YES**: Bun 1.1+ with TypeScript 5.3+, ESNext features
- [x] All dependencies at current versions? (No legacy compatibility)
  - **YES**: Zero dependencies, Bun runtime only
- [x] Leveraging modern language features to reduce code?
  - **YES**: Uses native crypto.subtle for Ed25519 (modern Web Crypto API)

### III. Ship Fast Check
- [x] Is this the simplest thing that works? (Not the perfect thing)
  - **YES**: Direct algorithm swap, no refactoring, no multi-key support
- [x] Can we ship a working prototype in <3 days?
  - **YES**: ~2-3 hours work - update 3 functions, test with CLI
- [x] Are we deferring optimization until needed?
  - **YES**: Single key pair, no rotation, no key storage abstraction
- [x] Is documentation minimal? (README only until needed)
  - **YES**: Update existing README with key generation steps only

**Complexity Violations**: None - all constitutional principles satisfied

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
```
src/
├── client.ts           # Updates: Load Ed25519 private key, sign with Ed25519
├── server.ts           # Updates: Load Ed25519 public key, verify with Ed25519  
└── lib/
    ├── signature.ts    # Updates: Replace HMAC with Ed25519 in sign/verify functions
    ├── signature.test.ts
    └── signature.integration.test.ts

specs/002-ed25519-signing/
├── spec.md             # Feature specification (created)
├── plan.md             # This file (in progress)
├── research.md         # Phase 0 output (pending)
├── data-model.md       # Phase 1 output (pending)
├── quickstart.md       # Phase 1 output (pending)
├── contracts/          # Phase 1 output (pending)
└── tasks.md            # Phase 2 output via /tasks command (pending)
```

**Structure Decision**: Single project structure maintained. All code changes in existing `src/` directory with no new files. Only `lib/signature.ts`, `client.ts`, and `server.ts` require updates to replace HMAC-SHA256 with Ed25519.

## Phase 0: Outline & Research
1. **Extract unknowns from Technical Context** above:
   - For each NEEDS CLARIFICATION → research task
   - For each dependency → best practices task
   - For each integration → patterns task

2. **Generate and dispatch research agents**:
   ```
   For each unknown in Technical Context:
     Task: "Research {unknown} for {feature context}"
   For each technology choice:
     Task: "Find best practices for {tech} in {domain}"
   ```

3. **Consolidate findings** in `research.md` using format:
   - Decision: [what was chosen]
   - Rationale: [why chosen]
   - Alternatives considered: [what else evaluated]

**Output**: research.md with all NEEDS CLARIFICATION resolved

## Phase 1: Design & Contracts
*Prerequisites: research.md complete*

1. **Extract entities from feature spec** → `data-model.md`:
   - Entity name, fields, relationships
   - Validation rules from requirements
   - State transitions if applicable

2. **Generate API contracts** from functional requirements:
   - For each user action → endpoint
   - Use standard REST/GraphQL patterns
   - Output OpenAPI/GraphQL schema to `/contracts/`

3. **Generate quickstart scenarios** from user stories:
   - Each story → manual test scenario
   - Quickstart = story validation steps (manual execution acceptable)

4. **Update agent file incrementally** (O(1) operation):
   - Run `.specify/scripts/bash/update-agent-context.sh copilot`
     **IMPORTANT**: Execute it exactly as specified above. Do not add or remove any arguments.
   - If exists: Add only NEW tech from current plan
   - Preserve manual additions between markers
   - Update recent changes (keep last 3)
   - Keep under 150 lines for token efficiency
   - Output to repository root

**Output**: data-model.md, /contracts/*, quickstart.md (manual test scenarios), agent-specific file

## Phase 2: Task Planning Approach
*This section describes what the /tasks command will do - DO NOT execute during /plan*

**Task Generation Strategy**:
1. **Load task template**: Read `.specify/templates/tasks-template.md` as base structure
2. **Generate implementation tasks from Phase 1 artifacts**:
   - From `data-model.md`: Key loading and validation tasks (Ed25519KeyPair, Ed25519PublicKey entities)
   - From `contracts/server-api.yaml`: Endpoint behavior verification tasks
   - From `research.md`: Implementation decisions for crypto module usage
3. **Core implementation tasks**:
   - Update `signature.ts`: Replace `signRequest()` and `verifySignature()` with Ed25519
   - Update `client.ts`: Load ED25519_PRIVATE_KEY, create key object, validate at startup
   - Update `server.ts`: Load ED25519_PUBLIC_KEY, create key object, validate at startup
   - Update documentation: README key generation, .env.example variable names
4. **Each task maps to**:
   - Single file or logical unit (e.g., "Update signRequest() in signature.ts")
   - Clear acceptance criteria from feature spec
   - Quickstart scenario for validation

**Ordering Strategy**:
1. **Speed-first order**: Core functionality before documentation
   - Phase A: Update signature.ts (core signing/verification logic)
   - Phase B: Update client.ts and server.ts (key loading and validation)
   - Phase C: Update documentation (README, .env.example)
2. **Dependency order**:
   - signature.ts changes first (client and server depend on it)
   - client.ts and server.ts in parallel [P] (independent files)
   - Documentation after code working (verify examples work)
3. **Parallelization markers**:
   - Tasks marked [P] can be executed simultaneously (independent files)
   - Signature.ts must complete before client/server updates
   - Documentation can start after code compiles

**Task Structure**:
Each task will include:
- **Task number**: Sequential ordering (e.g., Task 1, Task 2)
- **Title**: Brief description (e.g., "Update signRequest() for Ed25519")
- **File**: Target file path (e.g., `src/lib/signature.ts`)
- **Acceptance Criteria**: From feature spec user stories
- **Validation**: Reference to quickstart scenario
- **Parallel marker**: [P] if independent, otherwise sequential

**Estimated Output**: 8-10 numbered, ordered tasks in tasks.md

**Example Task Format** (from template):
```markdown
### Task 1: Update signRequest() for Ed25519 signing

**File**: `src/lib/signature.ts`

**Description**: Replace HMAC-SHA256 signing with Ed25519 signature generation using Node.js crypto module.

**Changes**:
- Replace `createHmac('sha256', secret)` with `crypto.sign(null, signatureBase, privateKey)`
- Accept `KeyObject` parameter instead of `Buffer` secret
- Return base64-encoded signature (64 bytes Ed25519 signature = 88 chars)

**Acceptance Criteria**:
- Function signature: `signRequest(signatureBase: string, privateKey: KeyObject): string`
- Uses Ed25519 algorithm (no HMAC)
- Returns valid base64 string

**Validation**: Run Quickstart Scenario 3 (Client signs GET request)
```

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
- [x] Complexity deviations documented (none)

**Artifacts Generated**:
- [x] `/specs/002-ed25519-signing/spec.md` - Feature specification with clarifications
- [x] `/specs/002-ed25519-signing/plan.md` - This implementation plan
- [x] `/specs/002-ed25519-signing/research.md` - Ed25519 implementation research
- [x] `/specs/002-ed25519-signing/data-model.md` - Data model updates
- [x] `/specs/002-ed25519-signing/contracts/server-api.yaml` - API contract with Ed25519
- [x] `/specs/002-ed25519-signing/quickstart.md` - Manual test scenarios
- [x] `/.github/copilot-instructions.md` - Updated agent context file
- [x] `/specs/002-ed25519-signing/tasks.md` - Implementation task breakdown

---
*Based on Constitution v1.0.0 - See `.specify/memory/constitution.md`*
