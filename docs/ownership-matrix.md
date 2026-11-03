# Ownership Matrix

Status: v1 implemented. Rows reflect the assembled feature set; see the [release notes](release-notes.md) and the [implementation log](../.scratch/dsh-deepclaude-v1/IMPLEMENTATION_LOG.md). The original boundaries came from [Boundary, ownership, and requirements clarifications](../.scratch/deepseek-workbench/issues/12-boundary-requirements-clarifications.md); component tickets refined individual rows without changing the ownership tiers. The v1 behavior contract is [requirements.md](requirements.md); the hard trade-offs are recorded in [docs/adr](adr/).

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
- **Removed from the matrix** — `dsh-cost-meter` was uninstalled by the user; v1 must not depend on it, and no cost/balance/peak fallback is provided.

## 1. Shell and left sidebar

| Surface | v1? | Owner | Data source | Fallback | Acceptance |
|---|---|---|---|---|---|
| App shell background, typography | yes | Host-owned | host tokens | stock | CSS/tokens only; no node moves |
| Sidebar container and session rows | yes | Host-owned | sessions store / host DOM | stock | host row behavior and order remain |
| Sidebar navigation icons | yes | Host-owned + theme CSS | host icons | stock | `currentColor`/stroke styling only |
| Status groups, pinned, empty groups | conditional | Host-slot extension | sessions store | host order | grouping is reversible; no session state writes |
| Workspace/project grouping | yes | Host-owned | workspace store | stock | host order preserved |
| View options card | no | Host-owned | host menu | stock | not built in v1 |
| Search entry and search palette | yes | Theme-owned | host search/catalog services | host search | keyboard/ARIA; no result-state writes |
| Edit sidebar / panel visibility | yes | Theme-owned | host sidebar panels | host default | persists and is reversible |
| Brand row | yes | Host-owned | host | stock | no custom brand takeover |
| Account row and footer actions | yes | Host-owned | host | stock | preserve slot wrappers; no cost/balance UI |
| Hover peek / collapsed rail | no | Host-owned + theme CSS | host | stock | later |
| Settings and Plugins entries | yes | Host-owned | host | stock | generic panel-list rendering |

## 2. Conversation

| Surface | v1? | Owner | Data source | Fallback | Acceptance |
|---|---|---|---|---|---|
| Message structure, Markdown, code, tables | yes | Host-owned | host DOM | stock | CSS/tokens only; no custom renderer |
| Streaming, follow, auto-scroll | yes | Host-owned | host | stock | no custom scroll ownership; reduced motion respected |
| Header, title, actions | yes | Host-slot extension | host services | host default | append to utilities; no corner takeover |
| Conversation/trajectory view tabs | yes | Host-owned | host | stock | CSS only |
| Process fold and summary | yes | Host-slot extension | host DOM | host default | no message rewrite |
| Tool-call outer chrome | yes | Host-owned + theme CSS | host DOM | stock | no tool data ownership |
| Plan/task notices | yes | Host/plugin-owned | host/plugin | stock | CSS only |
| Scroll pill | yes | Theme-owned | scroll containers | native scrollbar | one observer; cleanup on unmount |
| Conversation width | yes | Host-owned | host tokens | stock | tokens only |
| Session info cards | no | Host/plugin-owned | host/plugin | hide | later |
| Empty, loading, error states | yes | Host-owned | host | stock | CSS only |

## 3. Composer

| Surface | v1? | Owner | Data source | Fallback | Acceptance |
|---|---|---|---|---|---|
| Composer card and inline variant | yes | Host-owned | host DOM | stock | CSS/tokens only |
| Model picker | yes | Theme-owned | `modelDirectories` service | host picker | search, keyboard, no duplicate selection state |
| Model icons | yes | Theme-owned | model IDs | text label | fallback icon when unknown |
| Effort slider | yes | Theme-owned | host reasoning efforts | host control | keyboard; no > 50 ms long task target |
| Permission card/menu | yes | Theme-owned | permission services/projection | host picker | risk labels and confirmation preserved |
| Context ring | yes | Theme-owned | `contextPressure` projection | hide | matches host reading |
| Context breakdown panel | no | Host/plugin-owned | host/plugin | hide | no custom panel in v1 |
| Attachment rail and thumbnails | yes | Host-owned | host attachment state | stock | CSS only; no drag ownership |
| Interactive question card | yes | Host-owned + theme CSS | `[data-question-key]` + plan-review actions | host card | no custom card in v1 |
| Send/stop and placeholder | yes | Host-owned | host | stock | CSS only |
| Hero menu, chips, workspace | yes | Host/plugin-owned | host/plugin | stock | preserve dock orders |
| Worktree chip | yes | Plugin-owned | plugin | host | preserve plugin behavior |
| Token/cost readout | no | Host/plugin-owned | n/a | hide | no cost UI in v1 |
| Command/slash menu | yes | Host-owned | host | stock | CSS only |
| Voice waveform | no | Host/plugin-owned | n/a | hide | later |

## 4. Right workbench

| Surface | v1? | Owner | Data source | Fallback | Acceptance |
|---|---|---|---|---|---|
| Right sidebar DockKit shell | yes | Host-owned | host DockKit | stock | theme CSS/tokens; no tab registration |
| Files, Git, Tasks, Terminal, Context tabs | yes | Host/plugin-owned | plugin/host | host native | theme only; no duplicate tabs |
| Right file workbench (Better Sidebar editor) | yes | Plugin-owned (`dsh-better-sidebar`) + theme CSS | plugin DOM hooks + `--dsc-*` tokens | stock editor | panel card, path header, tree, Markdown/code surface; no behavior takeover |
| Bottom workbench | conditional | Plugin-owned (`dsh-better-sidebar`) | plugin hooks | no bottom shell | only when the plugin is present |
| Browser tab | conditional | Host-owned | `sidebarRightTabs.get('browser')` | hide / system browser | no custom webview |
| Drag, dual-column, float, zoom | yes | Plugin/host-owned | plugin/host | native | theme does not own geometry |
| Scroll pill | yes | Theme-owned | scroll containers | native scrollbar | one observer; cleanup |
| Session info cards | no | Host/plugin-owned | host/plugin | hide | later |
| Panel resize | yes | Plugin/host-owned | plugin/host | native | CSS only |

## 5. Settings and global

| Surface | v1? | Owner | Data source | Fallback | Acceptance |
|---|---|---|---|---|---|
| Compact theme settings section | yes | Host-slot extension | `configForms` | host settings | no full settings center |
| Feature toggles | yes | Theme-owned | config schema | defaults | reversible without reload where possible |
| Density, accent, radius, optional font | yes | Theme-owned | `--dsc-*` tokens | DeepSeek defaults | host light/dark still follows |
| Root markers and token contract | yes | Theme-owned | constants | n/a | `data-dsh-deepclaude` + `data-dsc-theme` |
| Icon system | yes | Theme-owned | icon set | host icons | `currentColor`, fixed stroke |
| Toasts and host overlays | yes | Host-owned | host | stock | no z-index fights |

## 6. Out of scope for v1

- Home layout, statistics/heatmap, pets, greetings.
- Brand skin switching; Claude/Anthropic fonts; Clawd art; Sodium engine.
- Context breakdown panel, Context page, cost, balance, peak/off-peak UI.
- Full custom settings center.
- Custom Markdown/message renderer.
- Custom file tree, terminal, or browser engine.
- Deep DOM theming of third-party plugins beyond the right file workbench.
- DSH Web profile.
- Business implementation beyond the interface skeleton.
- Playwright fixtures; browser verification uses the agent browser.
