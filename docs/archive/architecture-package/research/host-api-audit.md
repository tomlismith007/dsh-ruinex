# DSH Desktop 0.2.1-rc.5 宿主扩展面审计

> 研究票：`issues/02-host-api-extension-audit.md`
> 目标插件：`dsh-deepclaude`（v1 DeepSeek workbench）
> 结论口径：只记录可在参考仓库、已安装 profile、可读宿主产物中验证的事实；无法验证的内容进入「证据缺口」。

---

## 0. 结论摘要

1. **可验证的宿主基线是真实的**：本机安装的 DSH Desktop 位于 `D:\dsh`，其 `resources/app.asar` 内 `package.json` 报告 `0.2.1-rc.5`、`dshBuildCommit = d4db512a969fccf0c5cc7ec8fe38e9c1d27af916`，`dsh/package.json` 报告 `@deepseek-ai/dsh-desktop-runtime 0.2.1-rc.5`。宿主 UI 包（`dsh-client-ui-*`）也在同一 asar 内，版本均为 `0.2.1-rc.5`。
2. **三层扩展面必须分开对待**：
   - **Slots**：公开、可组合，是 v1 新增 UI 的首选；但「单占位 slot」替换会连带销毁其声明的子 seats。
   - **Services/ports**：公开服务，缺失时 Cordis 注入失败或返回 `undefined`；必须按 feature 拆分注入，不能把整插件押在一个服务上。
   - **Host-owned DOM**：语义 `data-*` / ARIA 是稳定缝；CSS Module 类名按构建重新哈希，只能进「按构建前缀表」。
3. **Windows rc.5 的哈希前缀与 rc.3 Windows 表完全一致**：对 `host-builds.ts` 里 24 个 authored prefix 逐一在 rc.5 Windows 包中比对，24/24 都能找到同一模块、同一 hash（如 `_6Qf49G_ -> mP3x-q_`、`ST7X_W_ -> an3WzG_`、`_7514NG_ -> GAkraW_`）。因此 rc.5 Windows 可复用现有表；但构建 id/diagnostics 应更新为 rc.5。
4. **macOS rc.5 未验证**：本机只有 Windows 安装产物，没有 macOS `app.asar`；rc.3 的 macOS 表与 Windows 表不同，不能假设 rc.5 macOS 与 Windows 相同。
5. **交互式问题卡没有公开组件 API**：宿主 `ui-user-questions` 用 `conversation.composer` chain + 私有 `PendingQuestion` 类接管；公开的只有 `userQuestionPanels` capability、`remote.userQuestions.attachWait/answer`、`conversation.plan-review.actions` 列表和 `[data-question-key]` DOM。v1 建议 **CSS 化宿主卡 + 计划审查动作 slot**，不要在 v1 重写答题卡。
6. **`dsh-claude-style` 的选择器不是 rc.5 契约**：它基于 `0.2.1-alpha.1`/rc.2，使用的 `data-option-row`、`data-markdown-variant`、`data-holding` 在 rc.5 中不存在；只能借设计模式，不能直接复制选择器。

---

## 1. 证据基础与方法

### 1.1 一手产物

| 产物 | 路径 | 说明 |
| --- | --- | --- |
| 已安装宿主 | `D:\dsh\resources\app.asar` | Windows 安装目录；`version` 文件是 Electron 44.7.0，asar 内是 DSH rc.5 |
| 宿主 app 清单 | `D:\dsh\resources\app.asar!/package.json` | `version: 0.2.1-rc.5`，`dshBuildCommit: d4db512a…` |
| 宿主 runtime 清单 | `D:\dsh\resources\app.asar!/dsh/package.json` | `@deepseek-ai/dsh-desktop-runtime 0.2.1-rc.5` |
| Windows 安装包 | `C:\Users\tom\AppData\Local\@deepseek-aidsh-desktop-updater\pending\deepseek-harness-0.2.1-rc.5-win-x64.exe` | 仅证明 rc.5 安装包存在，未解包 |
| 结构参考仓库 | `D:\dsh-deepclaude\dsh-claude-desktop-theme` | MIT，slots + ports + compat 结构基线；`engines.dsh = 0.2.1-rc.3 || 0.2.1-rc.5` |
| 设计参考仓库 | `D:\dsh-deepclaude\dsh-claude-style` | alpha.1/rc.2 口径；设计模式参考，不是 rc.5 契约 |

> 行号约定：`app.asar!<entry>:<line>` 的 line 是「把该 entry 的 bundle 文本按 `\n` 展开后的行号」；asar 本身不是文本文件，没有传统行号。

### 1.2 读取方式（只读）

- 用参考仓库自带的零依赖 asar reader（`dsh-claude-desktop-theme\scripts\lib\host-prefixes.mjs:19` 的 `readAsar`）读取 header 与指定 entry。
- 用 `asarModules` / `parseClassMaps` 提取每个 `lib/client.js` 内嵌 CSS Module 的 `hash -> locals` 映射。
- 逐包读取 `README.md`（官方包文档）与 `lib/client.js`（真实实现），交叉验证 slot 声明、服务方法、DOM 属性。
- 未运行应用、未注入脚本、未修改宿主或插件文件。

### 1.3 证据强度

| 级别 | 含义 | 本报告用途 |
| --- | --- | --- |
| A | 官方 README + rc.5 实现代码 + 参考仓库实测三方一致 | 可作为 v1 契约 |
| B | rc.5 实现代码可直接读出，但无官方类型/文档承诺 | 可作为实现依据，需 probe |
| C | 仅 README 描述，rc.5 代码未逐行确认 | 需在实现期验证 |
| D | 参考仓库经验，未在 rc.5 复核 | 只能作为线索 |

---

## 2. Slots 与契约

### 2.1 注册模型（rc.5）

所有 slot 由父级注册时的 `children` 表声明；子项注册必须命中已声明名称，否则抛错：

- `ctx.slots.register(options, Component)`，options 关键字段：`name`、`id`（list）、`key`（keyed/chain）、`order`（list）、`priority`（single/keyed 抢占）、`locale`、`store`、`inject`、`select`（chain）、`children`。
- `ctx.slots.inject(name, () => register(...))`：**等声明出现才执行**，声明消失时自动释放；这是可选特性最安全的门控方式。
- **single slot 同 priority 只能有一个注册**，重复会抛 `single slot "..." already has a registration`；**keyed 同 key 同 priority 也只能有一个**；list 可多个，按 `order` 排序。
- **priority 数值最小者渲染**（rc.5 源码错误信息原文：`register at a different priority to shadow it (lowest renders)`）。参考仓库用 `priority: -10` 覆盖默认 `0` 的 corner 占位。
- slot scope：`root` / `session` / `session-maybe`。**strict `session` 在没有绑定时渲染会抛 `SlotAssemblyError`**；`session-maybe` 用 absent 投影，允许无会话。
- 每个 outlet 输出 `<div data-slot="<name>" style="display:contents">`（inline slot 用 `<span>`）。`data-slot` 是官方明确的 Anchor contract；包装层**不产生盒子**，不能把背景/尺寸/边框直接挂到它上面。
- 重新渲染：outlet 通过 `useSyncExternalStore` 订阅 slot 版本（`dsh-client-ui-renderer/lib/client.js:1124`）；条目自身还受 `store`、标准 hooks、宿主 owner props 变化驱动。注册/注销 list 条目会重渲染该 list；single/keyed 替换会重渲染该 cell。

证据：

- `D:\dsh\resources\app.asar!/dsh/node_modules/@deepseek-ai/dsh-client-ui-renderer/lib/client.js:1116`（`ANCHOR_STYLE = { display: "contents" }`）
- 同文件 `:1124`（`"data-slot": slotKey`）
- `D:\dsh\resources\app.asar!/dsh/node_modules/@deepseek-ai/dsh-web-frontend/dist/assets/index-BXV-oxvX.js:487413`（注册校验与 “lowest renders” 文案）
- `D:\dsh-deepclaude\dsh-claude-desktop-theme\src\client\compat\slots.ts:2`（16 个 slot 名称清单，与 rc.5 声明一致）
- `D:\dsh-deepclaude\dsh-claude-desktop-theme\docs\research\stable-host-hooks-migration.md:38`（官方 `[data-slot]` Anchor contract 说明）

### 2.2 逐 slot 契约

下表「props」是宿主调用 outlet 时的 owner props；「inject」是该 slot 注册项可拿到的派生 props（来自声明方的 `inject` 或条目自己的 `inject`）。

#### `sidebar`

