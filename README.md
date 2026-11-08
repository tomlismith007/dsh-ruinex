# dsh-deepclaude

DeepSeek-branded Claude-Code-style workbench layer for DSH Desktop. The theme adds a left-sidebar workbench, conversation chrome, a composer control surface with a small mascot, a themed right workbench, and a compact settings section without replacing host React nodes or taking over the host's plugin contracts.

Status: **v1 implemented**, plus the post-v1 **composer mascot** and **new-session draft memory**, with a real-host conversation/header pass for DSH Desktop on Windows (`0.2.1-rc.5`, and `0.2.2-rc.1`, which keeps the same frame class and prefix table). See the [documentation map](docs/README.md), [release notes](docs/release-notes.md), [requirements](docs/requirements.md), [ownership matrix](docs/ownership-matrix.md), [ADRs](docs/adr/), and the [archived v1 tickets](docs/archive/v1-implementation/issues/).

## What v1 adds

- **Left sidebar** — search entry/palette, status grouping (pinned/needs input/working/idle, optional empty groups, workspace mode), and an edit-panels dialog. Host rows keep their order, ownership, and session behavior.
- **Conversation** — single-row session header, Claude-style reply typography and transcript width, user-message surface, code/table/quote styling, header utility/popover, process-summary chrome, tool/notice annotations, and a passive scroll-progress pill. The host still renders Markdown, code, tables, streaming, and actions.
- **Composer** — model picker with search/provider collapse/icon fallback, Effort slider, permission card, context ring, and attachment/question-card annotations. Missing host services leave the native seat visible.
- **Composer mascot** (post-v1) — a small whale standing on the top-right edge of the Composer card that follows the session level (idle, thinking, working), sleeps after a quiet minute, and shows a 4.8 s error reaction when a turn or tool call fails. The five source GIFs in [docs/gifs](docs/gifs/README.md) are converted at build time into content-addressed animated WebP clips plus still PNG fallbacks; the client asks the DSH package asset route for them with `require.asset`. The 96×104 seat is right-aligned above the card with a 4 px overlap, follows the composer while the shell's sidebar/right-panel tracks move it, stays visible when the window narrows or the right panel opens, and shows a still frame under reduced motion. It reads host signals only and never writes to the composer or transcript.
- **Usage card** — a blank-session token card under the greeting: whole-history workspace and input/output donuts, a 26-week daily heatmap, and a seven-day bar chart. The host half folds stored sessions, caches per-session folds for a warm restart, and serves one v2 snapshot on `GET /api/dsc-usage`. The first snapshot draws the card in: the donuts sweep from 12 o'clock, the seven bars grow from the baseline, the heatmap weeks fade in, and every visible reading counts up from zero; later polls land on new values without replaying, and reduced motion shows the settled card.
- **Composer draft memory** (post-v1) — on the New Session page, text and pasted files are snapshotted under the host's own session id; coming back to a different blank session offers the newest snapshot through one chip instead of an empty composer. Restoring replays through the composer's own input surfaces (synthetic `paste` for text, the hidden file input's `change` for files) and never writes host state; snapshots live in the theme's own IndexedDB with a 7-day TTL and size caps, are removed when the first prompt is accepted or discarded, and can be cleared from Settings → Remembered drafts ([ADR 0018](docs/adr/0018-composer-draft-memory.md)).
- **Right workbench** — CSS/token styling for the host DockKit right sidebar, a file-workbench treatment for the real Better Sidebar editor (panel card, tab strip, path header, tree, Markdown/code reading surface, and a narrow-panel tree overlay), native Files/document-preview fallback styling, an availability marker, optional bottom-workbench styling when `dsh-better-sidebar` is present, and a browser entry only when the host publishes a browser kind.
- **Settings** — enable/disable, density, 22 feature toggles with grouped capsule switches, zh/en theme-owned copy following `<html lang>`, persistence through the host config form, and read-only integration detection.

The theme publishes `data-dsh-deepclaude` and `data-dsc-theme` while active and removes all owned nodes/listeners/styles on teardown. It preserves `data-ds-dark-theme` and `color-scheme`.

## Install and activate

The package is published to npm as `dsh-deepclaude`. Fully quit DSH Desktop,
including the Windows tray process, and install it with the app's own CLI:

```sh
dsh plugin --profile desktop add dsh-deepclaude
```

If the `dsh` command is not registered, run the same command through the
installed application's `resources/runtime/cli/bin/dsh` launcher
(`dsh.cmd` on Windows). Reopen DSH Desktop after installation. Update and
remove with the same profile:

```sh
dsh plugin --profile desktop add dsh-deepclaude@latest
dsh plugin --profile desktop remove dsh-deepclaude
```

The package exposes `lib/client.js` through the DSH module loader and declares
its bundle patch in `cordis.patch.yml`; `package.json` declares `engines.dsh`
as `>=0.2.1-rc.5 <0.3.0-0`, so a patch release in the 0.2 line loads while a
build whose frame the probe does not recognise still degrades to token-only.
The mascot's WebP and PNG files are package assets under
`lib/assets/mascot/`; the DSH client asset route serves them, so a host whose
loader has no `require.asset` keeps the composer without the mascot.

For local development, build from this checkout and link it into the profile:

```sh
npm ci
npm run build
dsh plugin --profile desktop add "D:/dsh-deepclaude"
```

The client fiber injects only `slots`, `theme`, and `locale` so it activates
after the host UI services exist; optional host services are probed per
feature, and a missing optional service degrades to the stock host surface.

## Supported platforms

| Host | Tier | Notes |
| --- | --- | --- |
| DSH Desktop `0.2.2-rc.1` Windows | **Supported** | Verified frame class `mP3x-q_frame`; all 24 Windows prefix values are unchanged from rc.5. |
| DSH Desktop `0.2.1-rc.5` Windows | **Supported** | Verified frame class `mP3x-q_frame`; Windows rc.5 reuses the rc.3 prefix table 24/24. |
| DSH Desktop `0.2.1-rc.5` / `0.2.2-rc.1` macOS | **Best-effort / unverified** | No macOS `app.asar` check in this environment; hash-dependent layout styling may miss. |
| DSH Web | **Out of scope** | An explicit `web` platform never claims desktop support, even on a frame-class collision. |
| Unknown desktop build | **Degraded** | Token-only styling plus the diagnostic `data-dsc-host-diagnostic`; host slots remain untouched. |

## Plugin compatibility

**Supported** (verified installed matrix): `dsh-better-sidebar` 0.28.2, `dsh-context` 0.79.0, `dshmarket` 1.66.44, `billion-context` 0.1.202, `@linxin666/dsh-client-ui-git-graph` 0.4.14, `@linxin666/dsh-client-ui-skill-explorer` 0.4.14, `@linxin666/dsh-client-ui-task-board` 0.4.8, `@michengai/dsh-skills-manager` 1.2.26, `@local/dsh-coding-preset`.

**Best-effort**: other public-slot/port plugins. **Unsupported**: custom renderers, other themes, DOM replacers, and plugins claiming the same single-occupancy slots. Compatibility means coexistence without hidden behavior changes, not pixel identity.

**Removed**: `dsh-cost-meter` is uninstalled and is not a dependency. v1 provides no cost, balance, or peak UI and no fallback for it.

The theme never registers tabs, file viewers, or external-link `urlTarget`s, and never moves host nodes. `dsh-better-sidebar` owns only the bottom workbench; when it is absent no bottom shell is rendered. The host DockKit owns the right sidebar; when `sidebarRight`/`sidebarRightTabs` are absent the theme marks the fallback and adds no entries. The browser entry appears only when the host publishes a browser kind.

## Development and quality gates

```sh
npm ci
npm run check   # typecheck → architecture → build → tests → bundle
```

- `npm test` — `node:test` suites at the activation seam with a host-faithful harness.
- `npm run check:architecture` — layer boundaries, no literal colors outside the token source, forbidden tab/file-viewer/`urlTarget` registration, and `MutationObserver` restricted to scoped compat/core modules.
- `npm run check:bundle` — client bundle budget of 1.5 MB.
- Architecture-boundary and bundle checks are also covered from the built `lib/client.js`.
- Visual verification uses a real Chromium render of the host-faithful fixture ([visual-fixture.html](docs/evidence/fixtures/visual-fixture.html)); the repository has no Playwright dependency.

Current evidence (2026-11-06): 231 tests pass; client bundle 734,889 bytes; mascot assets 815,900 bytes across five states; one observer per host-surface scope. The mascot seat now follows the composer's column and the shell frame's panel-track attributes, so a sidebar toggle re-measures it instead of leaving it behind; a host-shaped headless-Chrome page that toggles the frame's `grid-template-columns` reads 0 px of drift on open and on close, against 141 px each way from the previous bundle. The mascot was read in the live `0.2.2-rc.1` Desktop window: at 2576×1544 the 96×104 working clip sat right-aligned on the Composer card's top edge with the right panel open, and at 1024×911 it stayed there while the sidebar collapsed to a drawer. The fixture exposed and verified a fix for a sidebar observer loop (headings no longer rewrite unchanged labels). A real DSH Desktop rc.5 window verified the conversation header, 770px transcript, 14/20 prose, user bubble, fenced code banner, tables, message actions, and collapsed-right-panel guard from the built client bundle. The usage card's host half was timed against the real store at 6.5 s cold and 1 ms warm from a 10.4 KB fold cache, and a Desktop-shaped host (no `DSH_HOME` in its environment) answers in 18 ms from that cache. The real Better Sidebar file editor was also verified in light and dark appearance at 1280×820, including the narrow-panel tree overlay. On 2026-11-05 the `0.2.2-rc.1` Windows `app.asar` was re-checked against the same table: the frame class and all 24 prefix values are unchanged. The usage card's readings now count up with its first-snapshot reveal; `tests/usage-reveal.test.ts` covers the frame clock, the shared loop, reduced motion and the no-replay path.

## Known limits

- The conversation/header real-host pass was performed in DSH Desktop rc.5 at 1280×820 in light mode. The composer and settings surfaces are still verified against the host-faithful fixture; other right-workbench tabs (Git/Tasks/Terminal/Browser) remain fixture-verified. The Better Sidebar file workbench is verified in the real host in light and dark appearance.
- macOS is unverified for `0.2.1-rc.5` and `0.2.2-rc.1` until its `app.asar` frame class and shell geometry are checked.
- Runtime DockKit attributes and composer-chain behavior are verified by the host-faithful harness, not by a live rc.5 session.
- The host renders conversation content; the theme does not provide a Markdown/message renderer.
- The Better Sidebar file-workbench treatment selects its editor by the plugin's stable semantic class suffixes (`editorHeader`, `explorerRow`, …) and the host's `data-dsh-native-tab-host`/`data-dsh-md-surface` hooks. A future rename degrades to the panel card and the stock editor; it does not break the editor.
- Feature toggles reinstall the selected feature set live; host-owned strings are never translated.
- The mascot was verified in the live `0.2.2-rc.1` Desktop window at 2576×1544 and 1024×911. Its 96×104 seat uses the live `[data-composer-card]` geometry, right-aligned above the card with a 4 px overlap; it follows the composer when a side panel opens or closes, stays visible when the window narrows or the right panel opens, and hides only when there is no vertical room above the card. It is off when the loader has no `require.asset` or the host publishes none of `uiSession`/`sessions`/`uiConversation`.
- Accessibility coverage is behavioral (roles, names, keyboard paths) rather than a full WCAG audit.

## Non-goals

No home layout, statistics panels beyond the blank session's usage card (books, model or hour breakdowns), greetings, brand-skin switch, full settings center, custom Markdown renderer, custom file/terminal/browser engine, deep third-party DOM theming beyond the right file workbench, DSH Web support, or cost/balance/peak UI. No Anthropic fonts, Clawd art, or Sodium engine.

## License

MIT. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
