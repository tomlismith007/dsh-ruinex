# 21: Right sidebar DockKit shell and tab styling

**What to build:** Theme the host right-sidebar DockKit shell: tabs, pane headers, active/inactive states, surfaces, borders, density, and scroll treatment. The tab content remains host/plugin-owned. This slice establishes the right-workbench feature shell used by tickets 22–24.

**Blocked by:** 04 (Compact settings shell and minimal UI kit), 14 (Conversation scroll pill and reduced-motion behavior)

**Status:** ready-for-agent

- [ ] The host right sidebar shell, tabs, pane headers, and active states use `--dsc-*` tokens.
- [ ] Files/Git/Tasks/Terminal/Context tabs remain host/plugin-owned and functional.
- [ ] Scroll surfaces use the shared scroll treatment without fighting host scrolling.
- [ ] No tab, file-viewer, or `urlTarget` registration is created.
- [ ] Pane drag/resize/float/zoom geometry remains host/plugin-owned.
- [ ] Teardown removes styles/observers and leaves the native sidebar intact.

**Not in this ticket:**
- No pane-body ownership or missing-service fallback (ticket 22).
- No bottom workbench (ticket 23) or browser conditional (ticket 24).
- No custom file tree, terminal, browser, or context panel.
- No cost/balance/peak UI.

**Constraints:**
- Theme the host DockKit once; no plugin-specific right-column selectors.
- Do not move host nodes or write layout geometry.