- 声明：`ui-layout` root 的 single child，scope root（`dsh-client-ui-layout/lib/client.js:624`）。
- 占位者：`ui-sidebar`（`dsh-client-ui-sidebar/lib/client.js:612`）。
- props：`{ collapsed: boolean, width: number }`（layout `:301`）。
- 子 seats（由占位者声明，替换 `sidebar` 即全部消失）：`sidebar.brand.mark`、`sidebar.brand.name`、`sidebar.toggle.badge`、`sidebar.panellist`、`sidebar.panellist.actions`、`sidebar.workspaces`、`sidebar.settings`、`sidebar.footer.action`（sidebar `:612` 起）。
- 重新渲染：sidebar 折叠/宽度变化、panel 注册变化、locale 变化。
- 稳定性：名称在 rc.5 存在；官方 README 明确「替换 sidebar 会替换整列，原占位组件声明的内部 seats 随生命周期消失」。
- 建议：**不替换**；通过 `sidebar.*` 子 seat、`sidebar.panellist`、`sidebar.footer.action` 和 CSS 变量做品牌化。

#### `sidebar.workspaces`

- 声明/占位：`ui-sidebar` 声明，`ui-workspace` 注册（`dsh-client-ui-workspace/lib/client.js:5222`）。
- props：无专属 owner props；注册 `inject` 提供 `createWorkspace`、`hooks.directoryFlow` 等。
- 子 seats：`sidebar.workspaces.directoryFlow`（single root）、`sidebar.workspaces.session.menu.item`（list root）、`sidebar.workspaces.session.row.action`（list root）、`sidebar.session.row.leading`（list root）、`sidebar.session.row.hover`（list root）（workspace `:5222` 起；`sidebar.session.row.leading` 在 `:2307`）。
- 稳定性：单占位；替换会失去整个 Workspace/Session 浏览器。
- 建议：**不替换**；用子 list seats 加行内动作/状态，用 `[data-row-key]` 做 CSS。

#### `sidebar.settings`

- 声明：`ui-sidebar`；占位：`ui-settings-general`（`dsh-client-ui-settings-general/lib/client.js:1240`）。
- 内容：底部 Settings 触发行 + 设置面板壳（`settings.*` 子 slots 由 `ui-settings` 声明）。
- 稳定性：单占位；替换会移除全部设置入口与面板。
- 建议：**不替换**；设置项通过 `settings.section` / `settings.general.item` 扩展。

#### `main`

- 声明：`ui-layout` root 的 **keyed** child，scope root（layout `:624`）。
- props：`{}`；渲染 key 由 `layout.panelInfo.activePanelId ?? "conversation"` 决定（layout `:119`）。
- 占位：`ui-conversation` 注册 `key: "conversation"`（conversation `:20236`）。
- 稳定性：keyed 公开扩展点；`ctx.layout.selectPanel(id)` 选择，未知 key 抛错且不改变当前 panel。
- 建议：用于新增全局 panel（如工作台页），不要顶掉 `conversation` key。

#### `main.conversation`

- 声明：`ui-conversation` 在 `main` 的 keyed 条目下声明为 single，scope `session-maybe`；子 `conversation.header`（single session-maybe）（conversation `:19930` 起）。
- props：`{}`；组件 `ConversationRoot` 接收标准 props（`renderSlot`、`useSession`、`useSessions`、`useConversation`、`usePanelInfo`、`t` 等）。
- 稳定性：单占位；替换等于替换整个 Conversation 根（header + content + composer）。
- 建议：**不替换**。

#### `conversation.header`

- 声明：`main.conversation` 的 single child，scope `session-maybe`（conversation `:20038`）。
- props：`{}`；内部渲染 `conversation.header.leading` 与 `conversation.session.header`，并给后者传 `{ hideChrome: blank }`（conversation `:17973`）。
- 稳定性：单占位；替换会失去 host 的窗口拖拽行、leading 与 session header 接线。
- 建议：不替换；用其子 slots。

#### `conversation.session.header`

- 声明：single，scope `session`（conversation `:20051`）。
- props：`{ hideChrome: boolean }`；`hideChrome` 在 blank 会话为 true，此时宿主隐藏 title/actions/utilities/tabs，只保留 leading 与 corner。
- 子 slots：`conversation.session.header.lineage`（single session）、`.actions`（list session）、`.utilities`（list session）、`.corner`（single session）、`.views.actions`（list root）。
- 稳定性：单占位；替换等于重画标题行、动作区、View tabs。
- 建议：不替换；只追加 actions/utilities/corner。

#### `conversation.session.header.actions`

- kind/scope：list / session。
- props：`{}`；注册 `inject` 获得 `(sessionId, actions)` 派生值：`hooks.conversationViews`、`entryPins`、`entryActions`、`setPinned`、`open(id)`、`selectView(view)`（conversation `:20051` 起）。
- 原生占位：`agent-team` order -20、`agent-preset` order -10、`job-list` order 20（各包注册）。
- 稳定性：list 追加安全；同 `id` 重复会冲突。
- 建议：状态/模式切换放这里，取负 order 靠左。

#### `conversation.session.header.utilities`

- kind/scope：list / session。
- 原生占位：`open-in-app` -10、`schedule-catalog` -5、`session-log-download` 0。
- 参考仓库在其间插入 terminal -3、browser -2、folder -1（`dsh-claude-desktop-theme\src\client\features\conversation\header-actions\entries.ts:24`）。
- 稳定性：list 追加安全；blank 会话整体隐藏。
- 建议：v1 的右侧工作台入口、成本/上下文入口优先放这里（若不用 corner）。

#### `conversation.session.header.corner`

- kind/scope：single / session。
- 原生占位：`ui-sidebar-right` 的 `ExpandButton`，默认 priority 0（sidebar-right `:4904` 附近的 `disposeExpand`）。
- 参考仓库用 `priority: -10` 抢占该 cell（`dsh-claude-desktop-theme\src\client\compat\slots.ts:24` 的 `OVERRIDE_PRIORITY`）。
- 风险：抢占后必须自己实现「右栏折叠后的重新进入」；`dsh-better-sidebar` 也使用该 seat。
- 建议：**v1 不抢占**；保留原生 expand，把工作台按钮放 utilities。

#### `conversation.composer.bar`

- 声明：`conversation.content` Factory 的 single child，scope `session-maybe`（conversation `:20093`）。
- props（宿主渲染 InputBar 时传入）：`variant: "hero" | "composer"`，以及按状态出现的 `disabled`、`placeholder`、`workspacePickerOpen`、`onRequestWorkspace`、`blocked`（conversation `:17960` 起）。
- 子 slots：`conversation.input.attachments`（single session-maybe）、`.overlay`（list session）、`.permission`（single session）、`.left`（list session）、`.plan`（single session）、`.right`（list session）、`.model`（single session）、`.activity`（single session）、`conversation.composer.dock`（list session）（conversation `:20093` 起）。
- 注册 `inject` 提供：`keyboard`、`addFiles`、`removeAttachment`、`resolveDraftAttachments`、`retryFileUpload`、`toggleCommandMenu`、`stop`、`hooks.stopShortcut/busyEnter/fileUploads/notices/lexicon/menuLauncher`（conversation `:20093` 起）。
- 稳定性：单占位；替换等于重写整个输入卡（编辑器、附件、工具行、发送）。
- 建议：**不替换**；所有 composer 定制都走子 slots。

#### `conversation.input.dock`

- kind/scope：list / session；owner props `{ session, input }`（`zone`，conversation `:17844`，渲染点 `:17920`）。
- 原生占位：`todo` order 0（conversation `:753279`）、`queue` order 20（conversation `:629553`）。
- 稳定性：list 追加安全；条目在 composer 卡片上方，随会话投影变化。
- 建议：工作台状态条、成本/计划提示可追加；不要移除 todo/queue。

#### `conversation.composer.dock`

- kind/scope：list / session；owner props `{}`（conversation `:19362`）。
- 原生占位：`activity` order 0、`usage` order 1（ui-chat `:13349`）。
- 稳定性：list 追加安全；已被 `dsh-cost-meter` 等第三方使用。
- 建议：成本/上下文读数优先复用第三方；主题只加品牌化外壳。

#### `tool.call.toolview`

