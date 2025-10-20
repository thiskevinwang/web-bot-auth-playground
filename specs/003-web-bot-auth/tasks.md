# Tasks: Web-Bot-Auth Implementation

**Input**: Design documents from `/Users/kevin/repos/web-bot-auth-playground/specs/003-web-bot-auth/`
**Prerequisites**: plan.md ✅, research.md ✅, data-model.md ✅, quickstart.md ✅

## Execution Flow (main)
```
1. Load plan.md from feature directory ✓
   → Tech stack: TypeScript 5.3+ / Bun 1.1+
   → Structure: Single project, extend existing src/
2. Load design documents ✓
   → data-model.md: SignatureInput, PublicKeyCache, NonceTracker entities
   → research.md: JWK thumbprint, nonce, caching decisions
   → quickstart.md: 8 manual test scenarios
3. Generate tasks by category ✓
   → Setup: Directory structure
   → Core: Extend signature.ts, client.ts, server.ts, generate-keys.ts
   → Integration: Tests for signature flows
   → Polish: Docs, manual testing
4. Apply task rules ✓
   → Same file (signature.ts) = sequential within file
   → Different files = mark [P] for parallel
   → Speed-first: Core before tests before docs
5. Number tasks sequentially: T001-T027 ✓
6. Dependencies mapped ✓
7. Parallel examples provided ✓
8. Validation: All entities covered ✓
9. SUCCESS - Ready for execution ✓
```

## Format: `[ID] [P?] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- Include exact file paths in descriptions

## Path Conventions
- **Single project**: `src/` at repository root, `tests/` optional
- This feature extends existing TypeScript/Bun project structure

---

## Phase 3.1: Setup
- [x] T001 Create integration test directory: `tests/integration/`
- [x] T002 Update package.json scripts to include test command for integration tests

## Phase 3.2: Core Implementation - Signature Library

**File: `src/lib/signature.ts`** (extend existing)

- [x] T003 Add `computeJWKThumbprint(publicKey: KeyObject): string` function
  - Implement per RFC 7638 Appendix A.3 for Ed25519
  - Extract public key bytes, build JWK object, canonical JSON, SHA-256 hash
  - Return base64url-encoded thumbprint

- [x] T004 Add `generateNonce(byteLength?: number): string` function
  - Use crypto.randomBytes(64) by default
  - Return base64url-encoded nonce
  - Ensure cryptographically secure randomness

- [x] T005 Update `SignatureInput` interface to add new fields
  - Add `expires: number` (required)
  - Add `tag: string` (required)
  - Add `nonce?: string` (optional)
  - Keep existing fields: keyid, algorithm, created, coveredComponents

- [x] T006 Update `parseSignatureInput()` function to parse new parameters
  - Extract `expires`, `tag`, and `nonce` from Signature-Input header
  - Handle optional nonce field
  - Maintain backward compatibility

- [x] T007 Update `formatSignatureHeaders()` function to include new parameters
  - Add `expires` to @signature-params
  - Add `tag="web-bot-auth"` to @signature-params
  - Add `nonce` to @signature-params (if provided)
  - Format per RFC 9421 structured fields syntax

## Phase 3.3: Core Implementation - Client

**File: `src/client.ts`** (extend existing)

- [x] T008 Compute and cache JWK thumbprint at startup
  - Load private key from environment
  - Derive public key from private key
  - Call computeJWKThumbprint() and store in variable
  - Use cached thumbprint for all requests

- [x] T009 Generate nonce per request in `sendSignedRequest()`
  - Call generateNonce() for each request
  - Include in SignatureInput parameters

- [x] T010 Add expires timestamp calculation
  - Set expires = created + 86400 (24 hours default)
  - Make lifetime configurable via env var: SIGNATURE_EXPIRES_AFTER_SECONDS

- [x] T011 Add tag parameter to signature
  - Set tag = "web-bot-auth"
  - Include in formatSignatureHeaders() call

- [x] T012 Add Signature-Agent header (optional, configurable)
  - Read SIGNATURE_AGENT_URL from environment
  - If set, include "Signature-Agent" header in request
  - Add "signature-agent" to covered components list
  - If not set, omit header (directory not required)

