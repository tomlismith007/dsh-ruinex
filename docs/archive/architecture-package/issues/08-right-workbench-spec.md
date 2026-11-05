# Specify the dual right workbench and fallback

Type: grilling
Status: open
Blocked by: 02, 03
Label: wayfinder:grilling

## Question

Decide the v1 right workbench behavior and the exact integration contract with `dsh-better-sidebar`, using the host and plugin audits as evidence.

Research 03 established: the right sidebar is the host's DockKit, not `dsh-better-sidebar`; `dsh-better-sidebar` owns only the bottom workbench. The theme must not register tabs, file viewers, or `urlTarget`; Browser is host-conditional; `--lc-*` / `--cm-opaque-base` are the scoped third-party seams. Research 02 adds: use the DockKit hooks and slot anchors, do not replace the right-sidebar slots, and degrade to token-only + slots when the host build is unknown. This ticket decides the layout and fallback boundaries within those constraints.

Cover:

- Layout: native right sidebar + bottom workbench; how the two columns share height/width; drag-to-split, dual columns, resize, maximize, and restore.
- Tab set: Files, Git, Tasks, Terminal, Context, and conditional Browser. Define default tab, ordering, visibility, and persistence per session.
- File tree and preview: which parts are hosted by `dsh-better-sidebar`, which are host-native, and what the theme may style.
- Terminal tabs: host capability vs better-sidebar; fallback when no terminal controller is mounted.
- Context tab: integrate `dsh-context` when present; fallback state when absent.
- Browser tab: only if a viewer exists; define registration and fallback.
- Floating cards: when a panel becomes a floating card, how it is dragged/resized, and how it returns to dock.
- Scroll pill and scrollbar styling across the right sidebar, bottom workbench, and conversation.
- Optional-peer behavior: with `dsh-better-sidebar`, without it, and with a partially compatible version.
- Narrow-window behavior: which column collapses first, drawer behavior, and minimum sizes.

Define the integration contract using host ports, DockKit hooks, and the `dsh-better-sidebar` bottom-workbench hooks only. Do not register tabs or file viewers; do not claim `urlTarget`. Define ownership of state, teardown, and acceptance criteria.

Deliverable: right-workbench section for `docs/component-roadmap.md`, plus interface notes for `src/features/right-workbench` and `src/compat`. Text only.

HITL: the human must confirm the dual-workbench scope and the browser fallback.