- kind：keyed；`key` = wire tool name；声明/占位：`ui-tool`（`dsh-client-ui-tool/lib/client.js:2423`）。
- props：`ToolCallOwnerProps`：`callId`、`toolName`、`phase`（preparing/start/result 及其 block）、`cwd`、`home`、`loadImage`、`openFile`、`inspect`；PTC dispatch block 带 `parentCallId`（ui-tool README `:36` 起；`Declared optional capabilities` 在 `:96`）。
- 重新渲染：每个 phase block 单独 memo；参数/结果变化只替换变化的 block。
- 稳定性：官方为「业务包注册自己的工具视图」设计的 keyed 扩展点；注册未声明的 key 不会命中。
- 建议：只给 DeepSeek 自有/新工具注册 key；内置 bash/read/write/edit 等用 CSS。

#### `shell.leading`

- kind/scope：single / root；声明 `ui-layout`（`:624`），占位 `ui-sidebar` 的 `HeaderLeadingControls`（sidebar `:48`）。
- props：`{}`。
- **只在 `darwin && sidebarCollapsed` 时挂载**（layout `:314`、`:320`），Windows 永不渲染。
- 稳定性：macOS-only 窗口 chrome seat；不能作为跨平台品牌入口。
- 建议：macOS 专用（traffic lights 旁）；Windows 用 `data-windows-titlebar` 与 sidebar 顶部条。

#### `shell.overlay`

- kind/scope：list / root；声明 `ui-layout`（`:624`）。
- props：`{}`；overlay layer `z-index:20; pointer-events:none`，其直接子元素 `pointer-events:auto`（layout `:624` 区块 CSS）。
- 现有占位：chat quota notice、settings、schedule、workspace、plugin manager、session info、composer pet 等。
- 稳定性：list 追加安全；覆盖层会盖住整个 frame，必须自行控制命中区域与层级。
- 建议：浮动面板/品牌装饰；每个 scope 只保留一个 MutationObserver（质量门）。

#### 相邻但未在票内的 seats

- `shell.bottom`：single root，全宽底栏，占位者自管高度；v1 若自绘底栏可用，但 `dsh-better-sidebar` 已自绘底部工作台，避免双底栏。
- `rightbar`：single root，占有者是 `ui-sidebar-right`；props `{ width, viewportWidth, canShow }`（layout `:339`）。不要替换，使用 `ctx.sidebarRight`。

### 2.3 slot 使用结论

| 类别 | slots | 结论 |
| --- | --- | --- |
| 可安全追加 | `conversation.session.header.actions/utilities`、`conversation.input.dock`、`conversation.composer.dock`、`conversation.input.left/right/overlay`、`sidebar.panellist`、`sidebar.footer.action`、`sidebar.session.row.*`、`shell.overlay` | v1 主战场 |
| 可替换但成本高 | `conversation.input.model`、`conversation.input.permission`、`conversation.input.plan`、`conversation.input.attachments`、`tool.call.toolview`（内置 key） | 单 seat 组件，需自己接服务 |
| 只可接管、不可轻替 | `conversation.session.header.corner`（-10 抢占）、`conversation.composer` chain | 需接管原生职责 |
| 禁止替换 | `sidebar`、`sidebar.workspaces`、`sidebar.settings`、`main.conversation`、`conversation.header`、`conversation.session.header`、`conversation.composer.bar` | 会丢失宿主接线与子 seats |

---

## 3. Services 与 Ports

### 3.1 服务表

| 服务 | 读/写形状 | 缺失时的失败模式 | 证据 |
| --- | --- | --- | --- |
| `ctx.slots` | `register` / `inject` / `entries` / `subscribe` / `provideRoot` | 不存在则插件无法挂任何 UI；`ctx.inject(['slots'])` 不激活 | renderer `:1124`；参考 `adapter.ts:216` |
| `ctx.theme` | `getTheme()`、`setTheme(id)`、`overrideTokens(source, { token: { light, dark } })`、`ctx.on('theme/change')` | 不能下发 token；主题退回插件自有 CSS 变量 | theme `:1636`、`:1693`、`:1712`；参考 `adapter.ts:46` |
| `ctx.locale` | `register(ns, { zh, en })`、`bind(ns)`、`addLanguage({ id, label, fallback })`、`resolveText(text)` | 无翻译，显示 key；`t` 仍可存在但为 fallback | locale README `:38`；theme client 各包 `NS` 注册 |
| `ctx.configForms` | `get(entryId)` → `{ getSnapshot, subscribe, set, unset, mutate }`；`whileServed(namespaces, register)`；`describe()` | `status: 'unavailable'`；写返回 false；设置页不出现 | settings `:1270`；settings README `:34` |
| `ctx.sessions` | `list.getSnapshot()/subscribe`（`phase/ids/byId/projectionsBySession/current`）；`retain/using/binding/scope/scopeOf/subagentAddress/refreshProjections` | 无会话目录；依赖它的 port 返回 null；宿主原生会话仍渲染 | api-session-controller client `:3612`、`:3840` |
| `ctx.workspaces` | `list` snapshot（`phase/items/...`）+ `create/rename/delete/insertBefore/archiveSession/pinSession/...` | 工作区相关特性关闭；原生列表仍在 | workspace controller `lib/types/client/service.js`；workspace README `:240` |
| `ctx.uiWorkspace` | `openSession(target)`、`openWorkspace(id, beforeOpen?, options?)`、`startSession(draft, options?)`、`forkSession(id)`、`connectWorkspace(id, options?)` | 导航/新建会失效；不能自行拼 URL | ui-workspace client `:1380`、`:1471`；workspace README `:240` |
| `ctx.uiSession` | `provide(descriptor)`、`registerPendingInteraction(precedence)`、`source/bindingSource/current`；标准 hooks：`useSession`、`useProjection(key)`、`sessionId` | strict session slot 渲染抛 `SlotAssemblyError`；`session-maybe` 用 absent | ui-session `:876`、`:757`（`BUILTIN_SOURCE`） |
| `ctx.uiConversation` | `events.register`、`views.register`、`groups`、`userText`、`binding`、`inspectSystemPrompt/inspectRequestPrompt`、`imageUrl(sessionId, attachment)` | Conversation 组装不存在；宿主会话本身也不存在 | conversation README `:31`、`:51`、`:65` |
| `ctx.conversation`（session scope） | `send`、`sendSession`、`updateQueue`、`input.for(actx).notify`、`fileUploads`、`draftAttachments`、`releaseDraftAttachments` | 通过 `ctx.sessions.scope(id).get('conversation')` 取；缺失时 composer 动作抛错 | conversation client `:181xxx`（`ConversationController`）、`:193090`（`updateQueue`） |
| `ctx.layout` | `selectPanel(id)`、`toggleSidebar()`、`openRightbar(track, fullscreen)`、`closeRightbar()`、`panelInfo` | 不能切换 panel / 右栏；原生布局仍在 | layout `:622`；layout README `:30` |
| `ctx.remote` | `$on(event, cb)`、`$mount(contribution)`；命名空间：`session`、`workspace`、`settings`、`commands`、`schedule`、`pluginManager`、`permissionPresets`、`userQuestions`、`subagents`、`goal`、`pluginInventory` 等 | 对应 RPC 功能关闭；`remote.commands.execute` 不可用 | api-remotes README `:35`；`dsh-api-remotes/lib/client.js`（各 contribution） |
| `ctx.sidebarRight` | `openResource(address, options?)`、`openTab(kind, options?)`、`close(tabId)`、`active()`、`isExpanded()`、`toggleExpanded()`、`toggleFullscreen(target)`、`focus(tabId)`、`split(paneId?)`、`float(tabId, rect?)`、`dock(paneId)`、`mounted`、`openTabs`、`focusedTarget/commandTarget/isTargetCurrent` | 右栏入口/工作台按钮不注册；原生右栏保留 | sidebar-right client `:4904`；README `:93` |
| `ctx.sidebarRightTabs` | `register({ id, kind, patterns?, priority?, canOpen?, title, guide?, keepMounted? })`、`get(kind)`、`subscribe` | 无法知道某视图是否存在；不能显示死按钮 | sidebar-right client `:4965`；README `:86` |
| `ctx.modelDirectories` | `directoryFor(sessionId)` → `{ store, load, select }`；`select({ provider, model, reasoningEffort? })` | 模型选择器不可用；宿主原生 seat 仍在 | model-selection client `:999`；参考 `model-controls/mount.ts:30` |
| 推理等级（无独立服务） | 属于 `directory.select` 的 `reasoningEffort`；`modelSelection` 投影读当前值 | 与模型选择同命运 | api-remotes client `:13639`（`modelSelection.lastUsed/next.reasoningEffort`） |
| 权限 | 读：`permissions.currentValue` 投影 + `remote.permissionPresets.catalog()`；写：提交 `/permission <preset>` 命令 | 无 catalog 或无投影时隐藏控件；不要本地伪造 | api-remotes client `:13651`；permission-presets README `:32` |
| 上下文投影 | `ctx.sessions.list.getSnapshot().projectionsBySession[id].values`：`contextPressure`、`contextBreakdown`、`todos`、`inbox`、`modelSelection`、`permissions`、`subagentCatalog`、`sessionListMetadata`、`imageLimits` | 返回 null；不要自行重算 | api-remotes client `:13607`、`:13614`、`:13639`、`:13651`、`:13705`；参考 `adapter.ts:180` |
| 附件 | slot `conversation.input.attachments`（owner props：`attachments/canAcceptDrop/onAddFiles/onRemoveAttachment/uploads/onRetryFile/dropLimits`）；`ctx.conversation.fileUploads/draftAttachments`；`ctx.uiConversation.imageUrl` | 保留原生附件栏 | conversation `:19204`；attachment README `:20` |
| 交互问题卡 | `ctx.get('userQuestionPanels')` → `{ reveal(sessionId, callId), review(sessionId, callId, record) }`；`remote.userQuestions.attachWait/answer`；chain `conversation.composer`；`conversation.plan-review.actions` | capability 不存在时 tool 行只展开文本；卡不出现 | ui-user-questions client `:1909`、`:1916`、`:1773`；README `:50` |
| 计划/任务提示 | `conversation.input.plan`（single session，plan chip）；`todos` 投影 + `conversation.input.dock` 的 `todo` dock；`conversation.plan-review.actions`；plan artifacts DOM `[data-plan-*]` | 无 chip / 无 dock；宿主仍可渲染 plan 工具卡 | ui-plan client `:700`；conversation `:753279`；ui-user-questions `:557` |

