# Boundary, ownership, and requirements clarifications

Type: grilling
Status: resolved
Blocked by: 01, 02, 03
Label: wayfinder:grilling

## Question

The map, founding decisions, component specs, UI inventory, and glossary blurred three things: the Wayfinder deliverable vs the v1 product scope; host / theme / plugin ownership; and hard constraints vs recommendations. This ticket locks the boundaries, fallback policy, compatibility tiers, settings scope, quality gates, platform support, requirements format, and licensing.

## Answer

- **Two scope layers**: distinguish **架构包 (architecture package)** — this Wayfinder deliverable: requirements, architecture, design system, compatibility contract, roadmap, and `src/` interface skeleton — from **v1 实现 (v1 implementation)** — the later first workbench slice. Every document names which layer it means.
- **Ownership matrix**: create [ownership-matrix.md](../../../docs/ownership-matrix.md) with `surface | v1? | owner | data source | fallback | acceptance`. Ownership tiers: **host-owned**, **theme-owned**, **host-slot extension**, **plugin-owned/integrated**, **out of scope**.
- **Context / cost / balance fallback**: only the host-projection-driven **context ring** is theme-owned. The context breakdown panel, Context page, cost, balance, and peak/off-peak UI are **not** provided by the theme; they are hidden or left to the host/plugins. `dsh-cost-meter` has been uninstalled and is **not** a v1 dependency or supported plugin.
- **Right workbench**: right sidebar = theme the host DockKit. Bottom workbench = theme only when `dsh-better-sidebar` is present; do not render a bottom shell when absent. Browser = only when the host exposes the `browser` kind; otherwise hide and fall back to the system browser. Never register tabs, file viewers, or `urlTarget`.
- **Conversation hard boundary**: theme owns header utilities/title actions, process-summary/fold chrome, tool-call outer chrome, plan/task notices, and Markdown/code/table token styling. The host owns message structure, streaming, Markdown parsing, and tool-call data. No custom message renderer.
- **Compatibility tiers**: **Supported** = the verified installed matrix (without `dsh-cost-meter`): `dsh-better-sidebar` 0.28.2, `dsh-context` 0.79.0, `dshmarket` 1.66.44, `billion-context` 0.1.202, `@linxin666/dsh-client-ui-git-graph` 0.4.14, `@linxin666/dsh-client-ui-skill-explorer` 0.4.14, `@linxin666/dsh-client-ui-task-board` 0.4.8, `@michengai/dsh-skills-manager` 1.2.26, `@local/dsh-coding-preset`. **Best-effort** = other plugins that use public slots/ports. **Unsupported** = custom message renderers, other themes, and plugins that replace host DOM.
- **v1 settings**: feature toggles + density + accent + radius; font optional; third-party integrations are auto-detected with no manual integration toggles. No full appearance panel.
- **Quality gates**: hard gates = typecheck, architecture-boundary checks, no forbidden registrations, client bundle < 1.5 MB, agent-browser compatibility smoke. Targets = no > 50 ms long task on model-menu/Effort open (measured and recorded; environment failures documented), agent-browser visual checklist (no pixel-level regression).
- **Naming and appearance**: package `dsh-deepclaude`; token prefix `--dsc-*`; root markers `data-dsh-deepclaude` + `data-dsc-theme`; settings namespace `dsh-deepclaude`; preserve `data-ds-dark-theme` / `color-scheme`. DeepSeek-only means no brand skin switch; light/dark still follows the host.
- **Requirements format**: `docs/requirements.md` is an engineering requirements spec: goals/non-goals, personas, user stories, Given/When/Then acceptance criteria, functional/non-functional requirements, compatibility matrix, quality gates, and out-of-scope.
- **Platform support**: Windows DSH `0.2.1-rc.5` = Supported (prefix table verified). macOS rc.5 = Best-effort / unverified until an `app.asar` is tested. DSH Web = Out of scope.
- **Licensing**: reuse `dsh-claude-desktop-theme` MIT code with attribution and [THIRD_PARTY_NOTICES.md](../../../THIRD_PARTY_NOTICES.md); use `dsh-claude-style` only for design patterns, not code/assets/Sodium/fonts/Clawd art. The new repository is MIT licensed.

Downstream updates: map, founding decisions, component tickets, glossary, ADRs, ownership matrix, and the requirements draft.

Produced docs: [ownership-matrix.md](../../../docs/ownership-matrix.md), [requirements.md](../../../docs/requirements.md), [ADR 0001](../../../docs/adr/0001-react-first-hybrid.md) through [ADR 0005](../../../docs/adr/0005-deepseek-token-contract.md), revised [GLOSSARY.md](../../../GLOSSARY.md), [THIRD_PARTY_NOTICES.md](../../../THIRD_PARTY_NOTICES.md), and [LICENSE](../../../LICENSE).
