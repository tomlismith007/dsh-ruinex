# Ownership Matrix

Status: v1 implemented. Rows reflect the assembled feature set; see the [release notes](release-notes.md) and the [implementation log](archive/v1-implementation/IMPLEMENTATION_LOG.md). The original boundaries were recorded in [Boundary, ownership, and requirements clarifications](archive/architecture-package/issues/12-boundary-requirements-clarifications.md) (frozen); component tickets refined individual rows without changing the ownership tiers. The v1 behavior contract is [requirements.md](requirements.md); the hard trade-offs are recorded in [docs/adr](adr/).

## Scope layers

- **架构包 (architecture package)** — the completed Wayfinder deliverable: requirements, architecture, design system, compatibility contract, roadmap, and `src/` interface skeleton.
- **v1 实现 (v1 implementation)** — the implemented first workbench slice. The `v1?` column below refers to this layer.

## Ownership tiers

- **Host-owned** — the host renders and owns the surface; the theme may only apply CSS/tokens.
- **Theme-owned** — the theme owns a custom React component mounted in a host slot.
- **Host-slot extension** — the theme injects a small component into a host slot, but the host owns the surrounding surface.
- **Plugin-owned / integrated** — a third-party plugin owns the surface; the theme uses its public hooks/tokens and must not duplicate it.
- **Out of scope** — not part of v1.

## Compatibility tiers

- **Supported** — verified installed matrix: `dsh-better-sidebar` 0.28.2, `dsh-context` 0.79.0, `dshmarket` 1.66.44, `billion-context` 0.1.202, `@linxin666/dsh-client-ui-git-graph` 0.4.14, `@linxin666/dsh-client-ui-skill-explorer` 0.4.14, `@linxin666/dsh-client-ui-task-board` 0.4.8, `@michengai/dsh-skills-manager` 1.2.26, `@local/dsh-coding-preset`.
- **Best-effort** — other third-party plugins that use public slots/ports; coexistence is intended, pixel identity is not promised.
- **Unsupported** — custom message renderers, other themes, and plugins that replace host DOM or claim the same single-occupancy slots.
- **Removed from the matrix** — `dsh-cost-meter` was uninstalled by the user; v1 must not depend on it, and no cost/balance fallback is provided. The composer's model menu owns one narrow peak-rate badge ([ADR 0032](adr/0032-composer-rate-badges.md)).

## 1. Shell and left sidebar

| Surface | v1? | Owner | Data source | Fallback | Acceptance |
|---|---|---|---|---|---|
| App shell background, typography | yes | Host-owned | host tokens | stock | CSS/tokens only; no node moves |
| Windows caption row and column top fills | yes | Host-owned + theme geometry | `data-windows-titlebar`, window controls overlay, `[data-windows-menu]` | stock header | the columns paint through the caption row, the centre top-left radius is removed, and the divider stays continuous; no host node is reparented ([ADR 0028](adr/0028-windows-header-band.md)) |
| Workbench canvas fill | yes | Theme-owned | host `--dsw-specific-sidebar-fill` | the theme's own sidebar token | the page behind the transcript takes the sidebar's fill, so the two panes read as one surface; the Composer face and the right panel keep their own surfaces |
| Sidebar container and session rows | yes | Host-owned | sessions store / host DOM | stock | host row behavior and order remain |
| Sidebar navigation icons | yes | Host-owned + theme CSS | host icons | stock | `currentColor`/stroke styling only |
| Workspace/project grouping | yes | Host-owned | workspace store | stock | host order preserved |
| View options card | no | Host-owned | host menu | stock | not built in v1 |
| Search entry and search palette | yes | Theme-owned | host search/catalog services | host search | keyboard/ARIA; no result-state writes |
| Edit sidebar / panel visibility | yes | Theme-owned | host sidebar panels | host default | persists and is reversible |
| Brand row | yes | Host-owned | host | stock | no custom brand takeover |
| Account row and footer actions | yes | Host-owned + theme slot entry | host `sidebar.settings` store, optional `accountUi` profile and `theme` service | stock | one `sidebar.footer.action` entry keeps the foot as a flat, opaque, dual-theme bar on `--dsc-sidebar` with a 1px top hairline; the host row keeps its avatar, name, optional 11px contact subline (only when distinct from a non-empty label) and account menu (where feedback and sign-out remain safely accessible), while Remote, the sun/moon theme toggle, the optional desktop updater and the settings gear sit inline as uniform 28px icon buttons; the toggle follows `theme/change` and writes only through the host theme service; slot wrappers stay untouched and no cost/balance UI is added |
| Hover peek / collapsed rail | no | Host-owned + theme CSS | host | stock | later |
| Settings and Plugins entries | yes | Host-owned | host | stock | generic panel-list rendering |