### 3.2 缺失服务时的注入策略

Cordis 的 `inject` 是**硬依赖**：顶层 `export const inject = [...]` 里任一服务不存在，整个插件不会 `apply`。参考仓库把 15 个服务全部放在顶层（`dsh-claude-desktop-theme\src\client\apply.ts:81`），这在本机可用，但对 v1 过于脆弱。

v1 应采用：

```ts
// 顶层只保留真正不可缺的
export const inject = ['slots', 'theme', 'locale']

// 每个 feature 在自己的 scope 内声明
ctx.inject(['sessions', 'uiSession'], scope => { ... })
ctx.inject(['sidebarRight', 'sidebarRightTabs'], scope => { ... })
```

- 可选服务用 `ctx.inject([...], cb)`：缺失时 `cb` 不执行，静默降级。
- capability 用 `ctx.get('userQuestionPanels')`：返回 `undefined`，不要断言。
- `slots.inject(name, cb)`：声明方插件不存在时 `cb` 永不执行；这是 slot 特性的天然门控。
- 绝不在顶层断言 `ctx.theme!` 或 `ctx.sessions!`。

### 3.3 组合建议（与 v1 组件对应）

| v1 组件 | 首选面 | 说明 |
| --- | --- | --- |
| 模型选择器 / Effort | `conversation.input.model`（single，-10 抢占）+ `ctx.modelDirectories` | 复用宿主目录与 `select`，不重建 catalog |
| 权限选择卡 | `conversation.input.permission`（single）+ `remote.permissionPresets.catalog()` + `permissions` 投影 + `/permission` 命令 | 不自建权限状态 |
| 上下文环/分解 | `contextPressure/contextBreakdown` 投影 + host ContextMeter DOM（`[data-composer-stat]` 区域） | 宿主无公开 ring API；参考仓库用 DOM port 拦截 |
| 附件栏 | `conversation.input.attachments`（single）+ owner 回调 | 可直接替换视觉，保留宿主上传 |
| 计划 chip | `conversation.input.plan`（single）+ `remote.commands.execute('/plan off')` | 参考 ui-plan |
| 计划审查 | `conversation.plan-review.actions`（list） | 只加动作，不换卡 |
| 问题卡 | `[data-question-key]` CSS + `conversation.plan-review.actions` | v1 不重写 |
| 成本/上下文读数 | `conversation.composer.dock`（list）或第三方 `dsh-cost-meter` | 避免重复实现 |

---

## 4. Host-owned DOM Surfaces（无公开服务）

### 4.1 稳定 vs 不安全

**稳定（可作为选择器契约）**

- `data-slot="<slot>"`：官方 Anchor contract；`display:contents`，只做作用域锚点。
- 语义 `data-*`（宿主为功能/测试写的，跨构建不变）：见 4.2 表。
- `role` / `aria-*`：`role="treeitem"`、`aria-selected`、`aria-expanded`、`role="radio|checkbox"` + `aria-checked`、`aria-labelledby`。
- 文档/主题标记：`html[data-platform]`、`html[data-windows-titlebar]`、`html[data-fullscreen]`、`html[data-ds-theme-source]`、`body[data-ds-dark-theme]`。
- CSS 变量：`--dsw-alias-*`、`--dsw-specific-sidebar-fill`、`--dsh-*`（frame clearance、composer 宽度等）。
- 静态前端类：`_markdown_1ypvv_5`、`_item_4ub78_90` 等（`dsh-web-frontend` 静态 bundle，跨桌面构建相同）。

**不安全（不要写进主题契约）**

- CSS Module 哈希类：`an3WzG_root`、`GRgSLq_input`、`mtg9ga_newSession` 等，按构建重新哈希。
- 内部元素层级/嵌套、`>*:nth-child()` 结构推断。
- 本地化文案匹配、SVG path 匹配。
- `_root` / `_body` 后缀猜测。
- 第三方插件 DOM（`dsh-better-sidebar`、`dsh-context`、`dsh-cost-meter` 的类名不属宿主契约）。

**半稳定（可用但必须 probe）**

- 功能型 `data-*`（`data-chat-flow-kind`、`data-turn-process`、`data-rightbar-collapsed` 等）：语义明确、跨构建不变，但官方没有像 `data-slot` 那样写锚点承诺；仍优于 class。

### 4.2 表面表

| 表面 | 稳定标记 | 归属/实现 | 公开服务？ | 结论 |
| --- | --- | --- | --- | --- |
| Markdown / 代码 / 表格 | `._markdown_1ypvv_5`（静态）、`[data-code-block-content]`、`[data-code-preview]`、`[data-document-markdown]`、`--dsw-font-markdown-*` | ui-primitives / ui-chat AssistantMarkdown / document preview | 无 | CSS + token；不要重写 Markdown |
| 流式行 | `[data-streaming]`、`[data-chat-running]`、`[data-chat-following-tail]`、`[data-shimmer-decoration]` | ui-chat | 无 | CSS；`data-chat-running` 是状态锚点 |
| 过程行 | `[data-step-process]`、`[data-step-process-body]`、`[data-step-process-content]`、`[data-process-activity]`、`[data-turn-process]`、`[data-chat-group-part="reasoning|response"]`、`[data-group-expanded-mode]` | ui-chat process/group | 无 | CSS + 少量属性 |
| 工具调用卡 | `[data-chat-call-id]`、`[data-chat-flow-kind="tool-call"]`、`[data-tool]` | ui-tool / ui-chat | `tool.call.toolview` keyed slot | 内置卡 CSS；新工具加 key |
| 问题卡 | `[data-question-key]`、`[data-question-reply]`、`[data-reply-outcome]`、`[data-plan-review-key]`；选项 `role=radio|checkbox` + `aria-checked` | ui-user-questions | 仅 capability，无组件 API | CSS + plan-review actions |
| 顶栏/标题动作 | `[data-conversation-header-leading]`、`[data-conversation-header-corner]`、`[data-conversation-tabs]`、`[data-conversation-session]` | ui-conversation | actions/utilities/corner slots | 追加 slot；标题 crumb 只 CSS |
| 侧栏行 | `[data-row-key^="session:"]`、`[data-row-key^="workspace:"]`、`role=treeitem`、`aria-selected`、`aria-expanded`、`[data-session-schedule-mark]` | ui-workspace | 子 slots | CSS + 子 slots |
| 右栏 pane | `[data-rightbar-col]`、`[data-rightbar-collapsed]`、`[data-rightbar-fullscreen]`、`[data-rightbar-instant]`、`[data-sidebar-right-panel]`、`[data-sidebar-right-open]`、`[data-sidebar-right-session]`、`[data-dockkit-*]` | ui-layout / ui-sidebar-right / dockkit | `ctx.sidebarRight` | port + pane tab slot |

