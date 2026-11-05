# Map: dsh-deepclaude DeepSeek Workbench

> **Archived (2026-11-04).** This map was written during the architecture-package effort. “Not built in this effort” refers to that package effort, not to the later v1 implementation, which shipped. Current status: [README](../../../README.md) and [release notes](../../release-notes.md).

Label: wayfinder:map

## Destination

A decision-complete **架构包 (architecture package)** for a new DSH Desktop theme plugin, `dsh-deepclaude`: requirements, architecture, DeepSeek design system, plugin-compatibility contract, component roadmap, and a `src/` directory/interface skeleton. The later **v1 实现 (v1 implementation)** is the first workbench slice (left sidebar, conversation, composer, right dual workbench) and is not built in this effort. The theme adds a DeepSeek-branded Claude-Code-style layer without replacing host UI or breaking third-party plugins. Read [ownership-matrix.md](../../ownership-matrix.md) and [requirements.md](../../requirements.md) with this map.

## Notes

- **Host baseline**: DSH Desktop `0.2.1-rc.5` (macOS/Windows), pinned in `engines.dsh`. The installed Windows host is verified at `D:\dsh\resources\app.asar` (build commit `d4db512a…`); rc.5 Windows reuses the rc.3 prefix table 24/24. **Windows rc.5 = Supported; macOS rc.5 = Best-effort/unverified; DSH Web = Out of scope.** A host probe and supported-build table are part of the design; unknown builds degrade to token-only + slots.
- **Scope layers**: this effort produces the **架构包** (requirements, architecture, design system, compatibility contract, roadmap, interface skeleton). The **v1 实现** is a later effort; every document must say which layer it means.
- **Stack**: React 18 + TypeScript + esbuild, single package, Cordis slots, host services/ports, CSS custom properties.
- **Standing preferences**: planning/docs only; no business code; reuse `dsh-claude-desktop-theme` MIT structure; borrow `dsh-claude-style` design patterns only; no Sodium engine, Anthropic fonts, or Clawd art; DeepSeek-only visual, no brand switch; token prefix `--dsc-*`; package `dsh-deepclaude`; root markers `data-dsc-theme` **and** `body[data-dsh-deepclaude]` (the latter is required by ecosystem plugins that detect `data-dsh-*`); preserve `data-ds-dark-theme` and `color-scheme`.
- **Right workbench**: the right sidebar is the host's DockKit; `dsh-better-sidebar` owns only the bottom workbench. `dsh-better-sidebar` and `dsh-context` are optional peers, not in `inject`; `dsh-cost-meter` is uninstalled and is not a dependency or supported plugin. Detect peers with `ctx.get` plus capability checks. When better-sidebar is absent, use the host's native right sidebar; do not render the bottom-workbench shell. Browser is host-conditional. No custom file tree, terminal, or browser engine.
- **Compatibility tiers**: **Supported** = verified installed matrix; **Best-effort** = other plugins using public slots/ports; **Unsupported** = custom renderers, other themes, DOM replacers. Never register tabs, file viewers, or `urlTarget`.
- **Third-party theming**: token-level theming plus scoped adapters (`--lc-*` for dsh-context, `data-dsh-*` hooks for better-sidebar); no global DOM overrides. No cost/balance/peak UI is provided by the theme.
- **Quality**: hard gates = typecheck, architecture-boundary checks, no forbidden registrations, client bundle < 1.5 MB, agent-browser compatibility smoke. Targets = no > 50 ms long task on model-menu / Effort open (measured and recorded), agent-browser visual checklist. No Playwright.
- **Ownership and requirements**: read in this order — [ownership-matrix.md](../../ownership-matrix.md) (per-surface boundary), [requirements.md](../../requirements.md) (v1 draft), [spec.md](spec.md) (implementation-facing synthesis, ready-for-agent), [docs/adr/](../../adr/) (hard trade-offs), [GLOSSARY.md](../../../GLOSSARY.md) (shared terms).
- **Implementation tickets**: [v1 implementation tickets](../v1-implementation/issues/) — 30 ready-for-agent vertical slices derived from the spec. This is separate from the Wayfinder decision tickets above.
- **Reference inventory**: [UI component inventory](../ui-analysis/ui-component-inventory.md) is reference coverage, not v1 scope. The v1 scope/ownership decision is [ownership-matrix.md](../../ownership-matrix.md). Reference clones live in `dsh-claude-style/` and `dsh-claude-desktop-theme/`.
- **Supported plugin matrix** (`~/.dsh/profiles/desktop`): `dsh-better-sidebar` 0.28.2, `dsh-context` 0.79.0, `dshmarket` 1.66.44, `billion-context` 0.1.202, `@linxin666/dsh-client-ui-git-graph` 0.4.14, `@linxin666/dsh-client-ui-skill-explorer` 0.4.14, `@linxin666/dsh-client-ui-task-board` 0.4.8, `@michengai/dsh-skills-manager` 1.2.26, `@local/dsh-coding-preset`. `dsh-cost-meter` is uninstalled and not supported.
- **Language**: [GLOSSARY.md](../../../GLOSSARY.md). Skills every session should consult: `grilling`, `domain-modeling`.
- **Tracker**: local markdown. Tickets are in `issues/`; frontier = open, unblocked, unclaimed, lowest number first. The `research` skill is not installed, so research tickets are executed by general-purpose subagents and their reports land in `research/`.
- **Parallelism**: the user may run unblocked tickets in parallel; expect concurrent edits.