## Phase 3.4: Core Implementation - Server

**File: `src/server.ts`** (extend existing)

- [x] T013 Implement `PublicKeyCache` class
  - Private cache: Map<string, PublicKeyCacheEntry>
  - Methods: get(), set(), has(), clear(), prune()
  - TTL configurable via PUBLIC_KEY_CACHE_TTL_SECONDS
  - Periodic pruning every 5 minutes

- [x] T014 Implement `NonceTracker` class
  - Private nonces: Map<string, NonceEntry>
  - Methods: check(), record(), prune(), isEnabled()
  - Enabled via ENABLE_NONCE_VALIDATION env var (default: false)
  - Periodic pruning every 1 minute
  - Nonce expires when signature expires

- [x] T015 Add timestamp validation function `validateTimestamps(created: number, expires: number): boolean`
  - Check created not in future (with ±5 min tolerance)
  - Check expires not in past (with ±5 min tolerance)
  - Check expires > created
  - Return true if valid, false otherwise

- [x] T016 Add tag validation function `validateTag(tag: string): boolean`
  - Check tag === "web-bot-auth"
  - Return true if valid, false otherwise
  - Respond with 400 Bad Request if invalid

- [x] T017 Add directory fetching function `fetchPublicKeyFromDirectory(directoryUrl: string, keyid: string): Promise<KeyObject | null>`
  - HTTP GET to directoryUrl
  - Parse JSON DirectoryDocument
  - Find matching kid in keys array
  - Convert JWK to KeyObject
  - Handle fetch errors gracefully (return null)

- [x] T018 Integrate all validations into signature verification flow in `verifyRequestSignature()`
  - Parse Signature-Input and extract tag, created, expires, nonce
  - Validate tag (T016)
  - Validate timestamps (T015)
  - Check nonce uniqueness (T014) if enabled
  - Lookup public key in cache (T013)
  - If cache miss and Signature-Agent header present: fetch from directory (T017)
  - Verify signature with public key
  - Return appropriate status codes: 200, 400, 403, 429, 503

## Phase 3.5: Core Implementation - Key Generation Script

**File: `scripts/generate-keys.ts`** (extend existing)

- [x] T019 Add JWK thumbprint output to key generation script
  - After generating Ed25519 key pair
  - Compute JWK thumbprint using computeJWKThumbprint()
  - Print thumbprint with label: "JWK Thumbprint (keyid): ..."
  - Users can copy this for configuration

## Phase 3.6: Integration Testing (Optional - Principle IV)

**File: `tests/integration/web-bot-auth.test.ts`** (new file)

- [x] T020 [P] Create integration test file structure
  - Import Bun test framework
  - Set up test HTTP server with signature verification
  - Create helper functions for signing requests
  - Teardown server after tests

- [x] T021 Add end-to-end signature flow test
  - Client signs request with web-bot-auth parameters
  - Server verifies signature successfully
  - Assert 200 OK response
  - Verify tag, timestamps, nonce in request

- [x] T022 Add invalid signature test
  - Client signs with wrong private key
  - Server rejects with 403 Forbidden
  - Assert error message indicates signature failure

- [x] T023 Add tag validation test
  - Client signs with wrong tag (not "web-bot-auth")
  - Server rejects with 400 Bad Request
  - Assert error message indicates tag mismatch

- [x] T024 Add timestamp validation test
  - Client sends expired signature (expires in past)
  - Server rejects with 403 Forbidden
  - Assert error message indicates expiration

- [x] T025 Add nonce replay test (when validation enabled)
  - Enable nonce validation on test server
  - Client sends request with nonce
  - Assert 200 OK for first request
  - Replay same request (same nonce)
  - Server rejects with 429 Too Many Requests
  - Assert error indicates replay detection

- [x] T026 Verify integration test suite runs in <5 seconds
  - Run `bun test tests/integration/web-bot-auth.test.ts`
  - Measure total execution time
  - Optimize if exceeds 5 seconds (per Principle IV)

## Phase 3.7: Documentation & Polish (Optional)

