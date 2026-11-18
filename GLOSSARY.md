# dsh-deepclaude Glossary

Project language for the `dsh-deepclaude` effort. This is a glossary, not a spec; decisions, requirements, and implementation details live elsewhere.

## Scope

**架构包 (Architecture package)**:
This Wayfinder effort's deliverable: requirements, architecture, design system, compatibility contract, component roadmap, and a `src/` interface skeleton, with no business implementation.
_Avoid_: "v1", "the plan" when the deliverable is meant.

**v1 实现 (v1 implementation)**:
The later first workbench implementation: left sidebar, conversation, composer core, and right dual workbench.
_Avoid_: "v1" without saying whether it means the architecture package or the implementation.

**文档归档 (Archive)**:
Frozen planning, ticket, and analysis documents under `docs/archive/`. They preserve decision history and are not normative for current behavior.
_Avoid_: treating an archived status line as current.

**证据 (Evidence)**:
Non-normative fixtures, screenshots, and benchmark scripts under `docs/evidence/` and `scripts/`. They support a claim; they do not define the requirement.
_Avoid_: citing evidence as a spec.

## Actors and ownership

**宿主 (Host)**:
DSH Desktop itself (the macOS/Windows application) and its UI runtime.
_Avoid_: "the app" when the host is meant.

**主题插件 (Theme plugin)**:
`dsh-deepclaude`, the plugin this repository will build. It adds a DeepSeek-branded workbench layer; it is not the host.
_Avoid_: "theme" alone.

**第三方插件 (Third-party plugin)**:
Any other DSH plugin installed alongside the theme plugin, for example `dsh-better-sidebar`, `dsh-context`, `dshmarket`.
_Avoid_: "plugin" when the theme plugin is meant.

**组件 (Component)**:
A user-visible UI unit. It is not the same thing as a source file, a feature module, or a host slot.
_Avoid_: "widget" for a whole feature.

**功能模块 (Feature)**:
A cohesive installable slice of the theme plugin, usually owning a component set, its ports, and its styles.
_Avoid_: "component" when the installable slice is meant.

**所有权层级 (Ownership tier)**:
The party responsible for a surface: **host-owned**, **theme-owned**, **host-slot extension**, **plugin-owned/integrated**, or **out of scope**.
_Avoid_: "owner" without naming the tier.

## Surfaces

**右侧栏 (Right sidebar)**:
The host's native right-side column and its DockKit tabs and panes.
_Avoid_: "right panel" when the host column is meant.

**预览文件导航树 (Preview Files navigator)**:
The host-owned tree DSH 0.2.2 draws inside a file preview as `[data-files-navigator]`. It owns the preview's tree/content split, resize divider, placement mode and show/hide state; the theme may paint it on the leading edge and make the Files tab's existing mark a forwarding control, but must not float the Files tab set around it or adopt it as the Files page.
_Avoid_: "Files tree" when the preview-owned navigator is meant.

**标题栏带 (Caption band)**:
The Windows desktop's 40px native caption row above every column. On the
conversation page the theme places the existing session title, action, utility
and view-tab boxes in that row with fixed geometry; it does not move those host
nodes or take over the native menu and window controls.
_Avoid_: "top bar" when the native caption row is meant.

**走廊 (Corridor)**:
The free run of the Windows caption row between where the session title starts
and where the utilities stop, shortened by the title floor and the gaps. It is
the width the view-tab row is measured at, so the host's fold reads the corridor
rather than the entries that already fit.
_Avoid_: "available space" — the corridor is a measured width, not a leftover.

**视图胶囊 (View-tab capsule)**:
The pill that holds the conversation and trajectory entries in the caption band:
one track painted by the theme on the measured row, with the host's tablist and
overflow anchor sitting transparently inside it and the selected entry raised as
a filled pill. It is appearance only; the caption geometry layer owns its width
and place ([ADR 0034](docs/adr/0034-view-tabs-budget-capsule.md),
[ADR 0035](docs/adr/0035-caption-measurement-and-single-capsule.md)).
_Avoid_: "tab bar" for the capsule; "pill" for the whole track.

**使用卡 (Usage card)**:
The theme-owned blank-session token card under the greeting: two whole-history donuts (workspace share, input/output share with cache excluded), a 26-week daily heatmap, and a seven-day bar chart. The card reads one v2 snapshot and never opens a session log itself.
_Avoid_: "usage heatmap" when the whole card is meant.

**草稿记忆 (Draft memory)**:
The theme-owned snapshot of the New Session composer (text and attached files) kept in `dsh-deepclaude.composer-memory` IndexedDB and offered back through one chip when the page returns under a different blank session. It replays only through the composer's own input surfaces and never writes host session state.
_Avoid_: "draft history" or "composer cache" when the remembered New Session snapshot is meant.

**模型选择器 (Model picker)**:
The theme-owned two-level composer menu projected from the host's one per-session
`modelDirectories` store. Level one carries the lead provider, quick providers and the
current model; level two carries the remaining catalog or the whole catalog while
searching. The menu never stores a second selection.
_Avoid_: "model catalog" when the UI is meant; the catalog belongs to the host.

**快捷供应商 (Quick provider)**:
A provider the reader chooses for the first model-picker level. It never replaces the
official/account lead and never creates a second catalog.
_Avoid_: "favorite model" when a whole provider group is meant.

**模型描述表 (Model description table)**:
The versioned `model-descriptions.json` document served by the host half. Its ordered
family and tier rules resolve against the model id, then display name, and fall back to
the host's own description.
_Avoid_: "model name table" when descriptions and brand rules are meant.

