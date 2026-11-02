# Plugin integration and theming audit

Type: research
Status: resolved
Blocked by: 01
Label: wayfinder:research

## Question

Audit the installed third-party plugins that overlap the v1 workbench, with evidence (file and line references), so the architecture can integrate them without duplicate UI or brittle DOM overrides.

Cover at least:

- **`dsh-better-sidebar` 0.28.0**: the `ctx.betterSidebar` service, `registerTab` / `registerFileViewer`, tab and viewer models, events, persistence, optional-peer behavior, native fallback, theming surfaces, CSS variables/classes, and whether it exposes a browser viewer. Determine how the theme plugin should theme the dual workbench without owning file/terminal/browser engines.
- **`dsh-context` 0.73.3**: Context Insights page, Context/Fleet tabs, right-sidebar Context panel, theme hooks, CSS surfaces, and which parts should be themed versus left alone.
- **`dsh-cost-meter` 1.9.19**: sidebar balance/quota cards, composer cost line, peak/off-peak strip, display settings, theme hooks, and safe theming boundaries.
- **Other installed plugins**: `dshmarket`, `@linxin666/dsh-client-ui-git-graph`, `skill-explorer`, `task-board`, `@michengai/dsh-skills-manager`, `billion-context`. Identify sidebar/composer/conversation surface overlaps and conflict risks.
- **Browser tab**: whether the host, `dsh-better-sidebar`, or an installed plugin provides a browser/webview viewer that can be registered or themed. If not, state the fallback and recommend whether Browser stays conditional.
- **Compatibility matrix**: for each plugin, record extension point, theme surface, integration approach, conflict risk, and fallback.

Deliverable: `research/plugin-integration-audit.md` with:

`plugin | extension point / theme surface | evidence | integration approach | conflict risk | fallback`

Constraints: research only; do not modify application code, install packages, or change host files. Write only the research report.

## Answer

Full report: [plugin-integration-audit.md](../research/plugin-integration-audit.md).

> Post-research update: the user uninstalled `dsh-cost-meter`. The cost-meter findings below are historical evidence, not a v1 dependency. The current policy excludes cost-meter from the supported matrix and provides no cost/balance/peak fallback.

Key findings:

- **Right sidebar ownership**: the right sidebar is the host's DockKit (`ui-sidebar-right` + `ui-dockkit`), not `dsh-better-sidebar`. `dsh-better-sidebar` registers tab descriptors as host `sidebarRightTabs` + `sidebar.right.pane.tab` content. Theme the DockKit once; do not write plugin-specific selectors for the right column.
- **Bottom workbench ownership**: `dsh-better-sidebar` owns only the bottom panel (`[data-dsh-bottom-panel]`, `--dsh-sidebar-height`, z-index 25). Its internal classes are CSS-module hashes; theme only its stable `data-dsh-*` hooks and tokens. Do not rewrite `[data-dsh-center-col]` margins or wrap `main.conversation`.
- **Extension policy**: `registerTab`, `registerFileViewer`, and `urlTarget` would duplicate host Files/Browser/tab kinds and can break the host. Treat them as out of bounds for v1. `registerFileIcon` is the only recommended write extension, and only as an optional icon-language enhancement.
- **Optional peers**: the audit assumed three optional peers. Current policy keeps only `dsh-better-sidebar` and `dsh-context`; `dsh-cost-meter` is uninstalled and not a dependency. Use `ctx.get` plus capability gating (`features.includes(...)`, `sidebarRightTabs.get(...)`, projection presence). The profile uses `autoInstallPeers: false`.
- **`dsh-context`**: it has three registrations (left `sidebar.panellist` row, `main` page, right `sidebarRightTabs` kind `dsh-context`). There is no session-level Context/Fleet tab and no service. Theme only scoped `.lc-root` variables (`--lc-*`); do not rebuild the panel.
- **`dsh-cost-meter`**: it is the authority for cost/balance/peak. Read the `costUsage` projection and `remote.costMeter.*`; never recompute costs. Preserve its `sidebar.footer.action` wrapper and composer dock orders. The one hardcoded surface is `--cm-opaque-base`; theme it under `body[data-dsc-theme]`.
- **Browser**: the browser kind is host-provided and disabled in the Web profile. No installed plugin exposes a webview. Keep Browser conditional on `ctx.sidebarRightTabs.get('browser')`; fall back to the system browser.
- **Ecosystem marker**: ecosystem plugins recognize `body[data-dsh-*]`. Publish both `data-dsc-theme` and `body[data-dsh-deepclaude]`, and preserve `data-ds-dark-theme` / `color-scheme`. Otherwise `git-graph` can misclassify the page as stock light.
- **Version drift**: installed versions are `dsh-better-sidebar` 0.28.2, `dsh-context` 0.79.0, `dsh-cost-meter` 1.9.50, `@linxin666/*` 0.4.14 / 0.4.8. The map and tickets must use these, not the earlier 0.28.0 / 0.73.3 / 1.9.19 records. Treat the verified matrix as a floor, not a guarantee for future plugin releases.
- **Evidence gaps**: DockKit attributes for rc.5 are not runtime-verified; `browser` availability on Windows rc.5 is not runtime-verified; `dsh-context` and `dsh-cost-meter` summaries are from compressed bundles and READMEs; no runtime conflict verification was performed. Ticket 02 must close the host-side gaps.

Implications for downstream tickets: ticket 04 must add the `body[data-dsh-deepclaude]` ecosystem marker to the root/token contract; ticket 08 must treat the right sidebar as host DockKit and the bottom workbench as `dsh-better-sidebar`-owned; ticket 09 must include the no-tab/no-viewer/no-`urlTarget` rule and the four-way fallback matrix in the compatibility requirements.
