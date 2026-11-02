# Release Notes — v1 (0.1.0)

Date: 2026-11-02. Host baseline: DSH Desktop `0.2.1-rc.5`. Status: v1 implemented; Windows Supported, macOS Best-effort/unverified, DSH Web out of scope.

## Surfaces

- **Foundation** — activation lifecycle, `data-dsh-deepclaude` + `data-dsc-theme` root markers, `--dsc-*` tokens, host-build probe, unknown-build diagnostic, and a compact host settings section.
- **Left sidebar** — search entry/palette with query, type tabs, keyboard navigation, recent/empty states; status groups (pinned, needs input, working, idle), empty groups, workspace mode, and an edit-panels dialog with persisted visibility.
- **Conversation** — header utility with build-status popover; process-summary chrome; tool-call/plan/task-notice annotations; passive scroll-progress pill with reduced-motion support. Host message/Markdown/code/table rendering is untouched.
- **Composer** — model picker (search, provider collapse, unknown-model icon fallback), Effort slider, permission card with risk labels, host-projected context ring, and attachment/question-card annotations. Every control restores the native host seat on teardown or when its service is missing.
- **Right workbench** — token styling for the host DockKit right sidebar and panes; availability fallback marker; optional bottom-workbench styling only when `dsh-better-sidebar` is present; browser entry only when the host publishes a browser kind.
- **Settings** — enable, density, 16 feature toggles with live reinstall, accent/radius/optional UI font, zh/en theme-owned copy that follows `<html lang>`, host config-form persistence, and automatic read-only integration detection.

## Quality evidence

- `npm run check` passes: typecheck, architecture boundaries, build, 67 tests, and the 1.5 MB bundle gate.
- Client bundle: 114,436 bytes.
- Model-menu open: 4.5 ms; Effort surface mount: 6.4 ms (jsdom proxy, warm interaction; not a browser long-task trace).
- Observer scoping: each host surface creates at most one lazy `MutationObserver`, shared by its listeners and disconnected at the last unsubscribe. `MutationObserver` is restricted by the architecture check to the compat/core modules.
- Forbidden registrations: no `sidebarRightTabs.register`, tab, file-viewer, or `urlTarget` registration in source or the built bundle; no Playwright dependency.
- Keyboard/ARIA: search arrows/Enter/Escape, popover Escape, switches, radio groups with arrow keys, `aria-expanded`/`aria-pressed`/`aria-valuetext`, and accessible names for all theme-owned settings controls.
- Compatibility smoke: supported Windows frame, host nodes preserved, no duplicate Files/Browser/Terminal/Context/fee UI, and documented fallbacks for absent better-sidebar, right sidebar/tabs, browser kind, unknown build, and explicit Web.
- Visual checklist: sidebar, conversation, composer, right workbench, bottom workbench, and settings rendered from the real built bundle in a host-faithful Chromium fixture (`visual-fixture.png`). The fixture exposed and verified a fix for a sidebar observer loop.

## Known limits and exceptions

- The final visual capture used headless Chromium against the host-faithful fixture. The built-in browser tab became unresponsive after the pre-fix observer loop, and the live DSH Desktop app exposes no CDP/debug endpoint. Installing the theme into the user's running profile was not authorized, so a true real-host visual pass remains a manual follow-up.
- macOS rc.5 is unverified; no `app.asar` prefix/shell check was possible.
- Runtime DockKit attributes and composer-chain behavior are harness-verified, not live-rc.5-verified.
- Accessibility coverage is behavioral, not a full WCAG audit.
- Feature toggles can leave the stock host seat visible when a service is absent; this is the documented fallback, not a failure.

## Non-goals

No home layout, statistics/heatmap, pets, greetings, brand-skin switching, full settings center, custom Markdown/message renderer, custom file/terminal/browser engine, deep third-party DOM theming, DSH Web support, or cost/balance/peak UI. `dsh-cost-meter` is uninstalled and unsupported. No Anthropic fonts, Clawd art, or Sodium engine.

## Sign-off

The v1 hard gates pass except the real-host visual run, which is explicitly recorded as an environment exception above. Release is signed off as a **Windows rc.5 release candidate**; macOS remains Best-effort/unverified and DSH Web is out of scope.