- [x] T027 [P] Update README.md with web-bot-auth usage
  - Add section on web-bot-auth parameters
  - Document new environment variables
  - Include example requests with tag, nonce, expires
  - Reference quickstart.md for testing

- [x] T028 [P] Update .env.example with new configuration
  - Add ENABLE_WEB_BOT_AUTH_MODE=true
  - Add ENABLE_NONCE_VALIDATION=false
  - Add PUBLIC_KEY_CACHE_TTL_SECONDS=3600
  - Add SIGNATURE_AGENT_URL (optional)
  - Add SIGNATURE_EXPIRES_AFTER_SECONDS=86400
  - Document server authentication modes (single-bot vs multi-bot)

- [x] T029 Manual smoke testing via quickstart.md
  - Follow all 8 test scenarios in quickstart.md
  - Verify each scenario passes
  - Document any deviations or issues
  - Update quickstart if needed

---

## Dependencies

### Critical Path (Must Complete)
```
T001, T002 (setup)
  ↓
T003, T004 (signature.ts utilities) [can run in parallel]
  ↓
T005 (SignatureInput interface update)
  ↓
T006, T007 (signature.ts parsing/formatting) [sequential, same file]
  ↓
┌─────────────────┬──────────────────┐
│                 │                  │
T008-T012        T013-T018          T019
(client.ts)      (server.ts)        (generate-keys.ts)
[sequential]     [sequential]       [independent]
└─────────────────┴──────────────────┘
  ↓
SHIP WORKING CODE ✅
```

### Optional Path (After Shipping)
```
T020 (test setup)
  ↓
T021-T025 (integration tests) [can run in parallel after setup]
  ↓
T026 (performance verification)
  ↓
T027, T028, T029 (docs & polish) [can run in parallel]
```

### Detailed Dependencies

**Setup Dependencies**:
- T001, T002: No dependencies, can run first

**Signature Library Dependencies**:
- T003, T004: Independent utility functions [P]
- T005: Depends on T003, T004 (interface uses new types)
- T006: Depends on T005 (parses into updated interface)
- T007: Depends on T005 (formats from updated interface)

**Implementation Dependencies**:
- T008-T012 (client.ts): Depend on T003-T007 complete
  - T008 depends on T003 (uses computeJWKThumbprint)
  - T009 depends on T004 (uses generateNonce)
  - T010, T011, T012 depend on T007 (uses formatSignatureHeaders)
  
- T013-T018 (server.ts): Depend on T003-T007 complete
  - T013, T014, T015, T016, T017: Can develop in parallel (different functions)
  - T018 depends on T013-T017 (integrates all validations)
  
- T019 (generate-keys.ts): Depends on T003 (uses computeJWKThumbprint)

**Integration Testing Dependencies**:
- T020: Depends on T008-T018 (needs working implementation)
- T021-T025: Depend on T020 (needs test infrastructure)
- T026: Depends on T021-T025 (runs all tests)

**Documentation Dependencies**:
- T027, T028, T029: Independent of each other [P]
- All depend on T008-T018 (document working features)

---

## Parallel Execution Examples

### Example 1: Signature Library Utilities (Early Stage)
```bash
# After T001-T002 setup, these can run in parallel:
Task T003: "Add computeJWKThumbprint function in src/lib/signature.ts"
Task T004: "Add generateNonce function in src/lib/signature.ts"

# Note: Same file but different functions with no overlap
```

### Example 2: Server Validation Functions (Mid Stage)
```bash
# After T003-T007 complete, these can run in parallel:
Task T013: "Implement PublicKeyCache class in src/server.ts"
Task T014: "Implement NonceTracker class in src/server.ts"
Task T015: "Add validateTimestamps function in src/server.ts"
Task T016: "Add validateTag function in src/server.ts"
Task T017: "Add fetchPublicKeyFromDirectory function in src/server.ts"

# Note: Different classes/functions, can develop independently
```

### Example 3: Integration Tests (Post-Ship)
```bash
# After T020 test setup, these can run in parallel:
Task T021: "Add end-to-end signature flow test"
Task T022: "Add invalid signature test"
Task T023: "Add tag validation test"
Task T024: "Add timestamp validation test"
Task T025: "Add nonce replay test"

# Note: Independent test cases
```

