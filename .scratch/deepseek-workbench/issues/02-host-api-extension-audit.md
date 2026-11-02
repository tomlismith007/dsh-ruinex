# Host API and extension-point audit

Type: research
Status: resolved
Blocked by: 01
Label: wayfinder:research

## Question

Audit the DSH Desktop `0.2.1-rc.5` host extension surface needed by the v1 DeepSeek workbench. Produce evidence (file and line references) and a stable/unsafe matrix that tells the architecture which surfaces can use host slots/services and which need a compat adapter.

Cover at least:

- **Slots**: `sidebar`, `sidebar.workspaces`, `sidebar.settings`, `main`, `main.conversation`, `conversation.header`, `conversation.session.header`, `conversation.session.header.actions`, `conversation.session.header.utilities`, `conversation.session.header.corner`, `conversation.composer.bar`, `conversation.input.dock`, `conversation.composer.dock`, `tool.call.toolview`, `shell.leading`, `shell.overlay`. For each: available props, injection contract, ownership rules, re-render behavior, and whether it is stable in rc.5.
- **Services and ports**: theme, locale, configForms, sessions, workspaces, uiSession, uiConversation, conversation, layout, remote, sidebarRight, model selection, reasoning effort, permissions, context projections, attachments, interactive question card, plan/task notices. Identify the read/write shape and the failure mode when a service is absent.
- **Host-owned DOM surfaces without a service**: conversation Markdown/code/tables, streaming rows, process rows, tool-call cards, question cards, header/title actions, sidebar rows, right sidebar panes. Identify stable attributes/selectors versus CSS-module class hashes.
- **Build and version detection**: platform markers (`data-platform`), host class prefixes, app build identity, `app.asar` reading, and how a supported-build table plus runtime probe should work.
- **Question-card gap**: determine whether the interactive question card has a public API, only a DOM surface, or must be rendered by the theme plugin.

Deliverable: `research/host-api-audit.md` with a matrix:

`surface | available API/slot | evidence | stability | recommended approach (slot / port / compat / CSS) | fallback`

Constraints: research only; do not modify application code, install packages, or change host files. Write only the research report.

## Answer

Full report: [host-api-audit.md](../research/host-api-audit.md).

Key findings:

- **Host baseline is now verified**: the installed DSH Desktop is `D:\dsh\resources\app.asar`, version `0.2.1-rc.5`, build commit `d4db512a969fccf0c5cc7ec8fe38e9c1d27af916`; its `@deepseek-ai/dsh-client-ui-*` packages are also rc.5.
- **Windows rc.5 prefix table matches rc.3 Windows 24/24**: the existing `WINDOWS_BUILD` hashes can serve rc.5 Windows; update the build id/diagnostics to rc.5. macOS rc.5 is unverified because only a Windows installation is available.
- **Slots are the first extension surface**: use `register`/`inject` with `priority`, `order`, `key`, `scope`, and `data-slot`. Single-occupancy slot replacement destroys that slot's declared child seats; v1 must append to lists and avoid replacing `sidebar`, `sidebar.workspaces`, `sidebar.settings`, `main.conversation`, `conversation.header`, `conversation.session.header`, or `conversation.composer.bar`.
- **Services must be injected per feature**: keep the top-level `inject` minimal (`slots`, `theme`, `locale`); feature-level `ctx.inject` for the rest. Optional services are probed with `ctx.get`, never put in the top-level `inject`.
- **Host-owned DOM**: semantic `data-*`, ARIA, `data-slot`, and the stable Markdown class are usable; CSS-module class names are build-hashed and belong only in a `(platform, frameClass) -> prefixes` table. `dsh-claude-style`'s selectors are alpha.1/rc.2 and must not be copied into rc.5.
- **Interactive question card has no public component API**: the host uses `conversation.composer` chain + a private `PendingQuestion` class. Public surfaces are `userQuestionPanels` capability, `remote.userQuestions.attachWait/answer`, `conversation.plan-review.actions`, and `[data-question-key]` DOM. Recommended v1: CSS the host card and use the plan-review action slot; defer a custom card to a separate research/prototype ticket.
- **Runtime build identity is not exposed**: `dshBuildCommit` is not in the renderer bundle. Use the frame class + `data-platform` for the supported-build table; unknown builds degrade to token-only + slots.
- **Top recommendations**: (1) slots first, append not replace; (2) a host-contract table with probes instead of scattered selectors; (3) composer controls through sub-slots + host services, question card through CSS for v1.

Evidence gaps: macOS rc.5 artifact absent; host `.d.ts` files not shipped; slot props and tool-view props come from README + bundle code; no runtime verification was performed; the local Windows install path is `D:\dsh`, not the script default.

Implications for downstream tickets: tickets 05/06/07 must use sub-slots + services and must not copy `dsh-claude-style` selectors; ticket 07 defaults the interactive question card to CSS + plan-review actions; ticket 08 must use the host DockKit contract and the unknown-build fallback. This closes the host-side gaps referenced by ticket 03, except for macOS and runtime verification.