### 4.3 rc.5 Windows 哈希实测（关键样本）

| 模块 | authored prefix | rc.5 Windows hash | 代表类 |
| --- | --- | --- | --- |
| AppFrame | `_6Qf49G_` | `mP3x-q_` | `mP3x-q_frame`、`mP3x-q_sidebarCol`、`mP3x-q_rightbarCol` |
| ConversationRoot | `ST7X_W_` | `an3WzG_` | `an3WzG_root/body/scrollBody/composerSeat/header/tabs` |
| InputBar | `yhfFVG_` | `GRgSLq_` | `GRgSLq_card/input/placeholder/tools/row/trailing` |
| SidebarRoot | `_3WPZCG_` | `wtg9ga_` | `wtg9ga_root/collapsed/newSession/panelRow/settingsArea` |
| WorkspaceBrowser | `_7514NG_` | `GAkraW_` | `GAkraW_root/list/groupSection/sectionHeader` |
| ChatView | `-gRAhq_` | `cr4P6W_` | `cr4P6W_scroll/column/flowItem/toBottom` |
| AssistantMarkdown | `gKv1-q_` | `xMeOpW_` | `xMeOpW_root/body` |
| Tool detail | `Q2dzhW_` | `hKdVjq_` | `hKdVjq_bodyWrap/codeBody/diffBody` |
| ContextMeter | `y0jqnG_` | `A6Bq1a_` | `A6Bq1a_trigger/panel/percent` |
| ModelSelect | `cl2Rlq_` | `_9r0rkG_` | `_9r0rkG_trigger/triggerLabel/triggerEffort` |
| QuestionComposer | — | `wnLwla_` | `wnLwla_card/frame/options/checkbox` |
| PlanReviewPanel | — | `?`（未单独取） | `[data-plan-review-key]` 更稳 |

> 24 个 authored prefix 全部在 rc.5 Windows 中命中同一模块；`host-builds.ts` 的 `WINDOWS_BUILD` 表在 rc.5 Windows 上可直接复用。

### 4.4 禁止事项

- 不要用 `_markdown_1ypvv_5` 之外的 Markdown 内部类（如 `an3WzG_*`）做正文排版。
- 不要把 `[data-slot]` 当盒子加背景/尺寸；它是 `display:contents`。
- 不要用 `:has()` 去猜第三方卡结构；第三方 DOM 无契约。
- 不要以文本/语言匹配按钮（中英切换会失效）。
- 不要用 `data-option-row`（rc.5 不存在；`dsh-claude-style` 的 alpha.1 选择器）。

---

## 5. Build / Version / Platform Detection

### 5.1 平台标记

| 标记 | 写入者 | 时机/值 | 证据 |
| --- | --- | --- | --- |
| `html[data-platform]` | Electron preload `markDocumentPlatform()` | `process.platform`（`darwin` / `win32`）；document root 不存在时等 `DOMContentLoaded` | `app.asar!/lib/preload-app.cjs:52` |
| `html[data-windows-titlebar]` + `--dsh-windows-titlebar-height: 40px` | preload `syncWindowsAppearance()` | 仅 win32 | preload `:577` |
| `html[data-fullscreen]` | preload `syncWindowFullscreen()` | macOS/Windows 全屏 IPC | preload `:52` 后 |
| `html[data-ds-theme-source]` | ui-layout theme presenter | `light` / `dark` / `system` | layout `:27678` 区域 |
| `body[data-ds-dark-theme]` | ui-layout theme presenter | 深色时存在 | layout `:27678` 区域 |
| `window.__DSH_HOST_PATHS__` | preload | `{ pathFor(file) }` | preload `:36525` |
| `window.dshPlatform` / `dshDesktopBoot` | preload | 桌面桥 | preload `:36525` |

### 5.2 构建身份

- **版本与 commit 只在 asar 内**：`package.json.version`、`package.json.dshBuildCommit`、`dsh/package.json.version`。
- **渲染进程没有版本全局**：rc.5 的 `dsh-web-frontend/dist/index.html` 没有注入 `DSH_CLIENT_VERSION`；`index-BXV-oxvX.js` 中也没有 `DSH_CLIENT_VERSION` / `dshBuildCommit`。`sidebar` 的 build badge 读的是宿主侧注入的配置，不是 window 全局。
- 因此**运行时只能靠 DOM 识别构建**：`data-platform` + frame class；版本/commit 用于构建表元数据与诊断，不用于运行时分支。

### 5.3 Supported-build table + runtime probe

推荐结构：

```ts
interface HostBuild {
  id: string            // dsh-0.2.1-rc.5-d4db512a-win32
  platform: 'win32' | 'darwin'
  frameClass: string    // mP3x-q_frame
  hostVersion: string   // 0.2.1-rc.5
  commit: string        // d4db512a...
  prefixes: Record<string, string>
}
```

识别算法（沿用参考仓库 `host-builds.ts:197` 的三态）：

1. 读 `document.documentElement.dataset.platform`；无 frame 时按平台猜一个表，状态 `pending`。
2. 找 `[data-slot="root"] > div`（frame）；取其 class 与表中 `frameClass` 比对。
3. 命中 → `identified`，用该表重写插件 CSS / 选择器。
4. frame 存在但不命中 → `unknown`：**保留 token 覆盖与 slot UI，关闭依赖哈希类的 CSS**，只报一次诊断。
5. 缓存到 `WeakMap<Document, HostBuild>`，避免重复判断。

**同时做语义 probe**（即使 unknown 也执行）：

```ts
probeHost(document) => {
  frame:        !!document.querySelector('[data-slot="root"] > div'),
  sidebar:      !!document.querySelector('[data-slot="sidebar"]'),
  workspaces:   !!document.querySelector('[data-slot="sidebar.workspaces"]'),
  settings:     !!document.querySelector('[data-slot="sidebar.settings"]'),
  conversation: !!document.querySelector('[data-conversation-content]'),
  composer:     !!document.querySelector('[data-composer-seat] [data-composer-card]'),
  chat:         !!document.querySelector('[data-chat-flow-key]'),
}
```

这样「未知构建」不会让整个主题消失：token 与 slot 组件仍工作，只有宿主布局覆盖失效。

构建期流程：

1. 对每个安装包运行 `node scripts/host-prefixes.mjs --windows <app.asar>` / `--pinned <app.asar>`，从 asar 读真实前缀。
2. 把 `(platform, frameClass)` 作为 key 写入 supported-build 表；`id` 带 version+commit 便于诊断。
3. 在 CI/本地质量门里跑语义 probe（参考 `dsh-claude-style\packages\contracts\src\table.ts:93` 的 selector/probe 表模式）。

### 5.4 rc.5 实测结论与注意点

- rc.5 Windows frame = `mP3x-q_frame`，与现有 `WINDOWS_BUILD.frameClass` 相同 → 参考实现会直接识别为 Windows 构建，不会报 unknown。
- 24 个前缀全部命中 rc.5 Windows；**表可复用**，但 `id` 仍写 rc.3 会误导诊断。建议新增 `dsh-0.2.1-rc.5-d4db512a-win32` 元数据条目，`prefixes` 与 rc.3 Windows 相同；若两表 `frameClass` 相同，表查找要按「最新已验证构建优先」排序，避免永远命中旧条目。
- rc.5 macOS：无产物，**不能假设** `PIRFFq_frame` 仍成立；macOS 必须单独取 `app.asar` 刷新表。
- `scripts/host-prefixes.mjs` 默认安装路径是 `%LOCALAPPDATA%\Programs\DeepSeek Harness\resources\app.asar`；本机实际在 `D:\dsh\resources\app.asar`，需显式 `--authored`。

---

## 6. 交互式问题卡：公开 API、DOM，还是必须自建？

**结论：没有公开的「问题卡组件 API」，也不是纯 DOM；公开的是三层组合，v1 应只做 CSS 化。**

事实：

