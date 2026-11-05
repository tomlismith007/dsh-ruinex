# 06: Sidebar search query, filters, results, and open actions

**What to build:** Typing in the sidebar search filters sessions, projects, and schedules; type filters switch the result scope; result sections show matches; Arrow/Enter opens the selected item; the active row is visible and accessible. Selecting a result uses the host action and does not write session state.

**Blocked by:** 05 (Sidebar feature shell and search surface)

**Status:** done

- [x] Typing filters results by title and available content hits.
- [x] Type filters switch between all/session/project/schedule and preserve keyboard focus.
- [x] Result sections and the active row render correctly; no-result state replaces the list.
- [x] Arrow keys move the active row; Enter opens it; Esc closes.
- [x] The active row/result is exposed to assistive technology.
- [x] Selecting a result uses the host open action and does not mutate session state.
- [x] Cleanup cancels pending queries/timers on close/unmount.

**Not in this ticket:**
- No host search fallback (ticket 07).
- No status groups, pinned rows, empty groups, edit-panels, or generic panel list.
- No custom session index or session store.

**Constraints:**
- Read host search/catalog services; do not duplicate the host's index.
- Preserve host session order/actions.

## Implementation log

- 2026-11-02: Implemented query filtering, type tabs, sectioned results, active row, Enter open, and no-result state.
- Input: controlled query with title/subtitle filtering; tabs All/Sessions/Projects/Scheduled; result sections; combobox/listbox ARIA and active descendant.
- Opening: Enter or row click calls `SearchPort.open(item)` and closes the surface; no session state is written.
- Tests: 3 query tests; full suite 20 passing.
- Gates: `npm run check` passes; client bundle 27,229 bytes.
