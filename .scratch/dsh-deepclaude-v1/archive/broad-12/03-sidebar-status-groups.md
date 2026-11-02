# 03: Left sidebar status groups, pinned rows, empty groups, and workspace grouping

**What to build:** A left sidebar that groups sessions by status (input / working / ended), supports pinned rows and empty-group behavior, and preserves workspace/project grouping and the active/archived view. Grouping reads the host session/workspace stores, is reversible, and never writes session state. The slice must keep host row behavior, context menus, and plugin entries working.

**Blocked by:** 02 (Left sidebar search)

**Status:** ready-for-agent

- [ ] Sessions appear under input / working / ended groups; the current session remains visible during state changes.
- [ ] Pinned rows render in a pinned group; pin/unpin via the host action keeps the row and host menu synchronized.
- [ ] Empty groups behave predictably: hidden or shown according to the host view state; pinned group remains a valid drop/move target.
- [ ] Workspace/project grouping and active/archived views preserve host order and host actions.
- [ ] Theme-owned grouping code does not write session state; disabling grouping restores host order.
- [ ] A third-party panel row still appears in host order; no hardcoded panel list.
- [ ] Keyboard navigation and screen-reader names for theme-added group headers are correct.

**Not in this ticket:**
- No search palette (owned by ticket 02).
- No edit-sidebar or generic panel-list dialog (ticket 04).
- No brand takeover, account/footer changes, balance, cost, or peak UI.
- No custom view-options card.

**Constraints:**
- Append to host list/seat slots; do not replace `sidebar`, `sidebar.workspaces`, or `sidebar.settings`.
- Do not move host React nodes; use host row actions for pin/unpin.
- No `dsh-cost-meter` dependency.
