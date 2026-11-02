# 04: Compact settings shell and minimal UI kit

**What to build:** A compact DeepSeek theme settings section with enable and density, backed by the host config form and persisted across reloads. Build only the minimal shared UI kit needed by this slice: row shell, switch, and basic segmented control. The section should feel like part of the host settings, not a second settings center.

**Blocked by:** 01 (Theme activation and root markers), 02 (Design tokens and base shell styling)

**Status:** ready-for-agent

- [ ] The settings section appears in the host settings area while the theme is active.
- [ ] Enable and density persist through the host config form and apply without a restart where supported.
- [ ] The switch/row/segmented controls use `--dsc-*` tokens, keyboard, and accessible names/states.
- [ ] Disabling the theme removes the section and restores the host settings state.
- [ ] The UI kit contains only primitives used by this slice; no speculative component library.
- [ ] Cleanup removes listeners and injected nodes on teardown.

**Not in this ticket:**
- No feature toggles for sidebar/conversation/composer/right workbench (ticket 24).
- No accent/radius/font settings (ticket 25), no zh/en copy completion (ticket 26).
- No feature UI, brand switch, cost/balance/peak UI.

**Constraints:**
- Use the host config form/port; no second settings transport.
- Keep the section compact; no full appearance panel.
