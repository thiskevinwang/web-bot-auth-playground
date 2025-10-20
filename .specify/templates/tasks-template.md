# Tasks: [FEATURE NAME]

**Input**: Design documents from `/specs/[###-feature-name]/`
**Prerequisites**: plan.md (required), research.md, data-model.md, contracts/

## Execution Flow (main)
```
1. Load plan.md from feature directory
   → If not found: ERROR "No implementation plan found"
   → Extract: tech stack, libraries, structure
2. Load optional design documents:
   → data-model.md: Extract entities → model tasks
   → contracts/: Each file → implementation task
   → research.md: Extract decisions → setup tasks
3. Generate tasks by category:
   → Setup: project init, dependencies
   → Core: models, services, endpoints
   → Integration: DB, middleware
   → Polish: docs, cleanup (optional)
4. Apply task rules:
   → Different files = mark [P] for parallel
   → Same file = sequential (no [P])
   → Speed-first order: working code before polish
5. Number tasks sequentially (T001, T002...)
6. Generate dependency graph
7. Create parallel execution examples
8. Validate task completeness:
   → All entities have models?
   → All endpoints implemented?
9. Return: SUCCESS (tasks ready for execution)
```

## Format: `[ID] [P?] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- Include exact file paths in descriptions

## Path Conventions
- **Single project**: `src/` at repository root (tests/ optional)
- **Web app**: `backend/src/`, `frontend/src/` (tests/ optional)
- **Mobile**: `api/src/`, `ios/src/` or `android/src/` (tests/ optional)
- Paths shown below assume single project - adjust based on plan.md structure

## Phase 3.1: Setup
- [ ] T001 Create project structure per implementation plan
- [ ] T002 Initialize [language] project with [framework] dependencies (latest stable versions per Constitution)
- [ ] T003 [P] Configure basic tooling (linting optional, formatting optional)

## Phase 3.2: Core Implementation
- [ ] T004 [P] User model in src/models/user.py
- [ ] T005 [P] UserService CRUD in src/services/user_service.py
- [ ] T006 POST /api/users endpoint
- [ ] T007 GET /api/users/{id} endpoint
- [ ] T008 Input validation
- [ ] T009 Error handling and logging

## Phase 3.3: Integration
- [ ] T010 Connect UserService to DB
- [ ] T011 Auth middleware (if needed)
- [ ] T012 Request/response logging
- [ ] T013 CORS and security headers

## Phase 3.4: Integration Testing (Optional - medium priority per Principle IV)
- [ ] T014 [P] Create integration test file for critical HTTP flows
- [ ] T015 Add signature generation and verification integration test
- [ ] T016 Add error case integration tests (invalid signature, missing headers)
- [ ] T017 Verify test suite runs in <5 seconds

## Phase 3.5: Polish (Optional - ship before perfecting)
- [ ] T018 Remove duplication
- [ ] T019 [P] Basic documentation in README (if needed)
- [ ] T020 Manual smoke testing via quickstart.md
- [ ] T021 Performance check (only if critical)

## Dependencies
- T004 blocks T005, T010 (model needed for service)
- T011 blocks T013 (middleware before headers)
- Core before integration before polish

## Parallel Example
```
# Launch T004-T005 together (different files):
Task: "User model in src/models/user.py"
Task: "UserService CRUD in src/services/user_service.py"
```

## Notes
- [P] tasks = different files, no dependencies
- Ship working code before polish (Constitution Principle III)
- Commit after each task
- Avoid: vague tasks, same file conflicts, over-engineering

## Task Generation Rules
*Applied during main() execution*

1. **From Contracts**:
   - Each endpoint → implementation task
   
2. **From Data Model**:
   - Each entity → model creation task [P]
   - Relationships → service layer tasks
   
3. **From User Stories**:
   - Each story → manual test scenario in quickstart.md (not automated)

4. **Ordering**:
   - Setup → Models → Services → Endpoints → Integration → Polish (optional)
   - Dependencies block parallel execution
   - Speed-first: working features before perfection

## Validation Checklist
*GATE: Checked by main() before returning*

- [ ] All contracts have implementation tasks
- [ ] All entities have model tasks
- [ ] Parallel tasks truly independent
- [ ] Each task specifies exact file path
- [ ] No task modifies same file as another [P] task
- [ ] Tasks enable fast shipping (Constitution Principle III)