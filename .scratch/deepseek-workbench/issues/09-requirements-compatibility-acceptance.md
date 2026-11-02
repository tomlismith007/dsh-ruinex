# Lock requirements, plugin compatibility, and acceptance criteria

Type: grilling
Status: open
Blocked by: 04, 05, 06, 07, 08
Label: wayfinder:grilling

## Question

Turn the settled architecture and component specs into the v1 requirements package.

Produce:

- **User stories and acceptance criteria**: sidebar search/edit/status grouping, conversation reading and process review, model/Effort/permission/context/attachment composer flows, right workbench file/terminal/context flows, settings, and degraded states.
- **Functional requirements**: required behavior, keyboard/ARIA expectations, persistence, and empty/loading/error states.
- **Non-functional requirements**: React/host performance, bundle budget, no > 50 ms long task on model-menu/Effort open, one observer per scope, cleanup on unmount, reduced motion, locale support (zh/en).
- **Plugin compatibility matrix**: three tiers. **Supported** = `dsh-better-sidebar` 0.28.2, `dsh-context` 0.79.0, `dshmarket` 1.66.44, `billion-context` 0.1.202, `@linxin666/dsh-client-ui-git-graph` 0.4.14, `@linxin666/dsh-client-ui-skill-explorer` 0.4.14, `@linxin666/dsh-client-ui-task-board` 0.4.8, `@michengai/dsh-skills-manager` 1.2.26, `@local/dsh-coding-preset`. **Best-effort** = other public-slot/port plugins. **Unsupported** = custom renderers, other themes, DOM replacers. `dsh-cost-meter` is uninstalled and not supported; no cost/balance/peak fallback. Define "compatible" as coexistence without hidden behavior changes, not pixel identity. Hard rule: no `sidebarRightTabs`, `registerTab`, `registerFileViewer`, or `urlTarget`; theme the host DockKit and the better-sidebar bottom panel through stable hooks/tokens. Cover the fallback matrix: all supported plugins present / no better-sidebar / no host `sidebarRight` or `sidebarRightTabs` / no browser kind.
- **Settings requirements**: feature toggles + density + accent + radius; font optional; third-party integrations auto-detected with no manual toggles; no full appearance panel.
- **Quality gates**: hard gates = typecheck, architecture-boundary checks, no forbidden registrations, client bundle < 1.5 MB, agent-browser compatibility smoke. Targets = no > 50 ms long task on model-menu/Effort open (measured and recorded), agent-browser visual checklist. No Playwright.
- **Platform support**: Windows DSH `0.2.1-rc.5` = Supported; macOS rc.5 = Best-effort/unverified; DSH Web = Out of scope.
- **v1 out-of-scope**: home/statistics/pets/greetings, brand switching, context breakdown/panel, cost/balance/peak UI, custom interactive question card, full settings center, custom Markdown renderer, custom file/terminal/browser engines, deep third-party DOM theming, DSH Web profile, business implementation beyond interfaces.
- **Component roadmap**: ordered slices Foundation → Sidebar → Conversation → Composer → Right workbench → Polish/QA, with dependencies and acceptance gates.

Refine the existing [requirements draft](../../../docs/requirements.md) and [ownership matrix](../../../docs/ownership-matrix.md); write `docs/plugin-compatibility.md` and the roadmap portion of `docs/component-roadmap.md`. Text only.

HITL: the human must confirm the acceptance criteria and fallback behavior before this ticket resolves.