## Decisions so far

- [Founding decisions](issues/01-founding-decisions.md): Destination, host baseline, baseline repo, DeepSeek-only brand, v1 workbench scope, plugin stance, licensing, React-first hybrid, single-package shape, token architecture, deliverables, and quality gates are locked.
- [Host API and extension-point audit](issues/02-host-api-extension-audit.md): verified rc.5 Windows host and prefix table; slots first, append/scope rather than replace; per-feature service injection; semantic DOM only, no copied style selectors; interactive question card stays CSS + plan-review actions in v1; unknown builds degrade to token-only + slots.
- [Plugin integration and theming audit](issues/03-plugin-integration-audit.md): right sidebar is host DockKit; better-sidebar owns only the bottom workbench; `dsh-better-sidebar` and `dsh-context` are optional peers (`dsh-cost-meter` removed); do not register tabs/viewers/`urlTarget`; theme via scoped tokens and stable hooks; publish `data-dsh-deepclaude`; browser stays host-conditional.
- [Boundary, ownership, and requirements clarifications](issues/12-boundary-requirements-clarifications.md): split architecture package from v1 implementation; create ownership matrix; only the context ring is theme-owned (no context breakdown/cost/balance/peak); right workbench four rules; conversation hard boundary; three compatibility tiers; compact settings; layered quality gates; naming/root markers; engineering requirements format; Windows supported / macOS best-effort / Web out; MIT with notices.

## Not yet specified

- Narrow-screen behavior of the dual workbench and how tabs collapse.
- macOS rc.5 host prefix table and traffic-light/shell geometry verification.
- Runtime verification of slot/composer-chain behavior and DockKit attributes on rc.5.
- Dark-mode derivation and density modes beyond the host's light/dark toggle.
- Accessibility verification depth in the v1 quality gate.
- How to treat plugin releases newer than the verified matrix (0.28.2 / 0.79.0).

## Out of scope

- Home layout, statistics/heatmap, pets, and greetings.
- Brand skin switching (Claude/DeepSeek), Claude/Anthropic fonts, Clawd art, and the Sodium engine.
- Context breakdown panel, Context page, cost, balance, and peak/off-peak UI. V1 keeps only the host-projection context ring.
- A custom interactive question card; v1 styles the host card and uses plan-review actions.
- A full custom settings center; v1 uses a compact host settings section.
- A custom Markdown/message renderer; the host renders conversation content.
- Custom file-tree, terminal, or browser engines; integrate the host or `dsh-better-sidebar`.
- Deep DOM theming of third-party plugins; token-level only.
- DSH Web profile support.
- Business implementation beyond documents and interface stubs; that is a later effort.
- Playwright fixtures; browser verification uses the agent's built-in browser.
