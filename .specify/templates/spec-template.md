# Feature Specification: [FEATURE NAME]

**Feature Branch**: `[###-feature-name]`  
**Created**: [DATE]  
**Status**: Draft  
**Input**: User description: "$ARGUMENTS"

## Execution Flow (main)
```
1. Parse user description from Input
   → If empty: ERROR "No feature description provided"
2. Extract key concepts from description
   → Identify: actors, actions, data, constraints
3. For each unclear aspect:
   → Mark with [NEEDS CLARIFICATION: specific question]
4. Fill User Scenarios & Testing section
   → If no clear user flow: ERROR "Cannot determine user scenarios"
5. Generate Functional Requirements
   → Each requirement must be testable
   → Mark ambiguous requirements
6. Identify Key Entities (if data involved)
7. Run Review Checklist
   → If any [NEEDS CLARIFICATION]: WARN "Spec has uncertainties"
   → If implementation details found: ERROR "Remove tech details"
8. Return: SUCCESS (spec ready for planning)
```

---

## ⚡ Quick Guidelines
- ✅ Focus on WHAT users need and WHY
- ❌ Avoid HOW to implement (no tech stack, APIs, code structure)
- 👥 Keep it simple - favor clarity over completeness
- 🚀 Ship fast - specs should enable quick iteration, not delay shipping

### Section Requirements
- **Mandatory sections**: User Scenarios & Requirements only
- **Optional sections**: Include only when truly needed for the feature
- When a section doesn't apply, remove it entirely (don't leave as "N/A")
- Per Constitution Principle III: Documentation optional until second external user

### For AI Generation
When creating this spec from a user prompt:
1. **Mark all ambiguities**: Use [NEEDS CLARIFICATION: specific question] for any assumption you'd need to make
2. **Don't guess**: If the prompt doesn't specify something, mark it - but favor reasonable defaults to ship faster
3. **Keep it minimal**: Per Constitution Principle I (Radical Simplicity) - only document what's necessary
4. **Common underspecified areas** (mark only if critical):
   - User types and permissions (if auth involved)
   - Error handling behaviors (if complex edge cases)
   - Performance targets (only if specified)
   - Integration requirements (only if external systems)

---

## User Scenarios *(mandatory)*

### Primary User Story
[Describe the main user journey in plain language - keep it simple and actionable]

### Acceptance Scenarios
1. **Given** [initial state], **When** [action], **Then** [expected outcome]
2. **Given** [initial state], **When** [action], **Then** [expected outcome]

### Edge Cases *(optional - include only if critical)*
- What happens when [boundary condition]?
- How does system handle [error scenario]?

## Requirements *(mandatory)*

### Functional Requirements
- **FR-001**: System MUST [specific capability, e.g., "allow users to create accounts"]
- **FR-002**: System MUST [specific capability, e.g., "validate email addresses"]  
- **FR-003**: Users MUST be able to [key interaction, e.g., "reset their password"]

*Keep requirements simple and actionable. Per Constitution Principle III: Ship working code first, refine second.*

*Example of marking unclear requirements (only if critical):*
- **FR-004**: System MUST authenticate users via [NEEDS CLARIFICATION: auth method not specified - but suggest default like email/password to ship faster]

### Key Entities *(include if feature involves data)*
- **[Entity 1]**: [What it represents, key attributes without implementation]
- **[Entity 2]**: [What it represents, relationships to other entities]

---

## Review & Acceptance Checklist
*GATE: Automated checks run during main() execution*

### Content Quality
- [ ] No implementation details (languages, frameworks, APIs)
- [ ] Focused on user value and business needs
- [ ] Simple and concise (Constitution Principle I: Radical Simplicity)
- [ ] Mandatory sections completed

### Requirement Completeness
- [ ] Critical [NEEDS CLARIFICATION] markers resolved (minor ones can ship with defaults)
- [ ] Requirements are actionable
- [ ] Scope is clearly bounded
- [ ] Enables fast iteration (Constitution Principle III: Ship Fast)

---

## Execution Status
*Updated by main() during processing*

- [ ] User description parsed
- [ ] Key concepts extracted
- [ ] Ambiguities marked
- [ ] User scenarios defined
- [ ] Requirements generated
- [ ] Entities identified
- [ ] Review checklist passed

---
