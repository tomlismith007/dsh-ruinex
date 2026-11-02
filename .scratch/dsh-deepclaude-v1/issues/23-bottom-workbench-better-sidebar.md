# 23: Optional bottom workbench with better-sidebar and absent fallback

**What to build:** Theme the optional bottom workbench owned by `dsh-better-sidebar` and make its absence safe. When the plugin is present, style its stable `data-dsh-*` hooks and tokens while preserving drag/dual/float/zoom; when absent, render no bottom shell, divider, or bottom-open action and keep the native right sidebar.

**Blocked by:** 21 (Right sidebar DockKit shell and tab styling)

**Status:** ready-for-agent

- [ ] With `dsh-better-sidebar`, the bottom panel receives theme surface/token styling.
- [ ] Drag/dual/float/zoom and tab behavior remain plugin-owned and functional.
- [ ] Without the plugin, no bottom shell/divider/bottom-open action is rendered.
- [ ] Center-column margins and `--dsh-sidebar-height` remain plugin-owned; the theme does not write geometry.
- [ ] The bottom panel does not overflow/overlap the center column in the supported geometry.
- [ ] Cleanup removes theme styles/observers when the plugin appears/disappears or the theme unmounts.

**Not in this ticket:**
- No custom bottom shell, terminal engine, or custom tab/viewer registration.
- No browser conditional (ticket 24) or DockKit shell styling (ticket 21).
- No cost/balance/peak UI.

**Constraints:**
- Detect `dsh-better-sidebar` with `ctx.get`/capability checks; never put it in top-level `inject`.
- Use stable `data-dsh-*` hooks; no CSS-module hash selectors.
