# 09: Right sidebar DockKit theming

**What to build:** A DeepSeek-styled host right sidebar. The theme applies surface, border, density, icon, and scroll treatment to the host DockKit and its Files/Git/Tasks/Terminal/Context tabs without registering tabs or viewers, without owning file/terminal/browser engines, and without touching pane geometry. The host or an installed plugin remains the owner of each tab's content.

**Blocked by:** 01 (Walking skeleton — activation, root markers, tokens, host probe, settings shell), 05 (Conversation chrome — header, process/tool chrome, notices, scroll pill)

**Status:** ready-for-agent

- [ ] The host right sidebar shell, tabs, pane headers, and active/inactive states use `--dsc-*` tokens.
- [ ] Files/Git/Tasks/Terminal/Context tabs remain host/plugin-owned and functional; no duplicate tabs are created.
- [ ] The theme does not register `sidebarRightTabs`, tabs, file viewers, or `urlTarget`.
- [ ] Pane drag/resize/float/zoom geometry remains host/plugin-owned; the theme does not write layout geometry.
- [ ] Scroll surfaces use the shared scroll treatment without fighting host scrolling.
- [ ] A missing host `sidebarRight`/`sidebarRightTabs` leaves the native sidebar behavior intact and the theme hides unavailable entries.
- [ ] The slice cleans up styles/observers on teardown and does not affect the bottom workbench.

**Not in this ticket:**
- No bottom workbench, browser conditional, or better-sidebar integration (ticket 10).
- No custom file tree, terminal, browser, or context panel.
- No tab/viewer registration; no cost/balance/peak UI.
- No conversation chrome work (ticket 05).

**Constraints:**
- Theme the host DockKit once; no plugin-specific right-column selectors.
- Preserve host/plugin state and geometry.
- No `dsh-cost-meter` dependency.