## 2. Conversation

| Surface | v1? | Owner | Data source | Fallback | Acceptance |
|---|---|---|---|---|---|
| Message structure, Markdown, code, tables | yes | Host-owned | host DOM | stock | transcript typography over host nodes with SIL OFL host-served webfonts; prose scale and card surfaces follow the Claude-style reference ([ADR 0021](adr/0021-reply-surface-follows-claude-style.md), [ADR 0038](adr/0038-transcript-typography-and-process-hierarchy.md)); no custom renderer |
| Assistant message body | yes | Host-owned + theme CSS | host DOM | stock | typography only; no message-level border, radius, background or shadow; the host canvas shows through, while open step-group bodies, code, table, quote, tool and notice surfaces keep their local edges |
| Thinking row and detail | yes | Host-owned + theme disclosure adapter | `[data-variant="think"]` `data-state` / `data-expanded`, host disclosure | host default (collapsed) | the adapter presses the host's own disclosure: running opens, any other non-empty state closes; a reader's click or keypress in the current state wins; the detail is prose (no border, radius, fill or shadow); while the thought runs its body is capped at the reference window and follows its end, and the host gets the body back when the row settles or closes ([ADR 0022](adr/0022-running-thought-window.md)); the host keeps its height cap, scroll, font and colour; no scroll writes outside that window; turning the feature off restores the host card |
| Streaming, follow, auto-scroll | yes | Host-owned | host | stock | no custom scroll ownership; reduced motion respected; the theme only fades new text in |
| Header, title, actions | yes | Host-owned + theme caption geometry | host services, header slots, `navigator.windowControlsOverlay` | host default | append beside the host controls (utilities fallback); never replace or hide the native corner control; on Windows the existing title/action/utility wrappers are fixed into the caption row between the native menu and window buttons without changing parents, and a narrow window hands them back to the header ([ADR 0028](adr/0028-windows-header-band.md)); a blank session keeps the cluster on the trailing edge |
| Conversation/trajectory view tabs | yes | Host-owned + theme caption geometry | host tablist, window controls overlay | stock | on Windows the existing tab row is measured at the caption corridor's width (not its own content), so the host's fold shows as many views as fit; the visible pair of host children reads as one capsule, the title narrows before the strip does, and a corridor too narrow for the row returns it to the host header ([ADR 0034](adr/0034-view-tabs-budget-capsule.md)); web/macOS are CSS-only stock |
| Process fold and summary | yes | Host-slot extension | host DOM | theme default (folded); host wording while running | closes a settled group through the host's own activity button and appends a counted header line; the host's wording is marked, not rewritten; detailed tiers and answerless rounds stay open; no message rewrite |
| Tool-call rows and details | yes | Host-owned | host DOM | stock | the theme writes no selector inside a tool row: rows, titles, details, expanded bodies and inspectors are the host's own again, so grouping, labels, row compaction and detail affordances are not shipped ([ADR 0023](adr/0023-tool-rows-return-to-host.md)); a running row is opened and closed through the host's own disclosure, one press per phase, with the reader's choice winning ([ADR 0033](adr/0033-running-line-reads-the-call.md)); no tool data ownership |
| Plan/task notices | yes | Host/plugin-owned | host/plugin | stock | host rendering; no annotation observer |
| Reply signature mark | no | Not shipped (reference-only) | — | host turn tail only | the reference seats a decorative mark under the latest reply; this repo does not port that adapter, its rules or its starburst art |
| Turn clock, usage button, usage panel | yes | Host-owned | host `[data-clock]` / `[data-turn-usage-details]` | host chrome | restyled only; the host opens the panel |
| Running status line | yes | Host-owned + theme attributes | `[data-chat-running]`, host chat target | host row, theme words | the host row stays in place with its whale, words and live region; the theme sets the phrase and clock as attributes and the sheet collapses the host's own text, so no node is moved, cloned or appended ([ADR 0023](adr/0023-tool-rows-return-to-host.md)); the phrase names thinking, reply, or the call in flight read from the host chat target — the file a read/edit/write call names, the description a command declares — and a silent open turn carries the 暂未响应 badge ([ADR 0033](adr/0033-running-line-reads-the-call.md)); the clock reads the host's own duration; the port's star variant stays off |
| Changed-files summary | yes | Host-owned | `[data-changed-files]` | host summary | the host owns the card, its list and its chrome; the theme paints nothing around it |
| Transcript edge fade | yes | Theme-owned | scroll metrics | no fade | one observer; attributes cleared on teardown; the host stays the scroll owner |
| Transcript row skipping | yes | Theme-owned marks over host rows | `[data-chat-flow-kind]`, `data-chat-node-key` / `data-chat-flow-key`, `hidden`, `data-streaming`, scroller width | no skip (rows keep their layout) | a row is marked only after a real layout at the current width and carries its height as `contain-intrinsic-size: auto`; user rows, the round answer, hidden groups and streaming rows stay laid out; a moving column keeps its marks and relays once after the width stands still (140 ms); teardown restores every inline length ([ADR 0037](adr/0037-transcript-row-skip.md)) |
| Conversation width | yes | Host-owned | host clamp + both handles | stock | the host keeps its clamp and the user's drag; the Composer boxes measure `var(--dsh-chat-content-width, 770px)` so the input follows the column ([ADR 0021](adr/0021-reply-surface-follows-claude-style.md)) |
| Session info cards | no | Host/plugin-owned | host/plugin | hide | later |
| Empty, loading, error states | yes | Host-owned | host | stock | CSS only |

