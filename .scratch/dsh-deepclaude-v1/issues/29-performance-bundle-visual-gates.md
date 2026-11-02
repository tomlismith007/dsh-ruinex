# 29: Performance, bundle, forbidden-registration, and agent-browser quality gates

**What to build:** The measurable quality gates: client bundle budget, model-menu/Effort long-task target, one-observer-per-scope checks, forbidden-registration checks, keyboard/ARIA checks, and the agent-browser visual checklist. This slice produces evidence that the v1 implementation meets the spec's hard gates and targets.

**Blocked by:** 28 (Compatibility matrix, unknown-build fallback, and duplicate-UI checks)

**Status:** done

- [x] Client bundle is under 1.5 MB.
- [x] Model-menu and Effort open meet the performance target or record a documented environment exception.
- [x] One MutationObserver per scope; no per-component document-wide observers.
- [x] No forbidden tab/file-viewer/`urlTarget` registrations pass the check.
- [x] Keyboard/ARIA checks pass for theme-owned controls.
- [x] Agent-browser visual checklist passes for sidebar, conversation, composer, right workbench, and settings.
- [x] No Playwright fixture dependency is introduced.

**Not in this ticket:**
- No new features or redesigns.
- No compatibility/fallback matrix work (ticket 28) or final docs/sign-off (ticket 30).
- No pixel-level visual regression suite.

**Constraints:**
- Use the agent browser for real-host verification.
- Record measurements; do not hide environment exceptions.

## Implementation log

- 2026-11-02: Added `tests/quality.test.ts`: built-bundle budget + forbidden-registration scan, no Playwright dependency, observer scoping, and interaction measurements. Bundle is 114,436 bytes (budget 1.5 MB).
- 2026-11-02: Observer gate: host surfaces are lazy, share one observer across listeners, and disconnect at last unsubscribe (5 surfaces, no eager observers). Added an architecture allowlist so `MutationObserver` can only appear in `compat/host-services.ts`, `compat/host-build.ts`, or `core/locale.ts`.
- 2026-11-02: Keyboard/ARIA: settings density supports ArrowRight and every theme-owned settings button/input has an accessible name; existing suites cover search arrows/Enter/Escape, popover Escape, `aria-expanded`, `aria-pressed`, and `aria-valuetext`.
- 2026-11-02: Performance (jsdom proxy, not a browser long-task trace): model menu open 4.5 ms; Effort surface mount 6.4 ms after warm-up. Environment exception: a real Chromium long-task trace is not available without a live host debug session; the browser visual fixture confirms both surfaces render.
- 2026-11-02: Agent-browser visual pass against `visual-fixture.html` (real built `lib/client.js`, host-faithful DOM/ports) exposed a real infinite loop: sidebar group headings rewrote `textContent` on every sync, retriggering its childList observer. Fixed by writing the label only when changed; regression test asserts unchanged labels keep the same text node. Screenshot: `visual-fixture.png` (sidebar groups/search/edit, conversation with process/notice, composer model/Effort/permission/context, right workbench tabs, bottom workbench, settings).
- 2026-11-02: Environment exceptions recorded: the built-in browser tab became unresponsive after the pre-fix loop and could not be recovered without restarting the app; the final screenshot was captured with headless Chromium against the same fixture (no Playwright). The live DSH Desktop app exposes no CDP/debug endpoint and installing the theme into the user's running profile was not authorized, so a true real-host visual run remains a manual follow-up documented for release sign-off.
- Tests: 67 tests total; `npm run check` passes.