**费率徽标 (Rate badge)**:
The peak/off-peak/promotion multiplier and next-switch countdown on a composer model row.
It reads the host-served peak-rate catalog and is not a balance, cost or session-billing
panel.
_Avoid_: "cost meter" when the badge is meant.

## Compatibility

**兼容性分级 (Compatibility tier)**:
The tested level of coexistence: **Supported** (verified installed matrix), **Best-effort** (public slots/ports only), or **Unsupported** (custom renderers, other themes, DOM replacers).
_Avoid_: "compatible" without a tier.

**共存 (Coexistence)**:
The host and third-party plugins keep working when the theme is installed; visual identity is not required to match.
_Avoid_: using "compatibility" to promise pixel identity.

**回退 (Fallback)**:
The defined behavior when a host service or optional plugin is absent; it is part of the requirement, not an implementation afterthought.
_Avoid_: "graceful degradation" without naming the fallback.

## Architecture

**端口 (Port)**:
A narrow typed adapter between the theme plugin and a host or third-party service. Ports isolate the plugin from host internals.
_Avoid_: "API" when the adapter is meant.

**宿主契约 (Host contract)**:
The set of selectors, services, slots, attributes, and build characteristics the plugin relies on. It must be explicit and testable.
_Avoid_: "host internals" as a synonym for the contract.

**设计令牌 (Design token)**:
A named visual value (`--dsc-*`) shared by CSS and TypeScript. Tokens are the theme's styling contract.
_Avoid_: "CSS variable" when the contract is meant.

**表面状态 (Surface state)**:
The one discriminated union a converted theme surface owns for its modes. It carries any
token needed to reject a late reply (request, generation, revision, turn or session id) and
is the sole input to that surface's render step.
_Avoid_: "flags", "mode variables", or state inferred by reading back theme-written DOM.

**状态归约器 (Reducer)**:
A pure `(state, event) -> state` function with no DOM, clock, timer, randomness or I/O.
Adapters translate host events into reducer events and perform effects after reducing.
_Avoid_: "handler" when the pure transition is meant.

**状态转移表 (Transition table)**:
The test-owned list of start states, event sequences and every expected intermediate state.
It is executed by `tests/support/transitions.ts`; adding a mode without a table row is an
incomplete change.
_Avoid_: "state test" when only one final state is asserted.

**记录端口替身 (Recording port double)**:
An in-memory implementation used by tests whose method calls are recorded in order by
`tests/support/port-double.ts`. It replaces hand-built call arrays so write/remove and
read/close ordering remains observable.
_Avoid_: "mock" when the real in-memory behaviour is still exercised.

**根标记 (Root marker)**:
The document attributes that identify the theme as installed: `data-dsh-deepclaude` and `data-dsc-theme`.
_Avoid_: "theme class".

**折叠缓存 (Fold cache)**:
The host-half per-session usage cache at the harness home's `cache/dsh-deepclaude/usage-v2.json` (`$DSH_HOME` when set, otherwise `~/.dsh`), keyed by session id and storing revision, log size, consumed offset, folded usage, and workspace. An offset is trusted only with the revision and size it was cut from; changed or shrinking logs refold from zero.
_Avoid_: "snapshot cache" (the cache stores folds, not whole snapshots).
**工作步骤 (Work steps)**:
The process rows a turn produces — thoughts, notes, tool calls, records — gathered by the host into one process group above the answer. The theme folds that group once the turn settles.
_Avoid_: "thinking block" when the whole group is meant.

**过程组 (Process group)**:
The host's own group element that carries a turn's work steps: a disclosure header and a body of flow rows. Its settled or running phase is read from the header's shimmer, never from host state.
_Avoid_: "tool list" when the group is meant.

**相位 (Phase)**:
One stretch of conversation work in the shared `running | settled | unknown` vocabulary.
The process header's shimmer and the thinking row's `data-state` are two host signals that
map to this one phase value. A reader's own disclosure choice belongs to one phase and is
dropped when the phase changes.
_Avoid_: giving the process fold and thinking rows separate phase vocabularies.

**思考行 (Thinking row)**:
The host's leaf row for one reasoning block, marked `[data-variant="think"]`. It carries `data-state` (`running` while the model reasons, `ok` when it stops) and `data-expanded` while the detail is open. The theme follows that state; the reader's own open/close choice belongs to the current state.
_Avoid_: "reasoning row" for the host row; "process group" when only the leaf is meant.

**运行行 (Running line)**:
The host's own row while a turn works, marked `[data-chat-running]`. The theme writes `data-dsc-running-line` on the row and the phrase and clock on the row's inline content strip; the sheet hides the host's words inside that strip and paints from the attributes, so the host's row, whale, live region and clock stay its own (ADR 0023). With the host chat target present the phrase names the call in flight (ADR 0033).
_Avoid_: "status bar" for the row; "spinner" when the line is meant.

**等待徽标 (Overtime badge)**:
The `暂未响应` / `No response yet` mark on a running row whose open turn has produced no reasoning, reply or call for ten seconds. It is the row's `::after`, drawn only while `data-dsc-running-waiting` is set.
_Avoid_: "timeout error" (nothing failed; the turn is still open).

**工具行 (Tool row)**:
The host's own flow row for one tool call, marked `[data-chat-flow-kind="tool-call"]`. The theme writes no selector inside it; while it reports `data-state` `preparing`/`running` or `data-cordis-status="client-pending"` the theme presses the host's own disclosure once to open it, and once to close it when the row settles (ADR 0033).
_Avoid_: "tool call card" for the row; "group" when one row is meant.