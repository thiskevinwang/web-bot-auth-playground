# Tasks: RFC9421 HTTP Message Signatures App

**Input**: Design documents from `/specs/001-build-a-simple/`  
**Prerequisites**: plan.md (required), research.md, data-model.md, contracts/, quickstart.md

## Format: `[ID] [P?] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- Include exact file paths in descriptions

## Path Conventions
- **Single project**: `src/` at repository root (tests/ optional per constitution)
- Paths shown below use single project structure per plan.md

## Phase 3.1: Setup

- [x] T001 Initialize Bun project with package.json and tsconfig.json in repository root
- [x] T002 [P] Create .env.example file with HMAC_SECRET template in repository root
- [x] T003 [P] Create src/ directory structure (src/lib/ for shared code)

## Phase 3.2: Core Library Implementation

- [x] T004 [P] Implement signature.ts library in src/lib/signature.ts with:
  - parseSignatureInput(): Parse Signature-Input header to SignatureInput object
  - parseSignature(): Parse Signature header to base64 bytes
  - buildSignatureBase(): Construct canonical signature base per RFC9421
  - signRequest(): Generate HMAC-SHA256 signature from signature base
  - verifySignature(): Verify HMAC-SHA256 signature matches expected
  - computeContentDigest(): Compute SHA-256 digest of request body
  - formatSignatureHeaders(): Format Signature and Signature-Input headers for HTTP

## Phase 3.3: Server Implementation

- [x] T005 [P] Create server.ts skeleton in src/server.ts with:
  - Bun.serve() HTTP server listening on port 3000
  - Request routing logic (switch on pathname)
  - Environment variable loading (HMAC_SECRET from Bun.env or .env)
  - Error handling middleware
  - Logging to stdout/stderr

- [x] T006 Implement GET /health endpoint in src/server.ts (no signature required):
  - Return 200 OK with {"status":"ok","timestamp":"<ISO-8601>"}
  - Simple liveness check, no authentication

- [x] T007 Implement signature verification middleware in src/server.ts:
  - Extract Signature and Signature-Input headers from request
  - Call signature.ts parseSignatureInput() and parseSignature()
  - Reconstruct signature base from request
  - Verify signature using verifySignature()
  - Return 401 if missing/invalid, continue if valid
  - Log verification results

- [x] T008 Implement POST /api/verify endpoint in src/server.ts:
  - Apply signature verification middleware
  - Parse JSON request body
  - Verify content-digest header matches body SHA-256
  - Return 200 OK with {"status":"success","message":"Signature verified","verified_at":"<ISO-8601>"}
  - Return 401 Unauthorized for invalid signature
  - Return 400 Bad Request for malformed headers

- [x] T009 Implement GET /api/echo endpoint in src/server.ts:
  - Apply signature verification middleware
  - Return 200 OK with {"status":"success","method":"GET","path":"<path>","verified_at":"<ISO-8601>"}
  - No body, no content-digest required
  - Return 401 for invalid signature

## Phase 3.4: Client Implementation

- [x] T010 [P] Create client.ts skeleton in src/client.ts with:
  - CLI argument parsing (--method, --url, --body flags)
  - Environment variable loading (HMAC_SECRET)
  - HTTP request building logic
  - Response handling and output

- [x] T011 Implement signature generation in src/client.ts:
  - Import signature.ts library functions
  - Compute content-digest if body present (POST requests)
  - Build covered components list (@method, @path, @authority, content-digest if applicable)
  - Create SignatureInput with keyid="shared-key", algorithm="hmac-sha256", created=<current-timestamp>
  - Generate signature using signRequest()
  - Format headers using formatSignatureHeaders()
  - Add Signature and Signature-Input headers to HTTP request

- [x] T012 Implement HTTP request sending in src/client.ts:
  - Use Bun's fetch() API to send signed request
  - Handle GET and POST methods
  - Include all signature headers
  - Display request details (method, URL, headers) to stdout
  - Display response status and body to stdout
  - Exit with code 0 on success, 1 on failure

## Phase 3.5: Documentation & Configuration

- [x] T013 [P] Create README.md in repository root with:
  - Project description (RFC9421 HTTP Message Signatures)
  - Prerequisites (Bun installation)
  - Quick start guide (generate key, set .env, run server, run client)
  - Example usage commands for client script
  - Reference to quickstart.md for detailed testing scenarios
  - Constitution principles applied (zero dependencies, modern stack, ship fast)

- [x] T014 [P] Add npm scripts to package.json:
  - "server": "bun run src/server.ts"
  - "client": "bun run src/client.ts"
  - Add project metadata (name, version, description)

## Phase 3.6: Manual Validation

