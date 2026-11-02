# 27: Settings zh/en, persistence, live apply, and integration auto-detect

**What to build:** Finish the settings experience: zh/en copy for theme-owned strings, reliable persistence, live apply where the host supports it, and automatic detection of optional third-party integrations. There are no manual integration toggles; installing/removing a supported plugin should change the available surfaces without a theme setting.

**Blocked by:** 26 (Settings density, accent, radius, and optional font)

**Status:** ready-for-agent

- [ ] Theme-owned settings/copy strings switch correctly between zh and en.
- [ ] Settings persist across reload and apply live where the host supports it.
- [ ] Optional `dsh-better-sidebar` / `dsh-context` presence is detected automatically; no manual integration toggles.
- [ ] Installing/removing a supported plugin changes the relevant surface without a theme release.
- [ ] Host copy remains host-owned; the theme does not translate host strings.
- [ ] Settings controls remain keyboard/ARIA accessible; cleanup removes listeners.

**Not in this ticket:**
- No new feature surfaces or appearance controls.
- No brand switch, cost/balance/peak UI, or manual plugin toggles.
- No compatibility/quality hardening (tickets 28–30).

**Constraints:**
- Use host locale/config services.
- Missing optional integrations must degrade per the documented fallbacks.
