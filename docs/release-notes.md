# Release Notes — v1 (0.1.0)

Date: 2026-11-03. Host baseline: DSH Desktop `0.2.1-rc.5`. Status: v1 implemented and conversation/header real-host verified; Windows Supported, macOS Best-effort/unverified, DSH Web out of scope.

## Surfaces

- **Foundation** — activation lifecycle, `data-dsh-deepclaude` + `data-dsc-theme` root markers, `--dsc-*` tokens, host-build probe, unknown-build diagnostic, and a compact host settings section.
- **Left sidebar** — search entry/palette with query, type tabs, keyboard navigation, recent/empty states; status groups (pinned, needs input, working, idle), empty groups, workspace mode, and an edit-panels dialog with persisted visibility.
- **Conversation** — one-row session header with the native Conversation/Trajectory views, build-status utility, process-summary chrome, tool-call/plan/task-notice annotations, and a passive scroll-progress pill with reduced-motion support. Host message/Markdown/code/table rendering is untouched.
- **Conversation body** — Claude-style reply width and typography, user-message surface, code/table/quote treatment, quiet message actions, and a fixed transcript column aligned with the Composer.
- **Composer** — model picker (search, provider collapse, unknown-model icon fallback), Effort slider, permission card with risk labels, host-projected context ring, and attachment/question-card annotations. Every control restores the native host seat on teardown or when its service is missing.
- **Right workbench** — token styling for the host DockKit right sidebar and panes; a file-workbench treatment for the real Better Sidebar editor (floating card, tab strip, path header, compact tree, Markdown/code reading surface, and a tree overlay on narrow panels); native Files/document-preview fallback styling; availability fallback marker; optional bottom-workbench styling only when `dsh-better-sidebar` is present; browser entry only when the host publishes a browser kind.
- **Settings** — enable, density, 18 feature toggles with live reinstall, accent/radius/optional UI font, zh/en theme-owned copy that follows `<html lang>`, host config-form persistence, and automatic read-only integration detection.

## Quality evidence

- `npm run check` passes: typecheck, architecture boundaries, build, 83 tests, and the 1.5 MB bundle gate.
- Client bundle: 229,836 bytes.
- Observer scoping: each host surface creates at most one lazy `MutationObserver`, shared by its listeners and disconnected at the last unsubscribe. `MutationObserver` is restricted by the architecture check to the compat/core modules.
- Forbidden registrations: no `sidebarRightTabs.register`, tab, file-viewer, or `urlTarget` registration in source or the built bundle; no Playwright dependency.
- Keyboard/ARIA: search arrows/Enter/Escape, popover Escape, switches, radio groups with arrow keys, `aria-expanded`/`aria-pressed`/`aria-valuetext`, and accessible names for all theme-owned settings controls.
- Compatibility smoke: supported Windows frame, host nodes preserved, no duplicate Files/Browser/Terminal/Context/fee UI, and documented fallbacks for absent better-sidebar, right sidebar/tabs, browser kind, unknown build, and explicit Web.
- Visual checklist: sidebar, conversation, composer, right workbench, bottom workbench, and settings rendered from the real built bundle in a host-faithful Chromium fixture (`visual-fixture.png`). The fixture exposed and verified a fix for a sidebar observer loop.

## Real-host verification (2026-11-03)

- The built package was loaded from the real `desktop` profile in DSH Desktop rc.5 (Windows, 1280×820, light mode) after a full process restart.
- Verified from the real host DOM: the session header renders as one row; the native Conversation and Trajectory tabs stay visible; the transcript and Composer both measure 770px; assistant prose uses 14px/20px; inline code, fenced-code banner, tables, the user bubble, and the assistant action row all receive the theme treatment.
- Fixed the selector mismatch that kept the transcript treatment from applying: rc.5 renders assistant Markdown as `_markdown_1ypvv_5` without `data-markdown-variant`. The theme now targets the real class and excludes reasoning/tool Markdown by group.
- Fixed the collapsed right sidebar covering the transcript: the host keeps its push panel mounted while the column is collapsed, so the theme now hides only the `aria-hidden` panel inside the collapsed state.
- The header now reserves enough width for the two core views and lets the host move plugin views into its More menu; the narrow fallback collapses to one tab rather than overflowing.
- The real Better Sidebar file editor was opened through its Files tab at 1280×820. The theme card, active file tab, path header, preview/edit segmented control, compact tree, Markdown headings/code/quotes/tables, and the narrow-panel tree overlay were verified against the live DOM in both light and dark appearance. The overlay keeps the document at full width instead of squeezing it beside a 240px tree.

## Known limits and exceptions

- The real-host pass covers the conversation and header in light mode at 1280×820, plus the Better Sidebar file workbench in light and dark appearance. Composer and settings still use the host-faithful fixture; other right-workbench tabs (Git/Tasks/Terminal/Browser) remain fixture-verified.
- The file-workbench pass covers the Better Sidebar editor in light and dark appearance. The host's own Files tab/document preview fallback is styled from its public data hooks but was not the active editor in this profile.
- Better Sidebar's CSS-module class hash prefix is not part of the contract; the theme selects the stable semantic suffixes and degrades to the stock editor if a future release renames them.
- macOS rc.5 is unverified; no `app.asar` prefix/shell check was possible.
- Runtime DockKit attributes and composer-chain behavior are harness-verified, not live-rc.5-verified.
- Accessibility coverage is behavioral, not a full WCAG audit.
- Feature toggles can leave the stock host seat visible when a service is absent; this is the documented fallback, not a failure.

## Non-goals

No home layout, statistics/heatmap, pets, greetings, brand-skin switching, full settings center, custom Markdown/message renderer, custom file/terminal/browser engine, deep third-party DOM theming, DSH Web support, or cost/balance/peak UI. `dsh-cost-meter` is uninstalled and unsupported. No Anthropic fonts, Clawd art, or Sodium engine.

## Sign-off

The v1 hard gates pass, and the conversation/header real-host pass is complete for Windows rc.5. Release is signed off as a **Windows rc.5 release candidate**; macOS remains Best-effort/unverified and DSH Web is out of scope.
