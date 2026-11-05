# Specify composer controls and data ports

Type: grilling
Status: open
Blocked by: 02
Label: wayfinder:grilling

## Question

Decide the v1 composer component set, data sources, and interaction contracts, using the host API audit as evidence.

Research 02 established: model/Effort/permission/attachment controls should use the composer sub-slots plus host services (`modelDirectories`, `permissions` projection, `conversation.input.attachments` owner callbacks); keep the top-level injection minimal. The interactive question card has no public component API — default v1 to CSS on `[data-question-key]` plus the `conversation.plan-review.actions` slot; a custom card is a separate future research/prototype ticket.

Cover:

- Composer card and inline variant; focus, placeholder, send/stop, keyboard behavior.
- Model picker: first-level provider/model list, second-level search, model icons, current selection, empty/unavailable states.
- Effort slider: levels, keyboard, top-rung motion, fallback when the host exposes no effort control.
- Permission card/menu and confirmation: risk labels, destructive-action confirmation, host ownership.
- Context ring: theme-owned, reading the host `contextPressure` projection; no custom breakdown panel or Context page in v1. Theme may style a host/plugin breakdown panel if present, but does not build one.
- Attachment rail and thumbnails: host attachment state, image/file types, empty state, drag/drop if host provides it.
- Interactive question card: whether the host exposes a service; if not, define the minimal custom card and fallback.
- Token/cost readouts: **out of v1**. `dsh-cost-meter` is uninstalled and not supported; the theme provides no cost, balance, or peak UI. Preserve host/plugin-owned readouts if present.
- Narrow-window and mobile-portrait behavior.

For each component, decide: **custom React control**, **host-rendered + CSS**, or **integrate a plugin**. Define the port shape (`getSnapshot`/`subscribe`/write), fallback behavior, ARIA/keyboard contract, and acceptance criteria.

Deliverable: composer section for `docs/component-roadmap.md`, plus interface notes for `src/features/composer` and `src/contracts`. Text only.

HITL: the human must confirm which composer controls are custom and which are delegated.