1. 实现归属：`@deepseek-ai/dsh-client-ui-user-questions` 注册 `conversation.composer` **chain** 条目，选择器是 `pendingInteraction instanceof PendingQuestion`（`ui-user-questions/lib/client.js:1916` 起）。`PendingQuestion` 是包内类，**未导出**（client bundle 末尾只导出 `apply`/`inject`）。
2. 答题通道：`ctx.remote.userQuestions.attachWait(sessionId, callId, signal)` 与 `answer` Remote 方法（`ui-user-questions:1773` 起）；`inject` 列表包含 `remote.userQuestions`（`:1638`）。这些是公开 Remote 命名空间，但「如何组合 claim / timed wait / waterfall」没有第三方文档。
3. 公开 capability：`ctx.reflect.provide("userQuestionPanels", { reveal, review })`（`:1909`），供 `ui-tool` 的 `ask_user_question` 行重新打开面板；不是给主题换卡的 API。
4. 公开子 slot：`conversation.plan-review.actions`（list session，`ui-user-questions:557`），只覆盖 plan-review 卡片的动作区。
5. 稳定 DOM：`[data-question-key]`（卡容器，`:1008`）、`[data-question-reply]`（已答气泡，`:1472`）、`[data-reply-outcome]`（`:1473`）、`[data-plan-review-key]`（plan review 卡，`:544`）；选项是 `button[role="radio"|"checkbox"][aria-checked]`（`:1080` 起）。**rc.5 没有 `data-option-row`**。

三种路线：

| 路线 | 做法 | 风险 | v1 建议 |
| --- | --- | --- | --- |
| A. CSS 化宿主卡 | 用 `[data-question-key]`、`[data-question-reply]`、ARIA 选择器 + token | 低；宿主结构变化时选择器失效 | **采用** |
| B. 只扩展 plan-review | `conversation.plan-review.actions` 加品牌按钮 | 低 | 采用 |
| C. 自建答题卡 | 以更高 priority 注册 `conversation.composer` chain，按 `pendingInteraction.kind === 'question'` 选择；复用 `remote.userQuestions` 与 `userQuestionPanels` | 高：需重实现 claim、计时、草稿、late reply、reconnect、projection 同步 | 推迟到 v1 之后，先做 live 验证 |

注意：`conversation.composer` 是 chain，宿主默认 composer 在 takeover 下方仍保持挂载；first non-null selector wins（conversation README `:122`、`:165`）。自建卡不会“替换”宿主 composer，而是覆盖显示。

---

## 7. 总表（surface | available API/slot | evidence | stability | recommended approach | fallback）

| surface | available API/slot | evidence (file:line) | stability | recommended approach | fallback |
| --- | --- | --- | --- | --- | --- |
| `sidebar` | single slot，props `{collapsed,width}` | layout `:301`、`:624`；sidebar `:612` | 名称稳定；替换破坏子 seats | 不替换；CSS/子 seats | 原生列 |
| `sidebar.workspaces` | single slot；子 seats | workspace `:5222`、`:90`、`:2307` | 单占位 | 子 seats + CSS | 原生浏览器 |
| `sidebar.settings` | single slot | settings-general `:1240` | 单占位 | 不替换；`settings.section` | 原生设置 |
| `main` | keyed slot | layout `:119`、`:624` | keyed 公开 | 新增 panel | `conversation` key |
| `main.conversation` | single `session-maybe` | conversation `:20228` | 单占位 | 不替换 | 原生会话 |
| `conversation.header` | single `session-maybe` | conversation `:20038`、`:17973` | 单占位 | 不替换 | 原生 header |
| `conversation.session.header` | single `session`，props `{hideChrome}` | conversation `:20051`、`:17973` | 单占位 | 不替换 | 原生标题行 |
| `.actions` | list `session` | conversation `:20051`；agent-preset/jobs/agent-team 注册 | list 追加 | 负 order 追加 | 原生动作 |
| `.utilities` | list `session` | conversation `:20051`；open-in-app/schedule/log-export | list 追加 | 工作台入口 | 原生按钮 |
| `.corner` | single `session` | sidebar-right `:4904`（ExpandButton） | 单占位；-10 可抢占 | v1 不抢占 | 原生 expand |
| `conversation.composer.bar` | single `session-maybe`，props variant/placeholder… | conversation `:20093`、`:17960` | 单占位 | 不替换；用子 slots | 原生输入卡 |
| `conversation.input.dock` | list `session`，props `{session,input}` | conversation `:17844`、`:17920` | list 追加 | 状态条 | 原生 todo/queue |
| `conversation.composer.dock` | list `session` | conversation `:19362`；chat `:13349` | list 追加 | 读数 | 原生 activity/usage |
| `conversation.input.model` | single `session`，props `{locked}` | conversation `:19278` | 单 seat；第三方也用 | -10 + `modelDirectories` | 原生模型 seat |
| `conversation.input.permission` | single `session`，props `{locked}` | conversation `:19268`；permission-presets `:803` | 单 seat | 自定义卡 + remote catalog | 原生权限 seat |
| `conversation.input.plan` | single `session`，props `{locked}` | conversation `:19268`；plan `:700` | 单 seat | 自定义 chip + commands | 原生 plan chip |
| `conversation.input.attachments` | single `session-maybe`，owner 回调 | conversation `:19204` | 单 seat | 自定义 rail，保留回调 | 原生附件栏 |
| `conversation.composer` | chain `session` | conversation `:20093`；ui-user-questions `:1916` | chain 公开 | 仅问题卡路线 C 使用 | 宿主 composer |
| `tool.call.toolview` | keyed，`ToolCallOwnerProps` | tool `:2423`；README `:36` | keyed 公开 | 新工具 key；内置 CSS | 通用 ToolRow |
| `shell.leading` | single root，props `{}` | layout `:314`、`:320`；sidebar `:48` | 仅 darwin+collapsed | macOS 专用 | 无（Windows 不渲染） |
| `shell.overlay` | list root，props `{}` | layout `:624`、`:351` | list 公开；pointer-events 规则 | 浮动 UI | 无 |
| `shell.bottom` | single root | layout `:624` | 单占位 | 避免与 better-sidebar 双底栏 | 无 |
| `rightbar` | single root，props `{width,viewportWidth,canShow}` | layout `:339`；sidebar-right | 单占位 | 用 `sidebarRight` | 原生右栏 |
| theme | `getTheme/setTheme/overrideTokens` | theme `:1636`、`:1693`、`:1712` | 官方服务 | token 覆盖 | 自有 CSS 变量 |
| locale | `register/bind/addLanguage` | locale README `:38` | 官方服务 | 双语字典 | key fallback |
| configForms | `get(entryId)` 表单 | settings `:1270`；README `:34` | 官方服务 | 设置 section | 不可写时只读 |
| sessions | `list` + retain/binding/scope | api-session-controller `:3612`、`:3840` | 官方服务 | 读列表/投影 | null port |
| workspaces | `list` + 命令 | workspace controller service.js | 官方服务 | 只读列表 | 原生 |
| uiWorkspace | `openSession/openWorkspace/startSession` | workspace `:1380`、`:1471` | 官方服务 | 导航 | 原生行点击 |
| uiSession | `provide/registerPendingInteraction` | ui-session `:876`、`:757` | 官方服务 | 标准 hooks | strict slot 仍抛 |
| uiConversation | events/views/imageUrl | conversation README `:31`、`:65` | 官方服务 | 图片 URL/视图 | 无 |
| conversation | send/updateQueue/input | conversation `:193090` | scope 服务 | 通过 scope 取 | 原生 composer |
| layout | selectPanel/panelInfo | layout `:622` | 官方服务 | 新 panel | 原生 |
| remote | `$on/$mount` + namespaces | api-remotes README `:35` | 官方服务 | RPC | 关闭特性 |
| sidebarRight | openTab/openResource/float/dock | sidebar-right `:4904`；README `:93` | 官方服务 | 右栏入口 | 原生右栏 |
| sidebarRightTabs | register/get/subscribe | sidebar-right `:4965` | 官方服务 | 判断视图存在 | 隐藏按钮 |
| modelDirectories | directoryFor/select | model-selection `:999` | 官方服务 | 模型/Effort | 原生 seat |
| context projections | `projectionsBySession.values` | api-remotes `:13607`–`:13705` | 官方 wire | 只读 | 原生 ring |
| permissions | 投影读 + `/permission` 写 | api-remotes `:13651`；README `:32` | 官方 wire | 读投影/命令写 | 隐藏控件 |
| attachments | slot + conversation draft API | conversation `:19204` | 官方 slot | 自定义 rail | 原生栏 |
| question card | chain + capability + DOM | ui-user-questions `:1008`、`:1472`、`:1909`、`:1916` | 私有类 + 公开 transport | **CSS 化** | 原生卡 |
| plan/task | plan slot + todos 投影 + plan-review actions | plan `:700`；conversation `:753279`；ui-user-questions `:557` | 官方 | chip/动作 | 原生 |
| Markdown/code/tables | `_markdown_1ypvv_5` + `[data-code-block-content]` | frontend CSS `:1`；style `dom.ts:54` | 静态类；版本化 | CSS + token | 原生 |
| streaming rows | `[data-streaming]`、`[data-chat-running]` | chat `:5614`、`:6130` | 半稳定 | CSS | 原生 |
| process rows | `[data-step-process]` 等 | chat `:4117`、`:4214`、`:6674` | 半稳定 | CSS | 原生 |
| tool cards | `[data-chat-call-id]`、`[data-tool]` | tool `:1963`；chat `:2194` | 半稳定 | CSS/keyed slot | 原生卡 |
| header/title | `[data-conversation-*]` | conversation `:17971`、`:18222` | 半稳定 | slot 优先 | 原生 |
| sidebar rows | `[data-row-key]`、ARIA | workspace `:1968`、`:2186` | 半稳定 | CSS + 子 slot | 原生行 |
| right panes | `[data-rightbar-*]`、`[data-dockkit-*]` | layout `:324`；sidebar-right `:1258`；frontend `:188` | 半稳定 | port | 原生栏 |
| platform | `html[data-platform]` | preload `:52` | 官方 preload | probe | 视为 web |
| build identity | app.asar `version` + `dshBuildCommit` | app.asar `package.json` | 构建期可用 | supported-build 表 | unknown 降级 |
| slot anchor | `[data-slot]` | renderer `:1124` | 官方 Anchor contract | 作用域锚点 | 不用盒子样式 |

