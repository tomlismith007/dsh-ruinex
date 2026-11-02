# 22: Right sidebar pane boundaries and missing-service fallback

**What to build:** Preserve the right-sidebar pane bodies as host/plugin-owned surfaces and make missing-service behavior explicit. If `sidebarRight` or `sidebarRightTabs` is absent, the theme hides unavailable entries and leaves native behavior intact; no duplicate tabs or dead buttons remain. The theme must not register tab/viewer/`urlTarget` extensions.

**Blocked by:** 21 (Right sidebar DockKit shell and tab styling)

**Status:** done

- [x] Each pane body remains owned by the host or the plugin that registered it.
- [x] With no `sidebarRight`/`sidebarRightTabs`, unavailable entries are hidden and native sidebar behavior remains.
- [x] No duplicate Files/Browser/Terminal/Context tabs are created.
- [x] No tab, file-viewer, or `urlTarget` registration exists.
- [x] Opening/closing/reordering panes does not leave stale theme styles or listeners.
- [x] Keyboard/ARIA behavior of host/plugin pane controls remains correct.

**Not in this ticket:**
- No bottom workbench (ticket 23), browser conditional (ticket 24), or DockKit shell styling (ticket 21).
- No custom pane content or file/terminal engine.
- No cost/balance/peak UI.

**Constraints:**
- Use host/plugin APIs only; do not reach into pane internals with CSS-module hash selectors.
- Missing optional services are probed, not injected at the top level.

## Implementation log

- 2026-11-02: Implemented the right-sidebar availability/fallback guard.
- `RightSidebarStatusPort` reads whether the host publishes `sidebarRight`/`sidebarRightTabs` and marks `data-dsc-right-sidebar="available|unavailable"`.
- The theme adds no right-sidebar entries, tabs, viewers, or `urlTarget`; missing services therefore produce no dead buttons and host panes remain untouched.
- Architecture check refined to forbid `sidebarRightTabs.register` rather than a read-only availability check.
- Tests: available/unavailable marking, no theme entries, host-node preservation, cleanup; 47 tests total; client bundle 100,523 bytes.