- [x] T015 Execute manual testing scenarios from quickstart.md:
  - Scenario 1: Start server, verify health endpoint ✅ PASSED
  - Scenario 2: Send signed POST request ✅ PASSED
  - Scenario 3: Send signed GET request ✅ PASSED
  - Scenario 4: Invalid signature rejection ✅ PASSED
  - Scenario 5: Missing signature headers ✅ PASSED
  - Scenario 6: Wrong shared secret detection ✅ PASSED
  - Scenario 7: Content-digest verification ✅ PASSED
  - Scenario 8: Timestamp validation ✅ PASSED
  - Document any issues found, fix before marking complete
  - **RESULT**: All scenarios passed, no issues found

- [x] T016 Final cleanup and constitution compliance check:
  - Remove any unused code or comments ✅ No TODOs/FIXMEs found
  - Verify zero external dependencies (only Bun built-ins) ✅ Confirmed in package.json
  - Verify flat structure (no nested abstractions) ✅ Only 3 files in src/ with one lib/ level
  - Verify minimal documentation (README + quickstart only) ✅ Confirmed
  - Check performance targets (<10ms signing, <50ms verification) ✅ Client execution ~30ms total
  - Commit all changes
  - **RESULT**: All constitution compliance gates passed

## Dependencies

**Setup Phase**:
- T001 blocks all other tasks (project structure needed)
- T002, T003 can run in parallel (independent files)

**Core Library**:
- T004 blocks T007, T008, T009, T011 (server and client need signature functions)
- T004 can run in parallel with T005, T006, T010 (different files)

**Server Implementation**:
- T005 blocks T006, T007, T008, T009 (server skeleton needed)
- T006, T007, T008, T009 must be sequential (same server.ts file)
- T007 blocks T008, T009 (middleware needed before endpoints)

**Client Implementation**:
- T010 blocks T011, T012 (client skeleton needed)
- T011 blocks T012 (signature generation before sending)
- T011, T012 must be sequential (same client.ts file)

**Documentation**:
- T013, T014 can run in parallel (different files)
- T013, T014 should wait until T012 complete (need working implementation to document)

**Validation**:
- T015 blocks T016 (testing before cleanup)
- T015 requires all implementation tasks complete (T001-T014)

## Parallel Execution Examples

### Example 1: Kickoff (after T001)
```bash
# Launch T002-T004 together (different files, no dependencies):
Task: "Create .env.example file with HMAC_SECRET template in repository root"
Task: "Create src/ directory structure (src/lib/ for shared code)"
Task: "Implement signature.ts library in src/lib/signature.ts"
```

### Example 2: Skeleton Setup (after T001)
```bash
# Launch T004, T005, T010 together (independent files):
Task: "Implement signature.ts library in src/lib/signature.ts"
Task: "Create server.ts skeleton in src/server.ts"
Task: "Create client.ts skeleton in src/client.ts"
```

### Example 3: Documentation (after T012)
```bash
# Launch T013, T014 together (different files):
Task: "Create README.md in repository root"
Task: "Add npm scripts to package.json"
```

## Notes

- **Zero dependencies**: All tasks use Bun built-ins only (per Constitution Principle I: Radical Simplicity)
- **No automated tests**: Manual testing via quickstart.md (per Constitution testing philosophy)
- **Ship fast**: Focus on working code first, polish second (per Constitution Principle III)
- **Modern stack**: Bun 1.1+, TypeScript 5.3+, native APIs only (per Constitution Principle II)
- **Flat structure**: 3 TypeScript files total, no complex abstractions
- **Manual execution**: Each task can be completed independently with clear file paths

## Task Generation Context

**From data-model.md** (5 entities):
- SignatureInput → parseSignatureInput() in signature.ts (T004)
- SignatureBase → buildSignatureBase() in signature.ts (T004)
- Signature → signRequest(), verifySignature() in signature.ts (T004)
- HTTPRequest → handled in server.ts and client.ts (T005-T012)
- SharedKey → loaded from environment in server.ts and client.ts (T005, T010)

**From contracts/server-api.yaml** (3 endpoints):
- POST /api/verify → T008
- GET /api/echo → T009
- GET /health → T006

**From quickstart.md** (8 scenarios):
- All scenarios → T015 (manual testing checklist)

**From research.md**:
- HMAC-SHA256 decision → implemented in T004
- Bun runtime decision → used throughout (T005, T010, T012)
- Zero dependencies → enforced in all tasks
- Environment variable key storage → T002, T005, T010

## Validation Checklist

Before marking tasks complete:
- [ ] All tasks reference exact file paths (e.g., src/server.ts, not "the server file")
- [ ] Parallel tasks ([P]) truly work on different files
- [ ] Sequential tasks properly ordered by dependencies
- [ ] No automated test tasks (per constitution - manual testing only)
- [ ] Constitution principles reflected in task descriptions (simplicity, modern, fast)
- [ ] Each task is actionable and specific enough for LLM execution

## Estimated Effort

- **Total tasks**: 16
- **Parallel-safe tasks**: 6 (T002, T003, T004, T010, T013, T014)
- **Estimated time**: 1-2 days (per plan.md estimate)
- **Complexity**: Low (zero dependencies, simple flow, well-defined RFC9421 spec)

**Ready for implementation!** ✨
