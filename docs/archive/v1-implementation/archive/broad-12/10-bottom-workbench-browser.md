# 10: Optional bottom workbench and conditional browser

**What to build:** Theme the optional bottom workbench owned by `dsh-better-sidebar` and make the Browser entry conditional on the host. When `dsh-better-sidebar` is present, its bottom panel, tabs, split panes, and drag/float behavior keep working while receiving DeepSeek surface/token styling. When it is absent, render no bottom shell and use the native right sidebar. When the host exposes a browser kind, show the Browser entry; otherwise hide it and send external links to the system browser. No tab/viewer/`urlTarget` registration.

**Blocked by:** 09 (Right sidebar DockKit theming)

**Status:** ready-for-agent

- [ ] With `dsh-better-sidebar`, the bottom workbench receives theme styling and its drag/dual/float/zoom behavior remains plugin-owned.
- [ ] Without `dsh-better-sidebar`, no bottom shell, divider, or bottom-open action is rendered; the native right sidebar remains.
- [ ] With a host browser kind, the Browser entry opens the host browser tab and the pane is themed.
- [ ] Without a host browser kind, the Browser entry is hidden and external links open in the system browser.
- [ ] No duplicate Files/Browser/Terminal/Context/fee surface is created.
- [ ] The bottom panel does not overflow or overlap the center column under the supported scaling/geometry; center-column margins remain plugin-owned.
- [ ] Cleanup removes theme styles/observers when the plugin appears, disappears, or unmounts.

**Not in this ticket:**
- No custom bottom shell, terminal engine, browser/webview, or file tree.
- No tab/viewer/`urlTarget` registration.
- No right-sidebar DockKit theming (ticket 09).
- No cost/balance/peak UI.

**Constraints:**
- Detect `dsh-better-sidebar` with `ctx.get`/capability checks; never put it in top-level `inject`.
- Use stable `data-dsh-*` hooks and tokens; no CSS-module hash selectors.
- Do not own center-column geometry or `--dsh-sidebar-height`.
- No `dsh-cost-meter` dependency.
