# Design the v1 directory and interface skeleton

Type: task
Status: open
Blocked by: 09
Label: wayfinder:task

## Question

Create the `src/` directory/interface skeleton and the docs skeleton for `dsh-deepclaude`. This is interface design, not business implementation.

Required structure:

- `src/client/` — entry, assembly, feature mounts.
- `src/client/features/` — sidebar, conversation, composer, right-workbench, settings.
- `src/client/contracts/` — feature definitions, ports, host surfaces, settings/config types.
- `src/client/compat/` — host DOM, slots, services, host-build detection.
- `src/client/theme/` — `tokens.css`, `tokens.ts`, base/composer/menus/scrollbars.
- `src/client/ui/` — small shared primitives (Button, IconButton, Popover, Dialog, SegmentedControl, Slider, Switch, Tooltip, ScrollArea).
- `src/host/` — only if a Node-side route/service is actually required; otherwise an empty placeholder with a note.
- `src/shared/` — domain types and pure helpers.
- `docs/` — requirements, architecture, design-system, plugin-compatibility, component-roadmap, adr skeleton.

Every interface should have a doc comment stating ownership, data source, fallback, and teardown. No business logic, no real host calls, no styles beyond token placeholders. The skeleton must compile once the package manifest and dependencies are added.

Deliverable: directory tree, TypeScript interface/stub files, and a short `docs/architecture.md` outline that explains the layers.

AFK with human review: the agent may create the skeleton; the human confirms the layer boundaries before the final docs ticket.
