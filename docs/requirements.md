# Requirements — v1 (implemented)

Status: implemented and verified by the v1 ticket series; see [release notes](release-notes.md). Scope and boundaries come from [Boundary, ownership, and requirements clarifications](../.scratch/deepseek-workbench/issues/12-boundary-requirements-clarifications.md); component-level details are refined by tickets 04–08. This is an engineering requirements spec, not a product PRD.

Related decisions: [React-first hybrid](adr/0001-react-first-hybrid.md), [host/plugin boundary](adr/0002-host-plugin-boundary.md), [host build compatibility](adr/0003-host-build-compatibility.md), [scope and fallback policy](adr/0004-scope-and-fallback-policy.md), [DeepSeek token contract](adr/0005-deepseek-token-contract.md). Implementation-facing synthesis: [spec.md](../.scratch/deepseek-workbench/spec.md).

## 1. Purpose

Build `dsh-deepclaude`, a DeepSeek-branded DSH Desktop theme plugin that adds a Claude-Code-style workbench layer without replacing host UI or breaking third-party plugins. The first implementation slice ("v1 实现") covers the left sidebar, conversation, composer core, and right dual workbench. This document defines what v1 must do; the architecture package also includes architecture, design-system, compatibility, roadmap, and interface-skeleton documents.

## 2. Scope layers

- **架构包** — the completed planning deliverable: requirements, architecture, design system, compatibility contract, roadmap, and the `src/` interface skeleton.
- **v1 实现** — the implemented workbench slice described here and recorded in the [release notes](release-notes.md).

The `v1?` column in [ownership-matrix.md](ownership-matrix.md) refers to the implementation layer.

## 3. Goals and non-goals

### Goals

- Preserve the host's behavior, data, and third-party plugin contracts while adding a coherent DeepSeek-branded visual layer.
- Use host slots and services first; use DOM compat only where no public surface exists.
- Make the workbench feel like one product: sidebar, conversation, composer, and right workbench share tokens, density, motion, and keyboard behavior.
- Keep the theme survivable across host upgrades through a supported-build table, probes, and graceful degradation.
- Give implementers a decision-complete spec: every v1 surface has an owner, data source, fallback, and acceptance criterion.

### Non-goals

- Brand skin switching between Claude and DeepSeek.
- Home layout, statistics, heatmap, pets, or greetings.
- A full custom settings center.
- A custom Markdown/message renderer.
- A custom file-tree, terminal, or browser engine.
- Deep DOM theming of third-party plugins.
- DSH Web support.
- Business implementation beyond the interface skeleton in this effort.

## 4. Personas and jobs

- **DSH power user** — works in long coding sessions; switches sessions, searches history, reads Markdown/code/tables, reviews process and tool calls, and needs a fast composer.
- **Plugin-heavy user** — has `dsh-better-sidebar`, `dsh-context`, `dshmarket`, task/skill plugins, and expects them to keep working.
- **Maintainer / coding agent** — implements the spec and needs explicit boundaries, fallbacks, and quality gates.

## 5. v1 surfaces and user stories

### 5.1 Left sidebar

- As a user, I can see and switch sessions, use search, group sessions, and edit which panels appear.
- As a user, I can use the sidebar without losing host session actions, context menus, or plugin entries.

Acceptance criteria:

- Given the sidebar is visible, when I use session rows and menus, host behavior and ordering remain intact.
- Given search is opened, when I type and use arrow/Enter/Esc, results filter and open without writing session state; when host search is unavailable, the theme falls back to the host entry.
- Given I edit sidebar panels, when I save, the choice persists and can be reversed.
- Given status grouping is enabled, when sessions change state, grouping is reversible and does not write session state.
- Given a third-party panel row is present, when the sidebar renders, it appears in host order without hardcoded panel lists.

### 5.2 Conversation

- As a user, I can read Markdown, code, tables, streaming responses, process rows, tool calls, and plan/task notices with DeepSeek styling.
- As a user, I can use the conversation header and view tabs without losing host navigation.

Acceptance criteria:

- Given a message contains Markdown/code/tables, when rendered, the host structure is unchanged and only tokens/CSS apply.
- Given an answer streams, when text arrives, the host owns follow/scroll; the theme does not introduce a second scroll owner.
- Given the header is visible, when I use title/actions/utilities, host actions work; theme additions append to slots and do not take the corner.
- Given a process group or tool call is shown, when I expand/collapse it, host data remains authoritative; the theme only adds chrome.
- Given reduced motion, when animations would run, they respect the system preference.

### 5.3 Composer

- As a user, I can pick a model, search models, set Effort, choose permissions, see the context ring, attach files, and answer host question cards.
- As a user, I can use the composer without losing host shortcuts or the host's send/stop behavior.

Acceptance criteria:

- Given a model picker is opened, when I search/select, the host selection updates; when `modelDirectories` is absent, the host picker remains usable.
- Given Effort is available, when I use keyboard/pointer, the host effort updates; the control has an accessible name and reduced-motion behavior.
- Given a permission card is opened, when I choose a level, risk labels and confirmation remain; when the host service is absent, the host picker remains.
- Given the context ring is shown, when context changes, the reading matches the host `contextPressure`; when no projection exists, the ring hides.
- Given attachments exist, when I view the composer, host attachment handling remains; the theme only styles the rail.
- Given a host question card appears, when I answer, the host card and plan-review actions work; the theme does not render a second card.
- Given cost/balance UI is absent, when I use the composer, no theme-owned cost or balance component appears.

### 5.4 Right workbench

- As a user, I can use the host right sidebar for files, Git, tasks, terminal, and context, and use the bottom workbench when `dsh-better-sidebar` is installed.
- As a user, I can open the browser tab only where the host provides it.