## 3. Composer

| Surface | v1? | Owner | Data source | Fallback | Acceptance |
|---|---|---|---|---|---|
| Composer card and inline variant | yes | Host-owned | host DOM | stock | CSS/tokens only |
| Model picker | yes | Theme-owned projection over host state | `modelDirectories` service; `modelDescriptions`, `quickProviders`, `modelOrder`, `modelOrderRows`, `modelHoverOpen` preferences | host picker | first level (official/account lead, quick providers, current-model row, More models), second level search, two-stage Escape, hover/click timing, listbox/dialog semantics, state reset on close/session switch, last-good catalog through re-enumeration, main-composer-only seat, third-party seat yield, external mount API; no duplicate selection state ([ADR 0031](adr/0031-two-level-model-picker.md)) |
| Model icons | yes | Theme-owned | `model-descriptions.json` brand rules and vendored lockups | name alone | a matching vendor lockup replaces its wordmark; a model no rule claims keeps its name alone |
| Model descriptions and order | yes | Theme-owned over host catalog | `model-descriptions.json`; ID/brand/catalog/custom preferences | host description; ID order | family → tier → host-description fallback, id then display-name matching, descriptions only in level 1, accessible custom-order editor |
| Composer model-rate badge | yes | Theme-owned over host-served catalog | `/api/dsh-deepclaude/peakrate`; shipped/cached catalog | no badge | current multiplier and next switch on both picker levels; unknown model/supplier or unavailable catalog shows nothing; no cost or balance ([ADR 0032](adr/0032-composer-rate-badges.md)) |
| Effort slider | yes | Theme-owned | host reasoning efforts | host control | keyboard; the reading's colour follows the rung, top rung = slider end; no > 50 ms long task target |
| Agent teamwork option (0.2.2+) | conditional | Host-owned state + theme menu | `agentTeam` / `modelSelection` projections; `remote.agentTeams` | native host menu | the custom model menu carries the same per-session switch, hides it for subagent sessions, asks before disabling after a model has run, and surfaces write failures |
| Permission card/menu | yes | Theme-owned | permission services/projection | host picker | risk labels and confirmation preserved |
| Context ring | yes | Theme-owned + host meter | `contextPressure` projection; host meter DOM | hide | matches host reading; both rings warm at 40/80% |
| Context breakdown panel | no | Host/plugin-owned | host/plugin | hide | no custom panel in v1 |
| Attachment rail and thumbnails | yes | Host-owned | host attachment state | stock | CSS only; no annotation observer or drag ownership |
| Interactive question card | yes | Host-owned + theme CSS | `[data-question-key]` + plan-review actions | host card | CSS only; no annotation observer or custom card in v1 |
| Send/stop and placeholder | yes | Host-owned | host | stock | CSS only |
| Hero menu, chips, workspace | yes | Host/plugin-owned | host/plugin | stock | preserve dock orders |
| Blank-session hero layout | yes | Theme-owned geometry | `[data-phase="hero"]`, `[data-composer-seat]`, `_composerHero`, `_heroWorkspaceRow` | host centring | the block takes the free height; greeting at the top, the Composer group on the bottom edge; the workspace row is measured against the card, so the chips share the Composer's column; no host node moves |
| Worktree chip | yes | Plugin-owned | plugin | host | preserve plugin behavior |
| Blank-session usage card | yes | Theme-owned card over a host-half fold | `GET /api/dsc-usage` snapshot ([ADR 0007](adr/0007-token-heatmap-host-fold.md)) | no card | two whole-history donuts (workspace top three + `其他`; input/output with cache excluded and reported separately), a 26-week heatmap, and a seven-day bar chart whose values appear at the bar top on hover or keyboard focus; totals, active days, streak and session count come from the same snapshot; a first-snapshot reveal sweeps the donuts, grows the bars, fades the heatmap in and counts every visible reading up from zero once, never replays on a poll, and reduced motion shows the settled card; the client half never reads a log |
| Usage seat (hero shell body) | yes | Theme-owned seat in a host container | `[class*="_composerHero"]` > `[class*="_body"]` | no seat | one seat reused across hero rebuilds, removed with the hero; the card never creates a second one |
| New-session draft memory | yes | Theme-owned store over the composer's own input surfaces | `[data-phase="hero"]`, `[data-conversation-session]`, `[data-composer-card]`, `[data-composer-input]`, the hero's hidden file input; IndexedDB `dsh-deepclaude.composer-memory` | no chip (host draft unchanged) | one chip offers the snapshot back only while the composer is untouched, replays text as a synthetic `paste` and files through the file input's own `change`, and never writes host state; TTL 7 d, 8 records/files, 64 KiB text, 10 MiB/file, 20 MiB/snapshot; toggle `composer-memory` ([ADR 0018](adr/0018-composer-draft-memory.md)) |
| Token/cost readout (host meter) | no | Host/plugin-owned | n/a | hide | no cost, balance or session billing UI; the picker's rate badge is the sole peak exception |
| Command/slash menu | yes | Host-owned | host | stock | CSS only |
| Voice waveform | no | Host/plugin-owned | n/a | hide | later |