### Example 4: Documentation & Polish (Final Stage)
```bash
# After implementation complete, these can run in parallel:
Task T027: "Update README.md with web-bot-auth usage"
Task T028: "Update .env.example with new configuration"

# Note: Different files, independent updates
```

---

## Notes

### Speed-First Execution Strategy

**Phase 1 (Critical - Day 1)**:
- T001-T007: Core signature library enhancements
- T008-T012: Client implementation
- T013-T018: Server implementation
- T019: Key generation enhancement
- **Result**: Working web-bot-auth implementation ✅

**Phase 2 (Optional - Day 2)**:
- T020-T026: Integration tests (Principle IV)
- **Result**: Regression protection ✅

**Phase 3 (Optional - Day 3)**:
- T027-T029: Documentation and polish
- **Result**: Production-ready ✅

### Constitutional Alignment

- **Principle I (Radical Simplicity)**: ✅
  - Zero new dependencies
  - Extends existing files (no new abstractions)
  - In-memory state only (no database)

- **Principle II (Modern Stack)**: ✅
  - TypeScript 5.3+ / Bun 1.1+
  - Built-in crypto module
  - Modern Map for caching

- **Principle III (Ship Fast)**: ✅
  - Core implementation: T001-T019 (~15 tasks)
  - Tests optional: T020-T026 (defer until needed)
  - Docs optional: T027-T029 (ship first, document later)

- **Principle IV (Integration Testing)**: ✅
  - Single test file: T020-T026
  - <5 second runtime constraint: T026
  - Real HTTP client/server (not mocks)

### File Modification Summary

**Modified Files** (8):
1. `src/lib/signature.ts` - T003-T007 (5 tasks)
2. `src/client.ts` - T008-T012 (5 tasks)
3. `src/server.ts` - T013-T018 (6 tasks)
4. `scripts/generate-keys.ts` - T019 (1 task)
5. `tests/integration/web-bot-auth.test.ts` - T020-T026 (7 tasks, NEW FILE)
6. `README.md` - T027 (1 task)
7. `.env.example` - T028 (1 task)
8. Manual testing - T029 (1 task)

**New Files** (2):
- `tests/integration/` directory
- `tests/integration/web-bot-auth.test.ts`

### Commit Strategy

**Recommended commits**:
1. After T007: "feat: add web-bot-auth signature library support"
2. After T012: "feat: add web-bot-auth client implementation"
3. After T018: "feat: add web-bot-auth server validation"
4. After T019: "feat: enhance key generation with JWK thumbprint"
5. After T026: "test: add web-bot-auth integration tests"
6. After T029: "docs: update README and examples for web-bot-auth"

### Testing Checklist

**Before marking complete**:
- [ ] All T001-T019 tasks completed (core implementation)
- [ ] Manual smoke test via quickstart.md passes all 8 scenarios
- [ ] Server starts without errors with new configuration
- [ ] Client sends valid web-bot-auth signed requests
- [ ] Server validates tag, timestamps, and signatures correctly
- [ ] Integration tests pass (if T020-T026 executed)
- [ ] Test suite runs in <5 seconds (if tests added)
- [ ] README updated with usage examples (if T027 executed)

---

## Validation Checklist
*GATE: Verify before marking phase complete*

- [x] All entities from data-model.md have implementation tasks
  - SignatureInput: T005-T007 ✅
  - PublicKeyCache: T013 ✅
  - NonceTracker: T014 ✅
  - Validation functions: T015-T017 ✅

- [x] All manual test scenarios from quickstart.md have paths to validation
  - Scenario 1-8: Covered by T008-T018 (implementation) + T029 (manual testing)

- [x] Parallel tasks ([P]) are truly independent
  - T003-T004: Different functions ✅
  - T013-T017: Different functions ✅
  - T021-T025: Different test cases ✅
  - T027-T028: Different files ✅

- [x] Each task specifies exact file path
  - All tasks include file paths in description ✅

- [x] No task modifies same file as another [P] task
  - Same-file tasks are sequential ✅