---

## 8. Stable vs Unsafe 总结

### 8.1 稳定（v1 可直接依赖）

- **Slots 公共 API**：`register/inject`、`priority`、`order`、`key`、`scope`、`children`、`data-slot`。
- **官方服务**：`theme`、`locale`、`configForms`、`sessions`、`workspaces`、`uiWorkspace`、`uiSession`、`uiConversation`、`conversation`、`layout`、`remote`、`sidebarRight`、`sidebarRightTabs`、`modelDirectories`。
- **官方 wire 投影**：`contextPressure`、`contextBreakdown`、`todos`、`inbox`、`modelSelection`、`permissions`、`subagentCatalog`、`imageLimits`。
- **文档/平台标记**：`data-platform`、`data-windows-titlebar`、`data-fullscreen`、`data-ds-theme-source`、`data-ds-dark-theme`。
- **静态 Markdown 类**：`_markdown_1ypvv_5`（共享前端 bundle，跨桌面构建）。
- **CSS 变量**：`--dsw-*`、`--dsh-*`。

### 8.2 半稳定（需 probe / 版本化）

- 功能型 `data-*`：`data-chat-flow-kind`、`data-chat-node-key`、`data-turn-process`、`data-step-process`、`data-rightbar-collapsed`、`data-sidebar-right-*`、`data-dockkit-*`、`data-row-key`、`data-question-key`。
- `aria-*` / `role`：语义正确，但依赖宿主可访问性实现。
- `tool.call.toolview` 的 owner props 形状：README 明确，但无 `.d.ts` 可编译校验。

### 8.3 不安全（禁止进入契约）

- CSS Module 哈希类（每构建变化）。
- 宿主内部 DOM 层级、`nth-child`、`>*` 结构推断。
- 本地化文案、SVG path。
- 第三方插件 DOM。
- `dsh-claude-style` 的 alpha.1 选择器（`data-option-row`、`data-markdown-variant`、`data-holding`）。

### 8.4 风险排序

1. 高：替换 `sidebar` / `sidebar.workspaces` / `main.conversation` / `conversation.composer.bar`；抢占 corner 后不实现 re-entry；自建问题卡。
2. 中：单 seat 的 `conversation.input.model/permission/plan/attachments` 与第三方同 priority 冲突；`shell.overlay` 覆盖交互区。
3. 低：list 追加、CSS token、语义 `data-*` 作用域。

---

## 9. Unknowns / Evidence Gaps

1. **macOS rc.5 产物缺失**：本机只有 Windows `app.asar`（`D:\dsh`）。macOS rc.5 的 frame class、24 个前缀、`shell.leading` 几何、traffic-light clearance 均未验证；`PIRFFq_frame` 只是 rc.3 mac 的值。需要一台 macOS 安装 `/Applications/DeepSeek Harness.app/Contents/Resources/app.asar` 后运行 `host-prefixes.mjs --pinned`。
2. **无宿主 `.d.ts`**：app.asar 只 ship `lib/client.js`，没有 `lib/types/*.d.ts`（session controller 的 `lib/types` 也是空 `.js`）。slot props、`ToolCallOwnerProps`、`SidebarRightPort` 等形状来自 README + bundle 代码，不是可编译类型。
3. **运行时不暴露 version/commit**：`dsh-web-frontend` 无 `DSH_CLIENT_VERSION` 全局，`dshBuildCommit` 不在渲染 bundle。无法在运行时区分 rc.3/rc.5 Windows；只能靠 frame class，且两版 frame class 相同。
4. **问题卡内部语义未公开**：`PendingQuestion` 未导出；`attachWait` 的 `remainingMs`、claim 生命周期、late reply、reconnect 重放没有第三方文档。自建卡需 live 验证，不能仅凭 bundle 推断。
5. **`dsh-claude-style` 版本错位**：其 devDeps 是 `dsh-client-ui-primitives 0.2.1-alpha.1`，`services.ts` 注释写 `0.2.1-alpha.1`/rc.2；`data-option-row` 等选择器在 rc.5 不存在。其 `table.ts` 的 probe 模式可借鉴，具体选择器不可照抄。
6. **第三方单占位冲突未穷举**：`dsh-cost-meter` 使用 `conversation.input.model/dock/overlay`、`conversation.session.header.actions`、`sidebar.session.row.hover`、`sidebar.workspaces.session.row.action`、`sidebar.right.pane.tab`；`dsh-better-sidebar` 使用 `conversation.session.header.corner/utilities`。完整的 priority 冲突矩阵属于 `03-plugin-integration-audit`，本报告只记录已知占用。
7. **未做运行时验证**：本报告是静态审计；`data-slot` 包装、`main.conversation` 替换、`conversation.composer` chain 优先级、`shell.overlay` 命中区域均未在真实窗口中点击验证。
8. **`tool.call.toolview` 的 `phase/block` 形状**：README 描述为 preparing/start/result，但完整字段未在 rc.5 逐项核对；实现前需读 `ui-tool` 的 slot 类型（宿主未 ship）。
9. **Windows 安装路径非默认**：`host-prefixes.mjs` 默认找 `%LOCALAPPDATA%\Programs\DeepSeek Harness`，本机是 `D:\dsh`；脚本需显式参数。
10. **产品分析/遥测**：`productAnalytics` 是可选服务，本报告未审计其事件契约；v1 若不做埋点可忽略。

---

## 10. 对 v1 架构的建议（Top 3）

1. **把 slot 当第一扩展面，单占位只追加不替换。**
   - 顶层 `inject` 只保留 `slots`、`theme`、`locale`；其余按 feature `ctx.inject`。
   - 禁止替换 `sidebar`、`sidebar.workspaces`、`sidebar.settings`、`main.conversation`、`conversation.header`、`conversation.session.header`、`conversation.composer.bar`。
   - 工作台入口优先 `conversation.session.header.utilities` + `sidebar.footer.action`，不抢 corner。

2. **建立「宿主契约表 + probe」而不是散落选择器。**
   - 语义 `data-*` / ARIA / `data-slot` 为一级；CSS Module 哈希只进 `(platform, frameClass) -> prefixes` 表。
   - 每个选择器带 `state` 与 `probe`（`selector|attribute|property|computed|global|value`），构建期/运行期都能验证；unknown build 降级为 token-only + slots。
   - rc.5 Windows 直接复用现表；补 rc.5 元数据；macOS 等产物再补。

3. **Composer 控件走「子 slot + 宿主服务」，问题卡 v1 只做 CSS。**
   - 模型/Effort：`conversation.input.model` + `ctx.modelDirectories`。
   - 权限：`conversation.input.permission` + `remote.permissionPresets.catalog()` + `permissions` 投影 + `/permission` 命令。
   - 附件：`conversation.input.attachments` + owner 回调。
   - 问题卡：`[data-question-key]` CSS + `conversation.plan-review.actions`；自建卡推迟并单独立项验证。

---

## 附录 A：关键证据索引

### A.1 本机宿主（rc.5）