## 4. Right workbench

| Surface | v1? | Owner | Data source | Fallback | Acceptance |
|---|---|---|---|---|---|
| Right sidebar DockKit shell | yes | Host-owned | host DockKit | stock | theme card frame, strip and tab chrome; no tab registration |
| Files, Git, Tasks, Terminal, Context tabs | yes | Host/plugin-owned | plugin/host | host native | theme only; no duplicate tabs |
| Right panel tiling, seams, maximize | yes | Theme-owned geometry over host `float`/`dock`, except the host Files set | `sidebarRight` port | native DockKit | theme supplies rectangles and chrome; host opens, closes and moves tabs ([ADR 0006](adr/0006-right-panel-geometry-layer.md)); a host-fullscreen panel covers the centre without the conversation or Composer painting through it; each active theme-owned pane keeps a working sidebar-collapse control ([ADR 0026](adr/0026-files-navigator-owns-coexistence.md)) |
| Files tree/content coexistence | yes | Host-owned on 0.2.2+; theme geometry on older hosts | preview `[data-files-navigator]`; panel `data-dsc-files-navigator` | theme-owned two-card layout | host mode floats no Files set, opens no Files tab, writes no host width or seam, and leaves the native strip/collapse control intact; below the host floor it paints the ADR 0029 theme-only narrow band without changing that host width; preview opens update in place and keep the tree available ([ADR 0026](adr/0026-files-navigator-owns-coexistence.md)) |
| Preview tree leading-edge control | yes | Host-owned state + theme CSS / Files-tab mark | `[data-files-navigator]`, `[data-files-navigator-toggle]`, `[data-textpreview-content]`, Files tab mark | native trailing-edge tree | the open `push`/`overlay` tree paints before the document in the same card and a file chosen from the Files page brings the tree up with it; the host's navigator mode is the condition, not the viewport, so a full-screen panel below 768 px keeps the leading tree ([ADR 0027](adr/0027-preview-tree-leading-edge.md), amendment); the Files tab's existing yellow mark is the only switch and forwards the host's own toggle, mirrors its state/name and returns focus after Escape; pointer and arrow keys preserve the leading-edge resize direction; no preview-only button, navigator adoption, filter or second open-state store |
| Pane chrome and pane menus | yes | Theme-owned | `data-dockkit-*` hooks | host controls | one chrome per pane; no host node replaced |
| Files page filter and tree toggle | yes | Theme-owned | 0.2.2 `[data-files-page]` header, 0.2.1 `[data-files-root]` row | host tree | applies only to the Files page, never the preview navigator; narrows rows in place; ancestors kept; reversible; header resolved above the page content, marked `[data-dsc-files-header]` |
| Files tree hierarchy guides | yes | Theme-owned drawing over host levels | `[data-files-entry="directory"] > ul` | no guide (host draws none) | one hairline per open level at the chevron's column; no reflow, no script, no host node replaced |
| Files tree collapse past its floor | host preview and theme mode | Host width at/above its floor + theme visual width below it + native open toggle | host navigator `aria-valuemin` / `aria-valuenow`, `--dsc-preview-tree-width`, `[data-files-navigator-toggle]`; older host `files:tree` seam + `[data-dsc-files-toggle]` | drag stops at the floor | on 0.2.2, a left pull continues from the host's 180 px floor to a 120 px theme floor, then 2 px below that floor plays the cover and presses the native toggle; the whole Files tab or its mark reopens at the last width ([ADR 0029](adr/0029-preview-tree-collapse-at-floor.md)); on older hosts the same detent hides the theme-owned tree and leaves no seam ([ADR 0008](adr/0008-files-tree-collapse-at-seam.md)) |
| Files tree takeover motion | host preview and theme mode | Theme-owned transition under a panel-written mark | `[data-dsc-preview-tree-motion]` on the host navigator; `[data-dsc-pane-motion]` on the older theme card | instant switch (host) | 280 ms width/opacity cover and reveal on the host preview navigator, with the whole Files tab reopening a closed tree ([ADR 0029](adr/0029-preview-tree-collapse-at-floor.md)); the older theme card keeps 200 ms on its strip and document offset ([ADR 0009](adr/0009-files-tree-takeover-motion.md)); both are off under reduced motion |
| Files tree row tooltip | yes | Theme-owned float over host rows | `[data-files-entry]` + `[data-files-root]` | no tooltip (host row has no title) | whole name and workspace-relative directory after a 400 ms rest; viewport-clamped, never takes the pointer, leaves on move/press/scroll/Escape; this repo's extension ([ADR 0016](adr/0016-files-tree-row-affordances.md)) |
| Files tree row menu | yes | Theme-owned menu over host rows | `[data-files-path]` + `FileActionsPort` | copy-only when the host publishes no `remote.session` | copy (absolute, relative, name), reveal, open (files only); zh/en copy follows the host language; keyboard walk and focus return; no host node replaced ([ADR 0016](adr/0016-files-tree-row-affordances.md)) |
| Right file workbench (Better Sidebar editor) | yes | Host/plugin-owned | host DOM + `data-files-*` / `data-textpreview` hooks | stock editor | panel card, path header, tree, Markdown/code surface are host-native; the theme styles only (ADR 0006); no behavior takeover |
| Pane pass scheduling | yes | Theme-owned coalescing of the layer's own passes | `compat/frame.ts` scheduler + a chrome signature per pane | one synchronous pass per event | a drag or a host resize runs at most one pass per frame; discrete work stays in its task; chrome is rebuilt only when the inputs it reads change, and the pass's queries are hoisted so a pass costs the same however many tabs are open ([ADR 0010](adr/0010-pane-pass-per-frame.md)) |
| Rendered Markdown in a document pane or the plan tab | yes | Host-owned | `[data-document-markdown]`, `[data-plan-preview]` | stock host presentation | host renders and styles Markdown; the theme injects no prose, code-card or table override, the reply code-card sheet is scoped to `[data-conversation-content]`, and code-block action buttons stay host-owned; the Markdown/source toggle stays host-owned |
| Browser tab | conditional | Host-owned | `sidebarRightTabs.get('browser')` | hide / system browser | no custom webview |
| Session info cards | no | Host/plugin-owned | host/plugin | hide | later |
| Panel resize | yes | Plugin/host-owned | plugin/host | native | the host owns the panel's width and its 1024/768/zero-room thresholds; the theme writes no width, transition or hysteresis, moves its panes in the host's frame, and paints no pane, seam or surface when the track has no room ([ADR 0036](adr/0036-right-panel-resize-follows-the-host.md)) |