- [x] Tasks enable fast shipping (Principle III)
  - Critical path: T001-T019 (core features)
  - Optional: T020-T029 (tests & docs)
  - Ship after T019 ✅

---

## Summary

**Total Tasks**: 29
- **Critical (Must Ship)**: T001-T019 (19 tasks) ## Phase 3.8: Dynamic Public Key Lookup Enhancement

**File: `src/server.ts`** (extend existing)

- [x] T030 Make ED25519_PUBLIC_KEY environment variable optional
  - Remove process.exit(1) when ED25519_PUBLIC_KEY not set
  - Change from required to optional initialization
  - Update startup logging to indicate "fallback key" vs "dynamic lookup only" mode
  - Keep backward compatibility for deployments with hardcoded key

- [x] T031 Remove hardcoded public key fallback in verifyRequestSignature()
  - In verifyRequestSignature(), after directory lookup fails or no Signature-Agent header
  - Remove the line: `verificationKey = publicKey;` (line ~348)
  - Return clear error when no key found: "Public key not found - Signature-Agent header required or configure ED25519_PUBLIC_KEY"
  - Ensure cache lookup still happens first

- [x] T032 Update error messages for key lookup failures
  - When Signature-Agent header missing and no fallback key configured
  - Status 400: "Signature-Agent header required when ED25519_PUBLIC_KEY not configured"
  - When directory fetch fails and no fallback key configured
  - Status 503: "Failed to fetch public key from directory and no fallback configured"

**File: `tests/integration/web-bot-auth.test.ts`** (extend existing)

- [ ] T033 [P] Add integration test for dynamic key lookup without fallback
  - Set up test server WITHOUT ED25519_PUBLIC_KEY env var
  - Client sends request with Signature-Agent header pointing to test directory
  - Mock directory endpoint returns bot's public key
  - Verify signature validates successfully via dynamic lookup
  - Verify key is cached for subsequent requests

**File: `README.md`** (update documentation)

- [x] T034 [P] Update README.md with optional ED25519_PUBLIC_KEY behavior
  - Document that ED25519_PUBLIC_KEY is now optional
  - Explain two modes: "single-bot mode" (hardcoded key) vs "multi-bot mode" (dynamic lookup)
  - Update environment variables section
  - Add example: Server with only Signature-Agent header support
  - Note backward compatibility

---

## Updated Dependencies

### Critical Path Extension
```
T001-T029 (existing tasks)
  ↓
T030 (make key optional) 
  ↓
T031 (remove fallback)
  ↓
T032 (update errors)
  ↓
T033, T034 (tests & docs) [can run in parallel]
```

### Detailed Dependencies

**Server Enhancement**:
- T030: No dependencies (independent startup change)
- T031: Depends on T030 (needs optional key handling first)
- T032: Depends on T031 (updates error messages from new logic)

**Testing & Documentation**:
- T033: Depends on T030-T032 (tests the new behavior)
- T034: Depends on T030-T032 (documents the new behavior)
- T033 and T034 can run in parallel [P]

---

## Updated Summary

**Total Tasks**: 34 (29 original + 5 new)
- **Critical (Must Ship)**: T001-T032 (32 tasks) ⚡
- **Optional (Documentation)**: T033-T034 (2 tasks)

**New Tasks Focus**: Make server public key lookup fully dynamic by removing requirement for hardcoded ED25519_PUBLIC_KEY, enabling multi-bot authentication via Signature-Agent header

**Client Status**: ✅ No changes needed - already sends Signature-Agent header (T012 complete)

**Estimated Completion for New Tasks**: 
- Core server changes (T030-T032): 1-2 hours
- Integration tests & docs (T033-T034): 1 hour
- Total: 2-3 hours

**Ready for execution** ✅

⚡
- **Optional (Integration Tests)**: T020-T026 (7 tasks)
- **Optional (Documentation)**: T027-T029 (3 tasks)

**Estimated Completion**: 
- Core implementation (T001-T019): 1-2 days
- With integration tests (T001-T026): 2-3 days
- Fully polished (T001-T029): 3 days

**Ready for execution** ✅ All tasks are specific, ordered, and immediately executable.
