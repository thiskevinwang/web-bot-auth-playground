<!--
Sync Impact Report:
Version: 0.0.0 → 1.0.0
Modified Principles: N/A (initial constitution)
Added Sections:
  - Core Principles (3 principles: Radical Simplicity, Modern Stack, Ship Fast)
  - Technology Constraints
  - Development Workflow
  - Governance
Removed Sections: N/A
Templates Requiring Updates:
  ✅ plan-template.md - Constitution Check section updated, TDD requirements removed, testing made optional
  ✅ spec-template.md - Simplified requirements, removed test-first mandate, aligned with speed-first philosophy
  ✅ tasks-template.md - TDD phase removed, test tasks eliminated, focus on shipping working code
  ✅ agent-file-template.md - No changes required (generic template)
Follow-up TODOs: None
-->

# Web Bot Auth Playground Constitution

## Core Principles

### I. Radical Simplicity (NON-NEGOTIABLE)
Every line of code MUST justify its existence. Delete before you add. Complexity is technical debt.

**Rules:**
- Prefer standard library over dependencies
- Prefer flat structures over nested abstractions
- Prefer duplication over wrong abstraction
- Delete unused code immediately - no "just in case"
- If you can't explain it in one sentence, it's too complex

**Rationale:** Simple code ships fast, breaks less, and is trivial to change. Every abstraction, dependency, and pattern adds cognitive load that slows future development. This project prioritizes velocity over theoretical elegance.

### II. Modern Stack (NON-NEGOTIABLE)
Use the latest stable versions of languages, frameworks, and tools. No legacy compatibility.

**Rules:**
- MUST use current LTS or latest stable release (e.g., Node 22+, Python 3.12+, Go 1.23+)
- MUST update dependencies quarterly - no exceptions
- MUST adopt new language features that reduce boilerplate
- No polyfills, no backward compatibility shims
- Delete deprecated API usage within 1 sprint of deprecation notice

**Rationale:** Modern tools have better performance, security, and developer experience. Legacy compatibility creates complexity and slows iteration. This project targets current environments only.

### III. Ship Fast
Bias toward action. Prototypes over plans. Iteration over perfection.

**Rules:**
- Working code beats perfect design - ship first, refactor second
- Feature flags over delayed releases
- Manual steps acceptable if automation takes >2 hours
- Documentation optional until second external user
- Performance optimization deferred until measurable bottleneck

**Rationale:** Speed compounds. Early releases generate feedback that prevents building the wrong thing. Perfect code for unused features is waste. This project values learning cycles over upfront correctness.

## Technology Constraints

**Required Stack:**
- Languages: Latest stable versions only (as per Principle II)
- Package managers: Native tools preferred (npm/pnpm, pip/uv, cargo, go mod)
- Runtime: Target current LTS or latest stable - no cross-version support

**Forbidden:**
- Build tools requiring configuration >50 lines
- Custom DSLs or code generation (except protocol buffers/OpenAPI if essential)
- Frameworks with magic or hidden control flow
- ORM query builders - prefer raw SQL or simple query functions

**Exceptions:** Security or compliance requirements override these constraints - document justification.

## Development Workflow

**Code Review Focus:**
1. Simplicity check: Can this be deleted or simplified?
2. Modernity check: Using latest APIs/patterns?
3. Speed check: Does this unblock the next feature?

**Testing Philosophy:**
- Testing is NOT mandatory - ship first, test if issues emerge
- Smoke tests acceptable (does it start? does it crash?)
- Manual testing preferred over test infrastructure
- E2E tests only for critical user paths, if any
- Test code follows same simplicity rules as production code

**Deployment:**
- Deploy on every commit to main (CI/CD preferred but not required)
- Rollback strategy: git revert + redeploy
- Monitoring: Errors logged, metrics optional

**Documentation:**
- README with quick start required
- API docs: optional until external users
- Architecture diagrams: only if system >5 services
- Code comments: only for non-obvious "why", never "what"

## Governance

**Authority:** This constitution supersedes all other practices, style guides, and conventions. When in conflict, constitution wins.

**Amendment Process:**
1. Propose change with rationale and impact analysis
2. Update version (MAJOR for principle changes, MINOR for additions, PATCH for clarifications)
3. Update all dependent templates in single commit
4. Announce breaking changes if principle removed/weakened

**Compliance:**
- All specs, plans, and tasks MUST reference relevant principles
- Code reviews MUST verify constitutional alignment
- Violations allowed only with explicit documented justification
- Repeated violations trigger architecture review

**Versioning:** MAJOR.MINOR.PATCH semantic versioning
- MAJOR: Principle removed, redefined, or contradicted
- MINOR: New principle added or section expanded
- PATCH: Clarifications, typo fixes, non-semantic edits

**Review Cycle:** Constitution reviewed quarterly or when 3+ violations accumulate

**Version**: 1.0.0 | **Ratified**: 2025-10-03 | **Last Amended**: 2025-10-03