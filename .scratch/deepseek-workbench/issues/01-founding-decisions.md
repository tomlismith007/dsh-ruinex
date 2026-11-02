# Founding decisions

Type: grilling
Status: resolved
Blocked by: none
Label: wayfinder:grilling

## Question

Confirm the destination, host, baseline, brand, v1 scope, plugin stance, licensing boundary, architecture, naming, deliverables, and quality gates for the `dsh-deepclaude` effort.

## Answer

- **Destination**: a decision-complete **architecture package** — requirements, architecture, design system, plugin-compatibility contract, component roadmap, and a `src/` directory/interface skeleton. The **v1 implementation** is the later first workbench slice; this effort does not build it. See [ownership-matrix.md](../../../docs/ownership-matrix.md) and [requirements.md](../../../docs/requirements.md).
- **Host**: DSH Desktop `0.2.1-rc.5`, pinned in `engines.dsh`. Windows rc.5 = Supported (prefix table verified); macOS rc.5 = Best-effort/unverified; DSH Web = Out of scope. Build a host contract probe and supported-build table; unknown builds degrade to token-only + slots.
- **Baseline structure**: a new repository using `dsh-claude-desktop-theme` as the structural base (React + slots + ports + `CleanupScope`), selectively borrowing `dsh-claude-style` design patterns. Do not fork either repository wholesale.
- **Original surface**: keep the original DSH host UI and plugin contracts; add a theme layer and components on top. Do not replace host React components or move host nodes when a slot or port exists.
- **Brand**: DeepSeek-only. DeepSeek brand plus Claude Code Desktop layout, density, and interaction language. No Claude/DeepSeek skin switch, no Anthropic fonts, no Clawd art, no Sodium engine. Light/dark still follows the host.
- **v1 scope**: one coherent workbench vertical slice — left sidebar, conversation, composer core, right dual workbench, base tokens. Home, statistics, pets, greetings, brand switching, context breakdown, cost, balance, and peak UI are out of scope.
- **Plugin compatibility tiers**: **Supported** = `dsh-better-sidebar` 0.28.2, `dsh-context` 0.79.0, `dshmarket` 1.66.44, `billion-context` 0.1.202, `@linxin666/dsh-client-ui-git-graph` 0.4.14, `@linxin666/dsh-client-ui-skill-explorer` 0.4.14, `@linxin666/dsh-client-ui-task-board` 0.4.8, `@michengai/dsh-skills-manager` 1.2.26, `@local/dsh-coding-preset`. **Best-effort** = other public-slot/port plugins. **Unsupported** = custom renderers, other themes, DOM replacers. `dsh-cost-meter` is uninstalled, not a dependency, and not supported.
- **Right workbench**: right sidebar = host DockKit; `dsh-better-sidebar` owns only the bottom workbench. Both are optional peers, not in `inject`; when better-sidebar is absent, use the native right sidebar and render no bottom shell. Browser is host-conditional. Never register tabs, file viewers, or `urlTarget`.
- **Context / cost / balance ownership**: only the host-projection-driven **context ring** is theme-owned. The context breakdown panel, Context page, cost, balance, and peak/off-peak UI are not theme-owned; hide or leave to the host/plugins. `dsh-context` is themed through scoped `.lc-root` variables when present.
- **Framework**: React-first hybrid — React 18 + TypeScript + esbuild, host slots for new UI, compat/ports for host-owned DOM and services, CSS tokens for styling. No custom scheduler/manifest engine in v1.
- **Repository shape**: single package with `src/client`, `src/host`, `src/shared`, `src/contracts`, `src/features`, `src/compat`, `src/theme`, `src/ui`. Host half only where Node-side capability is genuinely required.
- **Custom/restyle boundary**: custom React controls for model picker, Effort, permissions, context ring, and model icons. Host-owned + theme CSS: conversation/Markdown/code/tables, attachments, host question card, tool calls, plan/task notices, and all right-workbench panels. No custom context breakdown, cost/balance, or question card in v1.
- **Design tokens**: `--dsc-*` namespace, one `tokens.css` + `tokens.ts` source, DeepSeek light/dark derivation, host semantic-token overrides, no JSON-generated token pipeline in v1.
- **Naming and markers**: repository/package `dsh-deepclaude`, token prefix `--dsc-*`, root markers `data-dsh-deepclaude` + `data-dsc-theme`, settings namespace `dsh-deepclaude`; preserve `data-ds-dark-theme` / `color-scheme`.
- **v1 settings**: feature toggles + density + accent + radius; font optional; third-party integrations auto-detected with no manual integration toggles. No full appearance panel.
- **Deliverables**: `docs/requirements.md`, `docs/architecture.md`, `docs/design-system.md`, `docs/plugin-compatibility.md`, `docs/component-roadmap.md`, `docs/ownership-matrix.md`, `docs/adr/`, and a `src/` interface skeleton with no business logic. Text-only design; no prototype.
- **Quality gates**: hard gates = typecheck, architecture-boundary checks, no forbidden registrations, client bundle < 1.5 MB, agent-browser compatibility smoke. Targets = no > 50 ms long task on model-menu/Effort open (measured and recorded), agent-browser visual checklist. No Playwright.

Revised by [Boundary, ownership, and requirements clarifications](12-boundary-requirements-clarifications.md): scope layers, cost-meter removal, context fallback, compatibility tiers, settings, quality-gate semantics, root markers, platform support, and licensing.
