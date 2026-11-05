# 23: Optional bottom workbench with better-sidebar and absent fallback

**What to build:** Theme the optional bottom workbench owned by `dsh-better-sidebar` and make its absence safe. When the plugin is present, style its stable `data-dsh-*` hooks and tokens while preserving drag/dual/float/zoom; when absent, render no bottom shell, divider, or bottom-open action and keep the native right sidebar.

**Blocked by:** 21 (Right sidebar DockKit shell and tab styling)

**Status:** done

- [x] With `dsh-better-sidebar`, the bottom panel receives theme surface/token styling.
- [x] Drag/dual/float/zoom and tab behavior remain plugin-owned and functional.
- [x] Without the plugin, no bottom shell/divider/bottom-open action is rendered.
- [x] Center-column margins and `--dsh-sidebar-height` remain plugin-owned; the theme does not write geometry.
- [x] The bottom panel does not overflow/overlap the center column in the supported geometry.
- [x] Cleanup removes theme styles/observers when the plugin appears/disappears or the theme unmounts.

**Not in this ticket:**
- No custom bottom shell, terminal engine, or custom tab/viewer registration.
- No browser conditional (ticket 24) or DockKit shell styling (ticket 21).
- No cost/balance/peak UI.

**Constraints:**
- Detect `dsh-better-sidebar` with `ctx.get`/capability checks; never put it in top-level `inject`.
- Use stable `data-dsh-*` hooks; no CSS-module hash selectors.

## Implementation log

- 2026-11-02: Implemented the optional bottom workbench status/theme slice.
- `BottomWorkbenchPort` detects `dsh-better-sidebar` via `betterSidebar`/`ctx.get`; when present, token styles are mounted for `[data-dsh-bottom-panel]` and its panes.
- No bottom shell/divider is rendered by the theme; `--dsh-sidebar-height` and column geometry remain plugin-owned.
- Without the plugin, `data-dsc-bottom-workbench="unavailable"` is set and no style/shell is created.
- Tests: available styling, absent fallback, host-node preservation, cleanup; 49 tests total; client bundle 102,365 bytes.
