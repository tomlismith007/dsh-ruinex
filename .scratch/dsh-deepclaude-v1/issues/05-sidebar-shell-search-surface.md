# 05: Sidebar feature shell and search surface

**What to build:** The sidebar feature shell and the first search surface. The search entry opens a DeepSeek-styled search surface with a close/Esc path, recent items, and empty/no-result states. This slice establishes the sidebar feature module and search shell that tickets 06–10 extend.

**Blocked by:** 04 (Compact settings shell and minimal UI kit)

**Status:** done

- [x] A sidebar search entry opens the theme-owned search surface.
- [x] The surface opens/closes via entry, Esc, and the host's available shortcut; focus is restored.
- [x] Recent items and the empty/no-result state render without typing.
- [x] Keyboard focus starts in the search field; the surface has an accessible name.
- [x] The sidebar feature shell mounts without replacing host sidebar nodes.
- [x] Teardown removes the search surface and listeners.

**Not in this ticket:**
- No query/filter/results/open actions (ticket 06).
- No host search fallback (ticket 07).
- No status groups, pinned rows, empty groups, edit-panels, or generic panel list (tickets 08–10).
- No brand takeover, account/footer changes, cost/balance UI.

**Constraints:**
- Append to sidebar slots; do not replace `sidebar`, `sidebar.workspaces`, or `sidebar.settings`.
- Use host search/catalog ports; DOM is fallback only.

## Implementation log

- 2026-11-02: Implemented the sidebar search shell.
- Entry: a `SearchSurfacePort` appends a theme-owned entry beside the host sidebar; missing host leaves the native entry untouched.
- Surface: React overlay with accessible dialog, focus into the field, recent items, empty state, Esc/close, and previous-focus restoration; Cmd/Ctrl+K opens it.
- Ports: `SearchPort` snapshot/subscribe/open; `SearchSurfacePort.mountEntry`; no session state writes.
- Tests: 4 search-shell tests; full suite 17 passing.
- Gates: `npm run check` passes; client bundle 22,809 bytes.
