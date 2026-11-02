# 05: Sidebar feature shell and search surface

**What to build:** The sidebar feature shell and the first search surface. The search entry opens a DeepSeek-styled search surface with a close/Esc path, recent items, and empty/no-result states. This slice establishes the sidebar feature module and search shell that tickets 06–10 extend.

**Blocked by:** 04 (Compact settings shell and minimal UI kit)

**Status:** ready-for-agent

- [ ] A sidebar search entry opens the theme-owned search surface.
- [ ] The surface opens/closes via entry, Esc, and the host's available shortcut; focus is restored.
- [ ] Recent items and the empty/no-result state render without typing.
- [ ] Keyboard focus starts in the search field; the surface has an accessible name.
- [ ] The sidebar feature shell mounts without replacing host sidebar nodes.
- [ ] Teardown removes the search surface and listeners.

**Not in this ticket:**
- No query/filter/results/open actions (ticket 06).
- No host search fallback (ticket 07).
- No status groups, pinned rows, empty groups, edit-panels, or generic panel list (tickets 08–10).
- No brand takeover, account/footer changes, cost/balance UI.

**Constraints:**
- Append to sidebar slots; do not replace `sidebar`, `sidebar.workspaces`, or `sidebar.settings`.
- Use host search/catalog ports; DOM is fallback only.
