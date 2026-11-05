# 08: Sidebar status groups and pinned rows

**What to build:** Sessions are grouped by status (input / working / ended), and pinned sessions render in a pinned group. Grouping and pin/unpin read the host session store and host actions, synchronize with the host menu, and are reversible without writing session state.

**Blocked by:** 05 (Sidebar feature shell and search surface)

**Status:** done

- [x] Input / working / ended groups render from host status data.
- [x] The current session stays visible when its status changes.
- [x] Pinned rows render in a pinned group; pin/unpin through the host action stays synchronized.
- [x] Group headers expose accessible names and collapsed/expanded state where applicable.
- [x] Disabling status grouping restores host order; no session state is written.
- [x] Host row context menus/actions remain functional.

**Not in this ticket:**
- No empty-group edge cases or workspace/project grouping (ticket 09).
- No edit-panels/generic panel list (ticket 10).
- No search work; no brand/account/cost changes.

**Constraints:**
- Append to host list slots; do not replace the sidebar or move host rows.
- Use host session actions for pin/unpin.

## Implementation log

- 2026-11-02: Implemented status/pinned grouping by annotating host rows, not replacing or moving them.
- Data: `SidebarGroupsPort` reads host sessions, pin set, status store, and current session; the real adapter is in `compat/host-services.ts`.
- UI: group headers (`Pinned`, `Needs input`, `Working`, `Idle`) with `aria-expanded`; row `data-dsc-group`, `--dsc-group-order`, and hidden state; current session stays visible in a collapsed group.
- Host safety: rows remain children of the host list; context menus/actions untouched; cleanup removes every injected header/attribute/style.
- Tests: status/pin sync, collapse/current visibility, cleanup; 23 tests total; client bundle 39,573 bytes.
