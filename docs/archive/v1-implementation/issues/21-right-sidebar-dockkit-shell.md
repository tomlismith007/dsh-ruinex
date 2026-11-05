# 21: Right sidebar DockKit shell and tab styling

**What to build:** Theme the host right-sidebar DockKit shell: tabs, pane headers, active/inactive states, surfaces, borders, density, and scroll treatment. The tab content remains host/plugin-owned. This slice establishes the right-workbench feature shell used by tickets 22–24.

**Blocked by:** 04 (Compact settings shell and minimal UI kit), 14 (Conversation scroll pill and reduced-motion behavior)

**Status:** done

- [x] The host right sidebar shell, tabs, pane headers, and active states use `--dsc-*` tokens.
- [x] Files/Git/Tasks/Terminal/Context tabs remain host/plugin-owned and functional.
- [x] Scroll surfaces use the shared scroll treatment without fighting host scrolling.
- [x] No tab, file-viewer, or `urlTarget` registration is created.
- [x] Pane drag/resize/float/zoom geometry remains host/plugin-owned.
- [x] Teardown removes styles/observers and leaves the native sidebar intact.

**Not in this ticket:**
- No pane-body ownership or missing-service fallback (ticket 22).
- No bottom workbench (ticket 23) or browser conditional (ticket 24).
- No custom file tree, terminal, browser, or context panel.
- No cost/balance/peak UI.

**Constraints:**
- Theme the host DockKit once; no plugin-specific right-column selectors.
- Do not move host nodes or write layout geometry.

## Implementation log

- 2026-11-02: Implemented the host DockKit right-sidebar theme as a CSS-only slice.
- Selectors target `[data-sidebar-right-panel]`, `[data-dockkit-tab]`, `[data-dockkit-pane]`, and the header; active/hover states use `--dsc-*` tokens.
- Scrollbars use a thin token-colored treatment; no geometry (width/height/position) is written.
- No tab/file-viewer/`urlTarget` registration; host/plugin tabs remain functional.
- Tests: style mount, token selectors, host-node preservation, cleanup; 45 tests total; client bundle 99,204 bytes.
