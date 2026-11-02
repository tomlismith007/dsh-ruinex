# Specify the left sidebar component set and host ownership

Type: grilling
Status: open
Blocked by: 02
Label: wayfinder:grilling

## Question

Decide the v1 left-sidebar scope and ownership, using the host API audit as evidence.

Research 02 established: the sidebar ships as public list/seat slots; append to them, do not replace `sidebar`, `sidebar.workspaces`, or `sidebar.settings`, and do not copy `dsh-claude-style` selectors into rc.5. Use sub-seats and the host session/workspace services; DOM is the fallback only.

Cover:

- Session rows, navigation icons, pinned rows, status groups (input / working / ended), empty groups, and group collapse.
- Workspace/project grouping and the active/archived view.
- Search entry and the full search palette: open, keyboard model, result sections, empty state.
- Edit-sidebar / panel visibility dialog: which panels are host-owned, which are plugin tabs, and how choices persist.
- Collapse behavior, collapsed rail, hover peek, and narrow-window behavior.
- Brand row, Settings/Plugins entries, account row, and footer action slots. The account row and footer are host-owned; balance, cost, and usage are not theme-owned in v1 (no `dsh-cost-meter`; no cost/balance fallback).
- Data sources: host session/workspace services vs DOM compat; no duplicate session state.

For each component, decide: **custom React in a host slot**, **host-rendered + CSS**, or **integrate an existing plugin**. Define the interface/port shape and acceptance criteria.

Deliverable: sidebar section for `docs/component-roadmap.md`, plus interface notes for `src/features/sidebar` and `src/contracts`. Text only.

HITL: the human must confirm the sidebar scope and which existing plugin surfaces are deferred.