| 证据 | 位置 |
| --- | --- |
| 版本/commit | `D:\dsh\resources\app.asar!/package.json`（`version`、`dshBuildCommit`） |
| runtime 版本 | `D:\dsh\resources\app.asar!/dsh/package.json` |
| `data-platform` 写入 | `…!/lib/preload-app.cjs:52` |
| `data-windows-titlebar` 写入 | `…!/lib/preload-app.cjs:577` |
| `data-slot` 包装 | `…!/dsh/node_modules/@deepseek-ai/dsh-client-ui-renderer/lib/client.js:1116`、`:1124` |
| `main`/`sidebar`/`shell.*` 声明 | `…/dsh-client-ui-layout/lib/client.js:624`；props `:301`、`:339` |
| `main.conversation` | `…/dsh-client-ui-conversation/lib/client.js:20228` |
| `conversation.header` / session header | `…/dsh-client-ui-conversation/lib/client.js:20038`、`:20051`、`:17973` |
| `conversation.composer.bar` 子 slots | `…/dsh-client-ui-conversation/lib/client.js:20093` |
| `conversation.input.dock` | `…/dsh-client-ui-conversation/lib/client.js:17844`、`:17920` |
| `conversation.composer.dock` | `…/dsh-client-ui-chat/lib/client.js:13349` |
| `tool.call.toolview` | `…/dsh-client-ui-tool/lib/client.js:2423` |
| `sidebar` 子 seats | `…/dsh-client-ui-sidebar/lib/client.js:612` |
| `sidebar.workspaces` | `…/dsh-client-ui-workspace/lib/client.js:5222` |
| `sidebar.settings` | `…/dsh-client-ui-settings-general/lib/client.js:1240` |
| `ctx.sidebarRight` | `…/dsh-client-ui-sidebar-right/lib/client.js:4904` |
| `ctx.sidebarRightTabs` | `…/dsh-client-ui-sidebar-right/lib/client.js:4965` |
| `ctx.modelDirectories` | `…/dsh-client-ui-model-selection/lib/client.js:999` |
| `ctx.configForms` | `…/dsh-client-ui-settings/lib/client.js:1270` |
| `ctx.uiSession` | `…/dsh-client-ui-session/lib/client.js:757`、`:876` |
| `ctx.sessions` | `…/dsh-api-session-controller/lib/client.js:3612`、`:3840` |
| `projections` schema | `…/dsh-api-remotes/lib/client.js:13607`、`:13614`、`:13639`、`:13651`、`:13705` |
| `ctx.theme` | `…/dsh-client-ui-theme/lib/client.js:1636`、`:1693`、`:1712` |
| 问题卡 chain/capability/DOM | `…/dsh-client-ui-user-questions/lib/client.js:544`、`:557`、`:1008`、`:1472`、`:1773`、`:1909`、`:1916` |
| `data-chat-flow-kind` | `…/dsh-client-ui-chat/lib/client.js:2194` |
| `data-step-process` | `…/dsh-client-ui-chat/lib/client.js:4214`、`:6674` |
| `data-question-key` | `…/dsh-client-ui-user-questions/lib/client.js:1008` |
| `data-row-key` | `…/dsh-client-ui-workspace/lib/client.js:1968` |
| `data-rightbar-collapsed` | `…/dsh-client-ui-layout/lib/client.js:324` |
| `data-sidebar-right-panel` | `…/dsh-client-ui-sidebar-right/lib/client.js:1258` |
| `data-dockkit-*` | `…/dsh-web-frontend/dist/assets/index-BXV-oxvX.js:188` |
| 静态 Markdown 类 | `…/dsh-web-frontend/dist/assets/index-BNyAYEM7.css:1` |

### A.2 参考仓库

| 证据 | 位置 |
| --- | --- |
| 16 个 slot 名称 | `D:\dsh-deepclaude\dsh-claude-desktop-theme\src\client\compat\slots.ts:2` |
| 稳定选择器/锚点表 | `…\src\client\compat\host-dom.ts:58`、`:373`、`:508` |
| 构建识别三态 | `…\src\client\compat\host-builds.ts:197`、`:228` |
| 服务硬依赖示例 | `…\src\client\apply.ts:81` |
| 主题/偏好 port | `…\src\client\compat\adapter.ts:46` |
| 宿主标记迁移矩阵 | `…\docs\research\stable-host-hooks-migration.md:15`、`:38`、`:47` |
| 官方主题/slot 调查 | `…\docs\research\dsh-official-theming.md:7`、`:15` |
| 构建哈希限制 | `…\docs\limitations.md:36` |
| style 选择器表（可借鉴的 probe 模式） | `D:\dsh-deepclaude\dsh-claude-style\packages\contracts\src\table.ts:1`、`:93` |
| style DOM 常量（alpha.1，需重验） | `…\packages\contracts\src\dom.ts:18`、`:139`、`:142` |
| style 服务形状（alpha.1/rc.2） | `…\packages\contracts\src\services.ts:7` |

### A.3 构建探测伪代码

```ts
type HostBuildState = 'identified' | 'pending' | 'unknown'

function hostBuildStatus(document: Document): { build: HostBuild; state: HostBuildState } {
  const cached = identified.get(document)
  if (cached) return { build: cached, state: 'identified' }

  const frame = document.querySelector('[data-slot="root"] > div')
  if (!frame) return { build: platformGuess(document), state: 'pending' }

  const match = HOST_BUILDS.find(b => frame.classList.contains(b.frameClass))
  if (!match) return { build: platformGuess(document), state: 'unknown' }

  identified.set(document, match)
  return { build: match, state: 'identified' }
}
```

降级策略：

- `pending`：先按 `data-platform` 选表，mount 样式；frame 出现后复核。
- `identified`：按表重写选择器/样式。
- `unknown`：token 覆盖 + slot 组件继续；依赖哈希类的布局覆盖关闭；设置页提示刷新 `app.asar` 前缀表。

---

## 附录 B：rc.5 Windows 前缀验证结果

方法：从 `src/**/*.{css,ts,tsx}` 收集每个 authored prefix 实际使用的 local names，在 rc.5 Windows 的所有 `@deepseek-ai/*/lib/client.js` 中找 local 集合的超集模块；再与 `WINDOWS_BUILD.prefixes` 交叉比对。

| authored | 期望（rc.3 win） | rc.5 命中 | 结果 |
| --- | --- | --- | --- |
| `_2tNPVa_` | `VBK9GG_` | `VBK9GG` | 一致 |
| `_3li69W_` | `dscfja_` | `dscfja` | 一致 |
| `_3WPZCG_` | `wtg9ga_` | `wtg9ga` | 一致 |
| `_6Qf49G_` | `mP3x-q_` | `mP3x-q` | 一致 |
| `_7514NG_` | `GAkraW_` | `GAkraW` | 一致 |
| `-gRAhq_` | `cr4P6W_` | `cr4P6W` | 一致 |
| `bocITq_` | `WOwLGG_` | `WOwLGG` | 一致 |
| `cl2Rlq_` | `_9r0rkG_` | `_9r0rkG` | 一致 |
| `Da3aKq_` | `K0RNnq_` | `K0RNnq` | 一致 |
| `dVdiKa_` | `yTDIAG_` | `yTDIAG` | 一致 |
| `Dws9Sa_` | `AnXs9G_` | `AnXs9G` | 一致 |
| `gKv1-q_` | `xMeOpW_` | `xMeOpW` | 一致 |
| `HiSsxa_` | `VJlF5q_` | `VJlF5q` | 一致 |
| `icaHSq_` | `V4vHZW_` | `V4vHZW` | 一致 |
| `iq4beG_` | `mOxcpG_` | `mOxcpG` | 一致 |
| `IzP3Va_` | `LOmM4q_` | `LOmM4q` | 一致 |
| `jJkEga_` | `wnFoaW_` | `wnFoaW` | 一致 |
| `OpZ85W_` | `hNGZaa_` | `hNGZaa` | 一致 |
| `Q2dzhW_` | `hKdVjq_` | `hKdVjq` | 一致 |
| `ST7X_W_` | `an3WzG_` | `an3WzG` | 一致 |
| `wXeviG_` | `_86kJGG_` | `_86kJGG` | 一致 |
| `y0jqnG_` | `A6Bq1a_` | `A6Bq1a` | 一致 |
| `yhfFVG_` | `GRgSLq_` | `GRgSLq` | 一致 |
| `ZogL4G_` | `_5Qcc8a_` | `_5Qcc8a` | 一致 |

结论：**rc.5 Windows 与 rc.3 Windows 的 CSS Module 哈希表完全一致（至少这 24 个模块）**；现有 `WINDOWS_BUILD` 可直接服务 rc.5 Windows。`id`/诊断应更新为 rc.5；macOS 不在结论内。
