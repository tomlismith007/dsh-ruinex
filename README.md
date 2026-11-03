# dsh-deepclaude

DeepSeek-branded Claude-Code-style workbench layer for DSH Desktop. The theme adds a left-sidebar workbench, conversation chrome, a composer control surface, a themed right workbench, and a compact settings section without replacing host React nodes or taking over the host's plugin contracts.

Status: **v1 implemented**, with a real-host conversation/header pass for DSH Desktop `0.2.1-rc.5` on Windows. See [release notes](docs/release-notes.md), [requirements](docs/requirements.md), [ownership matrix](docs/ownership-matrix.md), [ADRs](docs/adr/), and the [v1 tickets](.scratch/dsh-deepclaude-v1/issues/).

## What v1 adds

- **Left sidebar** — search entry/palette, status grouping (pinned/needs input/working/idle, optional empty groups, workspace mode), and an edit-panels dialog. Host rows keep their order, ownership, and session behavior.
- **Conversation** — single-row session header, Claude-style reply typography and transcript width, user-message surface, code/table/quote styling, header utility/popover, process-summary chrome, tool/notice annotations, and a passive scroll-progress pill. The host still renders Markdown, code, tables, streaming, and actions.
- **Composer** — model picker with search/provider collapse/icon fallback, Effort slider, permission card, context ring, and attachment/question-card annotations. Missing host services leave the native seat visible.
- **Right workbench** — CSS/token styling for the host DockKit right sidebar, a file-workbench treatment for the real Better Sidebar editor (panel card, tab strip, path header, tree, Markdown/code reading surface, and a narrow-panel tree overlay), native Files/document-preview fallback styling, an availability marker, optional bottom-workbench styling when `dsh-better-sidebar` is present, and a browser entry only when the host publishes a browser kind.
- **Settings** — enable/disable, density, 18 feature toggles, accent/radius/optional UI font, zh/en theme-owned copy following `<html lang>`, persistence through the host config form, and read-only integration detection.

The theme publishes `data-dsh-deepclaude` and `data-dsc-theme` while active and removes all owned nodes/listeners/styles on teardown. It preserves `data-ds-dark-theme` and `color-scheme`.

## Install and activate

The package is a DSH client plugin. It exposes `lib/client.js` through the DSH module loader and declares its bundle patch in `cordis.patch.yml`; `package.json` pins `engines.dsh` to `0.2.1-rc.5`.

```sh
npm ci
npm run build
```

Install the built package into the DSH Desktop plugin profile you use, then enable `dsh-deepclaude` in the host. The client fiber injects only `slots`, `theme`, and `locale` so it activates after the host UI services exist; optional host services are probed per feature, and a missing optional service degrades to the stock host surface.

## Supported platforms

| Host | Tier | Notes |
| --- | --- | --- |
| DSH Desktop `0.2.1-rc.5` Windows | **Supported** | Verified frame class `mP3x-q_frame`; Windows rc.5 reuses the rc.3 prefix table 24/24. |
| DSH Desktop `0.2.1-rc.5` macOS | **Best-effort / unverified** | No macOS `app.asar` check in this environment; macOS rc.5 may lose hash-dependent layout styling. |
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
- Visual verification uses a real Chromium render of the host-faithful fixture ([visual-fixture.html](.scratch/dsh-deepclaude-v1/visual-fixture.html)); the repository has no Playwright dependency.

Current evidence (2026-11-03): 83 tests pass; client bundle 229,836 bytes; one observer per host-surface scope. The fixture exposed and verified a fix for a sidebar observer loop (headings no longer rewrite unchanged labels). A real DSH Desktop rc.5 window then verified the conversation header, 770px transcript, 14/20 prose, user bubble, fenced code banner, tables, message actions, and collapsed-right-panel guard from the built client bundle. The real Better Sidebar file editor was also verified in light and dark appearance at 1280×820, including the narrow-panel tree overlay.

## Known limits

- The conversation/header real-host pass was performed in DSH Desktop rc.5 at 1280×820 in light mode. The composer and settings surfaces are still verified against the host-faithful fixture; other right-workbench tabs (Git/Tasks/Terminal/Browser) remain fixture-verified. The Better Sidebar file workbench is verified in the real host in light and dark appearance.
- macOS rc.5 is unverified until its `app.asar` frame class and shell geometry are checked.
- Runtime DockKit attributes and composer-chain behavior are verified by the host-faithful harness, not by a live rc.5 session.
- The host renders conversation content; the theme does not provide a Markdown/message renderer.
- The Better Sidebar file-workbench treatment selects its editor by the plugin's stable semantic class suffixes (`editorHeader`, `explorerRow`, …) and the host's `data-dsh-native-tab-host`/`data-dsh-md-surface` hooks. A future rename degrades to the panel card and the stock editor; it does not break the editor.
- Feature toggles reinstall the selected feature set live; host-owned strings are never translated.
- Accessibility coverage is behavioral (roles, names, keyboard paths) rather than a full WCAG audit.

## Non-goals

No home layout, statistics/heatmap, pets, greetings, brand-skin switch, full settings center, custom Markdown renderer, custom file/terminal/browser engine, deep third-party DOM theming beyond the right file workbench, DSH Web support, or cost/balance/peak UI. No Anthropic fonts, Clawd art, or Sodium engine.

## License

MIT. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
