# Assemble the decision-complete architecture package

Type: task
Status: open
Blocked by: 09, 10
Label: wayfinder:task

## Question

Assemble the destination artifact: the complete v1 architecture package for `dsh-deepclaude`.

Write and cross-link:

- `docs/requirements.md` — user stories, functional/non-functional requirements, acceptance criteria, out-of-scope.
- `docs/architecture.md` — layers, feature assembly, host slots/ports, compat boundary, data flow, lifecycle/teardown, directory map.
- `docs/design-system.md` — DeepSeek palette, typography, geometry, motion, icons, `--dsc-*` token table, host token overrides, density/settings exposure.
- `docs/plugin-compatibility.md` — supported host build, installed plugin matrix, fallbacks, coexistence rules, known limits.
- `docs/component-roadmap.md` — ordered slices with interfaces, dependencies, acceptance gates, and deferred items.
- `docs/adr/` — ADRs for the hard-to-reverse choices: React-first hybrid, optional `dsh-better-sidebar`, `--dsc-*` token contract, host build probe, token-level third-party theming, single-package shape.
- Link the `src/` interface skeleton from the architecture doc.

Consistency rules:

- No decision may appear in two places with different answers; the ADR or ticket is the source, the docs summarize and link.
- Every component in the v1 scope must have an owner, data source, fallback, and acceptance criterion.
- Every out-of-scope item from the map must not leak into the v1 roadmap.
- The document set must be readable without opening the two reference repositories.

HITL: the human reviews the assembled package before this ticket is resolved. This ticket is the Wayfinder destination, not an implementation task.
