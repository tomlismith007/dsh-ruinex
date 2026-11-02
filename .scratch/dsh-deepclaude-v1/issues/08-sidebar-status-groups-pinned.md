# 08: Sidebar status groups and pinned rows

**What to build:** Sessions are grouped by status (input / working / ended), and pinned sessions render in a pinned group. Grouping and pin/unpin read the host session store and host actions, synchronize with the host menu, and are reversible without writing session state.

**Blocked by:** 05 (Sidebar feature shell and search surface)

**Status:** ready-for-agent

- [ ] Input / working / ended groups render from host status data.
- [ ] The current session stays visible when its status changes.
- [ ] Pinned rows render in a pinned group; pin/unpin through the host action stays synchronized.
- [ ] Group headers expose accessible names and collapsed/expanded state where applicable.
- [ ] Disabling status grouping restores host order; no session state is written.
- [ ] Host row context menus/actions remain functional.

**Not in this ticket:**
- No empty-group edge cases or workspace/project grouping (ticket 09).
- No edit-panels/generic panel list (ticket 10).
- No search work; no brand/account/cost changes.

**Constraints:**
- Append to host list slots; do not replace the sidebar or move host rows.
- Use host session actions for pin/unpin.
