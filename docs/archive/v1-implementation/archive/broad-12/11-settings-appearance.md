# 11: Settings and appearance completion

**What to build:** A complete compact DeepSeek theme settings section: feature toggles for the v1 surfaces, density, accent, radius, optional font, zh/en copy, persistence, and live apply where the host supports it. Third-party integrations are auto-detected; there are no manual integration toggles. The settings section must feel like part of the host settings, not a second settings center.

**Blocked by:** 02 (Left sidebar search), 03 (Left sidebar status groups, pinned rows, empty groups, and workspace grouping), 04 (Left sidebar edit panels and generic panel list), 05 (Conversation chrome — header, process/tool chrome, notices, scroll pill), 06 (Composer model picker and model icons), 07 (Composer Effort slider and permission card), 08 (Composer context ring, attachment rail, and host question-card boundary), 09 (Right sidebar DockKit theming), 10 (Optional bottom workbench and conditional browser)

**Status:** ready-for-agent

- [ ] Feature toggles cover the v1 surfaces and disable/enable them without breaking the host.
- [ ] Density, accent, and radius apply through `--dsc-*` tokens; font is optional.
- [ ] Settings persist through the host config form and apply live where supported.
- [ ] Third-party integrations are detected automatically; no manual integration toggles.
- [ ] Theme-owned copy supports zh/en; host copy remains host-owned.
- [ ] The settings section uses host controls/patterns and does not become a full custom settings center.
- [ ] Changing settings does not require a full restart where the host supports live updates.
- [ ] Settings UI is keyboard/ARIA accessible and cleans up on unmount.

**Not in this ticket:**
- No full appearance panel, brand skin switch, custom brand takeover, or manual plugin toggles.
- No cost/balance/peak settings.
- No new feature surfaces; this ticket completes configuration over existing slices.

**Constraints:**
- Use the host config form/port; no second settings transport.
- Preserve `data-dsh-deepclaude` + `data-dsc-theme` and host light/dark semantics.
- No `dsh-cost-meter` dependency.