## 5. Settings and global

| Surface | v1? | Owner | Data source | Fallback | Acceptance |
|---|---|---|---|---|---|
| Compact theme settings section | yes | Host-slot extension | `configForms` | host settings | no full settings center; the header carries the whole-plugin switch, then five feature headings (Sidebar, Conversation, Composer, Workbench, Data & privacy) over a flat label/control list; transparent surfaces, typography and 1px rules only; no cards, shadows, gradients, descriptions, subgroup headings, module counts, section rail, integration chips, host-status text or density control |
| Feature toggles | yes | Theme-owned | config schema | defaults | reversible without reload where possible; one reinstall per change; the sidebar account card has its own toggle |
| Root markers and token contract | yes | Theme-owned | constants | n/a | `data-dsh-deepclaude` + `data-dsc-theme` |
| Usage snapshot route (host half) | yes | Theme-owned host service | `sessionPersistence` + `connection.fetch` | no route, no card | exact `GET /api/dsc-usage`, `no-store`, wire version 2; a log is folded once per revision ([ADR 0007](adr/0007-token-heatmap-host-fold.md)) |
| Usage fold cache | yes | Theme-owned host service | harness home (`$DSH_HOME` or `~/.dsh`) `/cache/dsh-deepclaude/usage-v2.json` | fold on demand | per-session revision, consumed offset, usage and workspace; a warm start answers from cache with `pending: 0`, then refolds changed revisions; malformed or stale cache is ignored ([ADR 0007](adr/0007-token-heatmap-host-fold.md)) |
| Icon system | yes | Theme-owned | icon set | host icons | `currentColor`, fixed stroke |
| Toasts and host overlays | yes | Host-owned | host | stock | no z-index fights |

## 6. Out of scope for v1

- Home layout, statistics panels beyond the blank session's usage card (books, model and hour breakdowns), greetings.
- Brand skin switching; Claude/Anthropic fonts; Clawd art; Sodium engine.
- Context breakdown panel, Context page, cost, balance, and peak/off-peak UI outside the composer's model-rate badge.
- Full custom settings center.
- Custom Markdown/message renderer.
- Custom file tree, terminal, or browser engine.
- Deep DOM theming of third-party plugins beyond the right panel card, strip and pane chrome.
- DSH Web profile.
- Business implementation beyond the interface skeleton.
- Playwright fixtures; browser verification uses the agent browser.
