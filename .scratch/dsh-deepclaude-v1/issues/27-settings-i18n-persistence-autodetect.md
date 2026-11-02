# 27: Settings zh/en, persistence, live apply, and integration auto-detect

**What to build:** Finish the settings experience: zh/en copy for theme-owned strings, reliable persistence, live apply where the host supports it, and automatic detection of optional third-party integrations. There are no manual integration toggles; installing/removing a supported plugin should change the available surfaces without a theme setting.

**Blocked by:** 26 (Settings density, accent, radius, and optional font)

**Status:** done

- [x] Theme-owned settings/copy strings switch correctly between zh and en.
- [x] Settings persist across reload and apply live where the host supports it.
- [x] Optional `dsh-better-sidebar` / `dsh-context` presence is detected automatically; no manual integration toggles.
- [x] Installing/removing a supported plugin changes the relevant surface without a theme release.
- [x] Host copy remains host-owned; the theme does not translate host strings.
- [x] Settings controls remain keyboard/ARIA accessible; cleanup removes listeners.

**Not in this ticket:**
- No new feature surfaces or appearance controls.
- No brand switch, cost/balance/peak UI, or manual plugin toggles.
- No compatibility/quality hardening (tickets 28–30).

**Constraints:**
- Use host locale/config services.
- Missing optional integrations must degrade per the documented fallbacks.

## Implementation log

- 2026-11-02: Added zh/en copy for all theme-owned settings strings and the host-build diagnostic. Language is read from `<html lang>` and followed live through a single `MutationObserver` that disconnects when the last settings subscriber unmounts; host copy is never translated.
- 2026-11-02: Detected integrations (`search`, status groups, sidebar editor, bottom workbench, browser) are read-only chips derived from host capabilities. There are no integration toggles; re-activation with a changed plugin set updates the chips and surfaces without a theme change.
- 2026-11-02: Added a host config-form persistence test: accent/radius/font/feature writes survive a fresh service construction (simulated reload), and live apply continues through the form subscription.
- Tests: live locale switch, auto-detected integrations, no manual integration toggles, reload persistence; 56 tests total; client bundle 114,262 bytes; `npm run check` passes.
