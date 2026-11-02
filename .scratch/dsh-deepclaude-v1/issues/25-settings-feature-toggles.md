# 25: Settings feature toggles

**What to build:** Feature toggles for the v1 surfaces: sidebar search, status grouping, edit panels, conversation chrome, model picker, Effort, permissions, context ring, right sidebar theming, bottom workbench, and browser conditional. Toggles persist through the host config form and enable/disable the corresponding feature without breaking the host.

**Blocked by:** 04 (Compact settings shell and minimal UI kit), 10 (Sidebar edit-panels dialog and generic panel list), 14 (Conversation scroll pill and reduced-motion behavior), 16 (Composer model search, submenu, and unknown-model icons), 18 (Composer permission card, confirmation, and host fallback), 20 (Composer attachment rail and host question-card styling), 22 (Right sidebar pane boundaries and missing-service fallback), 23 (Optional bottom workbench with better-sidebar and absent fallback), 24 (Browser entry conditional and system-browser fallback)

**Status:** ready-for-agent

- [ ] A toggle exists for each v1 feature surface.
- [ ] Toggling a feature enables/disables it without breaking the host or other features.
- [ ] Settings persist across reload and can be reversed.
- [ ] Disabled features leave no orphaned listeners/nodes.
- [ ] Toggles have accessible names/states and follow the host settings patterns.
- [ ] The settings section remains compact; no full appearance panel.

**Not in this ticket:**
- No density/accent/radius/font settings (ticket 26).
- No zh/en completion or live-apply/auto-detect behavior (ticket 27).
- No new feature surfaces; this ticket configures existing slices.
- No cost/balance/peak settings.

**Constraints:**
- Use the host config form/port; no second settings transport.
- Feature toggles must not require a full restart where the host supports live updates.