Acceptance criteria:

- Given the host right sidebar is present, when I open Files/Git/Tasks/Terminal/Context, host DockKit behavior remains; the theme applies CSS/tokens only.
- Given a file is open in the Better Sidebar editor, when I read it, the panel card, path header, tree and Markdown/code surface use the theme's tokens; opening, editing, saving, splitting, reloading and closing remain host-owned.
- Given the file editor is narrower than 560px, when the tree is open, the tree overlays the document instead of squeezing it into an unreadable column; closing the tree returns the full-width document.
- Given `dsh-better-sidebar` is present, when I use the bottom workbench, drag/dual/float/zoom behavior remains plugin-owned; the theme does not move geometry.
- Given `dsh-better-sidebar` is absent, when I open the right panel, no bottom shell is rendered; the native right sidebar remains.
- Given the host has no `browser` kind, when I look for Browser, the entry is hidden and external links use the system browser.
- Given an unknown host build, when the theme loads, token-only + slot UI remains; hash-dependent CSS is disabled with a diagnostic.

### 5.5 Settings

- As a user, I can toggle v1 features, set density, accent, radius, and optionally font.
- As a user, I can see host light/dark follow the host; DeepSeek-only does not mean a fixed appearance.

Acceptance criteria:

- Given the theme settings section is open, when I change a setting, it persists and applies without a full reload where the host supports it.
- Given third-party plugins are installed or removed, when the theme loads, integrations are auto-detected; there is no manual integration toggle.

## 6. Functional requirements

- FR1: The theme must not replace host React nodes or move nodes when a slot/port exists.
- FR2: The theme must not register `sidebarRightTabs`, tabs, file viewers, or `urlTarget`.
- FR3: The theme must publish `data-dsh-deepclaude` and `data-dsc-theme`, and preserve `data-ds-dark-theme` / `color-scheme`.
- FR4: Optional plugins (`dsh-better-sidebar`, `dsh-context`) must be detected with `ctx.get`/capability checks, not top-level `inject`.
- FR5: Every v1 surface in [ownership-matrix.md](ownership-matrix.md) must implement its stated fallback.
- FR6: The composer's context ring must read the host projection; no custom context breakdown, cost, balance, or peak UI in v1.
- FR7: The theme must support zh/en copy where it owns copy; host copy remains host-owned.
- FR8: Keyboard and ARIA behavior must match the host controls the theme replaces or extends.
- FR9: All observers, timers, listeners, and injected nodes must clean up on unmount.
- FR10: The theme must build as one package with a browser client half and no host half beyond the minimal Cordis/DSH loader entry, unless a Node-side capability is proven necessary. The loader entry stays route-free and service-free until then.

## 7. Non-functional requirements

- NFR1: Client bundle target < 1.5 MB.
- NFR2: No > 50 ms long task on model-menu or Effort open in the reference environment; record measurements and document exceptions.
- NFR3: One MutationObserver per scope; no per-component document-wide observers.
- NFR4: Reduced motion is respected; animations must not be required to understand state.
- NFR5: Light/dark follows the host; contrast must remain readable for text, controls, and focus rings.
- NFR6: Unknown host builds degrade to token-only + slots; no broken layout promises.
- NFR7: The architecture must keep feature boundaries enforceable by a check, not convention alone.

## 8. Compatibility requirements

- **Supported**: `dsh-better-sidebar` 0.28.2, `dsh-context` 0.79.0, `dshmarket` 1.66.44, `billion-context` 0.1.202, `@linxin666/dsh-client-ui-git-graph` 0.4.14, `@linxin666/dsh-client-ui-skill-explorer` 0.4.14, `@linxin666/dsh-client-ui-task-board` 0.4.8, `@michengai/dsh-skills-manager` 1.2.26, `@local/dsh-coding-preset`.
- **Best-effort**: other plugins that use public slots/ports.
- **Unsupported**: custom message renderers, other themes, plugins that replace host DOM or claim single-occupancy slots.
- **Removed**: `dsh-cost-meter` is uninstalled and is not a v1 dependency; no cost/balance/peak fallback is provided.
- **Host**: Windows DSH `0.2.1-rc.5` = Supported; macOS rc.5 = Best-effort/unverified; DSH Web = Out of scope.

## 9. Quality gates

Hard gates:

- TypeScript typecheck passes.
- Architecture-boundary check passes.
- No forbidden tab/viewer/`urlTarget` registrations.
- Client bundle < 1.5 MB.
- Agent-browser compatibility smoke passes on the supported matrix.

Targets:

- Model menu/Effort open has no > 50 ms long task; measurements recorded.
- Agent-browser visual checklist passes; no pixel-level regression.
- Keyboard/ARIA checks for theme-owned controls pass.

## 10. Out of scope

See [ownership-matrix.md](ownership-matrix.md) §6. In short: home/statistics/pets/greetings, brand switching, full settings center, custom Markdown/message renderer, custom file/terminal/browser engines, deep third-party DOM theming, DSH Web, and business work beyond the v1 workbench slice.

## 11. Verification limits

- Windows rc.5 is Supported; macOS rc.5 remains Best-effort/unverified until its `app.asar` prefix/shell is checked.
- Runtime DockKit and composer-chain behavior are verified by the host-faithful harness, not a live rc.5 debug session.
- The final browser visual checklist used a host-faithful Chromium fixture; a live-host visual pass remains a manual follow-up because the running app exposes no debug endpoint and profile installation was not authorized.
- Accessibility coverage is behavioral (roles, names, keyboard paths), not a full WCAG audit.
- `dsh-cost-meter` is removed; no cost/balance/peak fallback exists.
