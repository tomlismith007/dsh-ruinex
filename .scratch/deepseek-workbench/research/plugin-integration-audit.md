# 插件集成与主题化边界审计

范围：DSH Desktop `0.2.1-rc.5`，`desktop` profile 已安装插件与 `dsh-deepclaude` v1 工作台的重叠面。
性质：只读静态审计（未启动应用、未改动 profile 与插件源码）。
路径约定：

- `PROFILE` = `C:\Users\tom\.dsh\profiles\desktop`
- `NM` = `C:\Users\tom\.dsh\profiles\desktop\node_modules`
- `THEME` = `D:\dsh-deepclaude\dsh-claude-desktop-theme`
- `STYLE` = `D:\dsh-deepclaude\dsh-claude-style`

---

## 0. 结论摘要

1. **双工作台的右栏不归 `dsh-better-sidebar` 所有。** 右栏是宿主的 DockKit（`ui-sidebar-right` + `ui-dockkit`）；`dsh-better-sidebar` 只是把每个 tab 描述符注册成宿主的**原生 tab 类型 + 内容体**（`sidebarRightTabs.register` + `sidebar.right.pane.tab` 槽）。因此“给右栏做主题”等于“给 DockKit 做主题”，一次覆盖宿主自带 file/terminal/browser 页与插件页。
2. **`dsh-better-sidebar` 真正自有的只有底部工作台**：一个挂在 `<body>` 的固定层（`z-index: 25`），通过 `--dsh-sidebar-height` 推挤宿主中列。它暴露了一组稳定的 `data-dsh-*` 钩子，足以做外观，不足以做结构。
3. **主题插件不应注册任何 tab / file viewer / `urlTarget`。** `registerTab` 会同时生成宿主右栏的 guide 胶囊与一个新的 tab kind，`urlTarget` 会抢走聊天里的外链；两者都会造成“第二个 Files / 第二个 Browser”。唯一值得使用的写扩展点是 `registerFileIcon`（图标语言）。
4. **`dsh-context` 没有会话级 Context/Fleet tab。** 它只做三次注册：左栏 `sidebar.panellist` 行（Context Insights 页）、`main` 页、右栏 `sidebarRightTabs` 类型 `dsh-context`（“Context tab”即右栏面板页，“Fleet”是该面板内的第二个内部页）。给它做主题只能走 token/类名层，且**没有服务**可读。
5. **`dsh-cost-meter` 是费用与额度的唯一权威。** 宿主投影 `costUsage` + `remote.costMeter.*` 是官方数据通道；主题只做显示层。它把颜色压缩成 `--dsw-alias-*` 引用，唯一硬编码表面变量是 `--cm-opaque-base`（`#fff` / `#151517`），这是必须接管的接缝。
6. **Browser 是宿主能力，不是插件能力。** `dsh-better-sidebar` 明确把 `browser` kind 让给宿主（Web profile 会禁用），已安装的 7 个插件没有一个注册 webview 或 browser kind。Browser 必须保持条件化，回退是系统浏览器。
7. **生态用 `body[data-dsh-*]` 前缀判定“已换肤”。** 只写 `data-dsc-theme` 会让 `@linxin666/dsh-client-ui-git-graph` 误判为 stock light 页面，强制套用近黑墨色。主题必须同时公开一个 `data-dsh-*` body 标记。
8. **已安装版本比地图/票据记录更新**（见 §1.2），本报告的 API 结论以**已安装版本**为准。

---

## 1. 审计基线

### 1.1 宿主与 profile

| 事实 | 证据 |
| --- | --- |
| 宿主安装包为 `0.2.1-rc.5` | `C:\Users\tom\AppData\Local\@deepseek-aidsh-desktop-updater\pending\deepseek-harness-0.2.1-rc.5-win-x64.exe` |
| profile bundle 顺序（dshmarket、skills-manager、3 个 linxin666、billion-context、better-sidebar、context、cost-meter） | `PROFILE\package.json:21-33` |
| pnpm 不自动安装 peer | `PROFILE\pnpm-workspace.yaml:5`（`autoInstallPeers: false`） |
| 右侧栏的跨插件面是 `ctx.sidebarRight` / `ctx.sidebarRightTabs` | `THEME\src\client\contracts\ports.ts:78-160` |
| 右栏 DOM 稳定钩子 `data-sidebar-right-*`、`data-dockkit-*`、`data-files-*` | `THEME\src\client\compat\host-dom.ts:73-132` |
| 宿主主题服务 `ctx.theme.getTheme/setTheme` + `theme/change` | `THEME\src\client\compat\adapter.ts:41-61` |

### 1.2 版本漂移（票据/地图 vs 实际安装）

| 插件 | 票据/地图记录 | 实际安装 | 证据 |
| --- | --- | --- | --- |
| `dsh-better-sidebar` | 0.28.0 | **0.28.2** | `PROFILE\package.json:11`；`NM\dsh-better-sidebar\package.json:3` |
| `dsh-context` | 0.73.3 | **0.79.0** | `PROFILE\package.json:12`；`NM\dsh-context\package.json:3` |
| `dsh-cost-meter` | 1.9.19 | **1.9.50** | `PROFILE\package.json:13`；`NM\dsh-cost-meter\package.json:3` |
| `@linxin666/dsh-client-ui-git-graph` | 0.4.8 | **0.4.14** | `PROFILE\package.json:5` |
| `@linxin666/dsh-client-ui-skill-explorer` | 0.4.8 | **0.4.14** | `PROFILE\package.json:6` |
| `@linxin666/dsh-client-ui-task-board` | 0.4.8 | 0.4.8 | `PROFILE\package.json:7` |
| `dshmarket` / `billion-context` / `@michengai/dsh-skills-manager` | 1.66.44 / 0.1.202 / 1.2.26 | 同左 | `PROFILE\package.json:9-14` |

影响：`dsh-better-sidebar` 在 0.28.2 里新增/保留了 `hostRouteUrl`、`settingPatterns`、`rightActions` 能力（`NM\dsh-better-sidebar\src\client\service.ts:867-882`）；`dsh-context` 0.79 已含 Fleet 页与 Context Browser；`dsh-cost-meter` 1.9.50 增加 `/dsh-context` 槽变更联动的统计刷新（见 §6）。所有结论不得回写到 0.28.0 / 0.73.3 / 1.9.19 而不复核。

### 1.3 宿主兼容声明

| 插件 | 声明 | 证据 |
| --- | --- | --- |
| better-sidebar | peer 全部 `^0.2.1-rc.1`；`dsh-client-ui-sidebar-right` 被标为 **optional** | `NM\dsh-better-sidebar\package.json:83,95-101` |
| dsh-context | `dsh: ">=0.2.0-rc.2 || >=0.2.1-rc.2"`，已验证 rc.2 两条线 | `NM\dsh-context\package.json:18,72-74` |
| cost-meter | `dsh: ">=0.2.0-rc.1 <0.3.0-0"` | `NM\dsh-cost-meter\package.json:32-33,61` |
| linxin666 UIs | `>=0.2.1-rc.2` / `-rc.3` | 各自 `package.json` 的 `dsh.engines.dsh` |

---

## 2. 工作台归属模型

```
宿主 AppFrame
├─ 左栏 sidebar slot / sidebar.workspaces / sidebar.settings
│   └─ sidebar.panellist 行 → main 页        ← market / skills-manager / context / task-board / skill-explorer
├─ 中列（[data-dsh-center-col] / [data-slot="main.conversation"]）
│   ├─ 会话 + composer（宿主）
│   └─ conversation.input.dock / composer.dock / chat.turnTail  ← git-graph、cost-meter
├─ 右栏（DockKit：[data-sidebar-right-panel] / [data-dockkit-*]）
│   └─ tab 类型 = 宿主 files/terminal/browser + 插件注册类型（dsh-better-sidebar、dsh-context）
└─ <body> 固定层
    ├─ dsh-better-sidebar：[data-dsh-panel-host] → [data-dsh-bottom-panel]（z-index 25）
    └─ shell.overlay：dshmarket toast、better-sidebar 诊断提示
```

关键推论：

- 右栏主题化 = DockKit 主题化，**不为任何一个插件写专门选择器**。
- 底部工作台是唯一“插件自有像素”，但它的几何由宿主中列实测值决定，主题改布局会连带影响它。
- 左栏与 composer 是宿主槽位的公共领海：主题只能“加入”，不能“替换”。

---

## 3. 证据表

术语：`T`=token 层覆盖；`S`=稳定 `data-*` 钩子；`P`=服务/投影读取；`E`=扩展点注册；`X`=明确不接管。

| plugin | extension point / theme surface | evidence (file:line) | integration approach | conflict risk | fallback |
| --- | --- | --- | --- | --- | --- |
| `dsh-better-sidebar` | `ctx.betterSidebar.registerTab`（每个描述符还会变成宿主 guide 胶囊 + tab kind） | `NM\dsh-better-sidebar\src\client\service.ts:621-700,929-941`；`src\client\native\index.ts:368-402` | **X**：v1 不注册 tab | 新增第二个 Files/Changes/Terminal，或遮蔽宿主同名 kind；重复 id 直接抛错（`service.ts:930-932`） | 无（不需要） |
| `dsh-better-sidebar` | `registerFileViewer` | `src\client\service.ts:384-411,943-955`；`src\client\builtins\viewers.tsx:55-127` | **X** | 抢占 `md/html/jsonl/code` 匹配，文件打不开或预览退化 | 宿主自带 preview |
| `dsh-better-sidebar` | `registerFileIcon`（`names`/`exts`/`folderNames`） | `src\client\service.ts:413-457,962-1020`；features 含 `'fileIcons'`（`service.ts:854-857,867-882`） | **E（可选）**：品牌图标集 | 与用户已装的 vscode-icons 类插件按 priority 竞争 | 宿主 `FileTypeIcon` |
| `dsh-better-sidebar` | 原生 tab 面：`sidebarRightTabs` 注册 + `sidebar.right.pane.tab` / `.title` 槽 | `src\client\native\index.ts:88-105,286-287,306-322,379` | **T+S**：随 DockKit 一起主题化 | 主题若包住 `tab-adapter` 渲染树会破坏 `height:100%` 契约（`sidebar.module.css:2180-2199`） | 宿主持有该面 |
| `dsh-better-sidebar` | 底部工作台 DOM：`[data-dsh-bottom-panel]`、`[data-dsh-panel]`、`[data-dsh-bottom-toggle]`、`data-active`/`data-dragging` | `src\client\Sidebar.tsx:686-705,802-803`；`src\client\sidebar.module.css:35-100` | **S+T**：只改外观与 tokens | 内部类名是 CSS Module 哈希；深度选择器在升级后静默失效 | 保持宿主观感 |
| `dsh-better-sidebar` | 中列推挤：`--dsh-sidebar-height` + `margin-bottom` on `[data-dsh-center-col]` | `src\client\Sidebar.tsx:336,485`；`src\client\layout.css:29-30,50,54` | **P/S**：读取变量，绝不重写 margin | 主题给中列加 `margin-bottom`/`transform` 会双倍留白或测量错位 | 变量默认 `0px` |
| `dsh-better-sidebar` | 中列定位契约（`#root [data-slot="main.conversation"]`，向上跳过 `display:contents`） | `src\client\center-column.ts:14,44-50` | **约束**：任何包裹层必须 `display: contents` | 主题若渲染实体包裹盒，底部面板宽度/位置按错误祖先计算 | 无 |
| `dsh-better-sidebar` | 会话头 utilities 两个入口：bottom toggle（order 10）、dsh-context 诊断（order 20） | `src\client\sidebar\bottom-toggle.tsx:23-29`；`src\client\context-diagnostics-ui.tsx:209-221` | **S**：为其留位，不覆盖该槽 | 主题按钮挤占/隐藏该列表会丢掉底部工作台开关 | 保留宿主行 |
| `dsh-better-sidebar` | 外链接管 `urlTarget` | `src\client\service.ts:231-245,811-833`；`src\client\link-intercept.ts:1-20` | **X** | 声明即抢走聊天 http(s) 链接，遮蔽宿主 browser tab | 宿主 `linkOpening` 策略 |
| `dsh-better-sidebar` | 用户自定义 CSS（`data-dsh-custom-css` 标签，级联在插件样式之后） | `src\client\Sidebar.tsx:90-96,252-261`；`src\prefs-shared.ts:102,167` | **文档化优先级** | 用户 CSS 可反向覆盖主题 tokens；`!important` 军备竞赛 | 主题选择器带根标记加特异性 |
| `dsh-context` | 左栏行 `sidebar.panellist`（order 20）+ `main` 页（key `dsh-context`） | `NM\dsh-context\lib\client.js:31`；README `:58-77` | **S**：左栏通用渲染插件行 | 主题硬编码面板清单会丢掉 Context Insights 入口 | 宿主面板列表 |
| `dsh-context` | 右栏 tab：`sidebarRightTabs.register({id:'dsh-context', kind:'dsh-context', guide.order 20})` | `NM\dsh-context\lib\client.js:46` | **T**：随 DockKit；不可编程耦合 | 无服务可读（见 `better-sidebar` 注释 `src\client\context-diagnostics.ts:4`） | 未安装即无该 tab |
| `dsh-context` | 自有可视化变量 `--lc-*`（`--lc-canvas`、`--lc-subpanel-bg`、`--lc-line-*`、`--lc-shadow-*`）与 `lc-*` 类 | `NM\dsh-context\lib\client.js:47`（`body:not([data-ds-dark-theme]){--lc-canvas:var(--dsw-static-neutral-bluish-75)…}`；同处 `.lc-root{background:var(--lc-canvas,transparent);color:var(--dsw-alias-label-primary)}`） | **T（作用域变量）**：只在 `.lc-root` 上改 `--lc-*` | 直接改 `.lc-*` 类内部布局会随版本失效；light 模式画布是 static token，与 DeepSeek 浅色调冲突 | 透明回退到主题画布 |
| `dsh-context` | 宿主 DOM 标记：给最近的 `[data-conversation-scroll]` 写 `data-lc-surface` / `data-lc-modal`，并隐藏 composer seat 与 `[data-width-handle]` | `NM\dsh-context\lib\client.js:26` | **约束**：保留该节点与 `[data-composer-seat]` 锚点 | 主题重挂 composer/滚动容器会让它的面板与输入区叠在一起 | 无（仅其弹层打开期间） |
| `dsh-cost-meter` | 数据通道：`costUsage` 会话投影（`useProjection`）+ `remote.costMeter.*` | `NM\dsh-cost-meter\lib\index.js:471,3841-3849`；README.zh-CN `:515-516` | **P**：只读投影，不重算费用 | 自算费用与官方口径（缓存/峰谷/Plan 抵扣）不一致 | 无插件则隐藏费用行 |
| `dsh-cost-meter` | composer / 会话面槽位：`conversation.composer.dock`(order 9)、`conversation.input.dock`(order 5)、`conversation.chat.turnTail`(order 10)、`conversation.session.header.actions` | `NM\dsh-cost-meter\lib\client.js:2`；README.zh-CN `:62,72` | **S**：保留槽位与顺序 | 主题重排 `input.dock` 会把额度横条挤出口袋或重复绘制费用 | 插件自绘 |
| `dsh-cost-meter` | 左栏页脚：`sidebar.footer.action` 四个入口（order 0/1） | `NM\dsh-cost-meter\lib\client.js:2`；README.zh-CN `:63,73,75,87` | **S**：保留 `[data-slot="sidebar.footer.action"]` 包装 | 它自己的 CSS 依赖该包装上的 `:has()`（`lib\client.js:2`），主题改包装层级会让余额卡错位 | 插件自绘 |
| `dsh-cost-meter` | 表面变量 `--cm-opaque-base`（`#fff` / `#151517`）、`data-cm-display`、`cm-*` 类 | `NM\dsh-cost-meter\lib\client.js:2` | **T**：覆盖 `--cm-opaque-base` | 硬编码底色会与 DeepSeek 面板色形成灰/白块 | 保持插件默认 |
| `dsh-cost-meter` | 显示设置（简化侧栏、隐藏余额/今日、峰谷条开关、位置） | README.zh-CN `:74,87,91` | **X**：不复制设置项 | 双份设置写同一语义会互相覆盖 | 插件设置页 |
| `dshmarket` | 左栏 `sidebar.panellist`（id `dsh-market`, order 1）+ `main` 页 | `NM\dshmarket\client\client.js:15773,15986-15992` | **S** | 左栏清单硬编码丢入口 | 宿主面板列表 |
| `dshmarket` | `shell.overlay` 安装 toast；`settings.plugins.tab`(order 60)、`settings.plugin.item`、`plugins.bundle.config`、`settings.section` | `NM\dshmarket\client\client.js:16037-16077` | **S**：不与 overlay 抢层级 | 主题浮层若把 `shell.overlay` 压到下面，toast 不可见 | 宿主 overlay |
| `@linxin666/dsh-client-ui-git-graph` | `conversation.input.dock`（id `git-graph`, order **100**）分支胶囊；空白会话提升进宿主 hero 行 | `NM\@linxin666\dsh-client-ui-git-graph\src\client\index.ts:218-220`；`src\client\chips\BranchChip.tsx:3-5,71-105,240-247` | **S**：保留 dock 列表与 hero 行类名 | 靠 `[class*="heroWorkspaceRow"]` / `heroOptions` 子串定位，主题改 hero 结构即退化；主题 dock 项 order 冲突会挤走胶囊 | 退化到 composer dock |
| `@linxin666/dsh-client-ui-git-graph` | 局部重定义宿主 tokens（`data-gitgraph-stock-light` 作用域内改写 `--dsw-alias-label-*` 等） | `src\client\chips\context.module.css:688-704`；`src\client\chips\BranchChip.tsx:36-63` | **T**：发布 `body[data-dsh-*]` 让 stock-light 分支不成立 | 只发 `data-dsc-theme` 时，浅色主题会被判为“未换肤”，墨色被强制为 `#0f1115` | 允许其 stock 外观 |
| `@linxin666/dsh-client-ui-task-board` | `sidebar.panellist`(order 20) + `main`（含子槽 `task-board.detail.section`、`task-board.card.decoration`）+ 插件卡座 `web-ui.plugin.item` / `plugins.bundle.config` | `src\client\native-panel.tsx:116-131`；`src\client\plugin-card-seat.ts:43`；`src\client\index.ts:111-112,201` | **S** | 与 dsh-context 同为 order 20，顺序取决于注册序；主题左栏必须稳定排序 | 宿主列表 |
| `@linxin666/dsh-client-ui-skill-explorer` | `sidebar.panellist`(id `skill-explorer`, order 30) + `main` | `NM\@linxin666\dsh-client-ui-skill-explorer\lib\client.js:136,2094,2156-2163` | **S** | 同左栏清单 | 宿主列表 |
| `@michengai/dsh-skills-manager` | `sidebar.panellist`(id `skills-manager`, order 2) + `main` + `settings.section` + `plugins.bundle.config`；并对 `[role="dialog"] nav button` 做 DOM 打标（`data-dssm-nav-icon`） | `NM\@michengai\dsh-skills-manager\lib\client.js:26` | **S**；设置页不假设导航结构 | 它用 body 级 `MutationObserver` + `characterData` 改设置导航，主题若重写设置导航文本会被反复改回 | 宿主设置页 |
| `billion-context` | 仅 `settings.section`(id `bili`, order 100) 与 `plugins.bundle.config`；设置页内嵌 iframe；按页面背景亮度自判明暗 | `NM\billion-context\dist\agent\dsh-native-client.js:351-358,79-123,320-331` | **X（不主题化）** | 它读背景色判 `theme=light/dark` 传给 iframe，主题改画布可能让内嵌页明暗与实际不符 | 自带 Web UI 外链 |
| 宿主 | `browser` tab kind（webview），Web profile 禁用 | `NM\dsh-better-sidebar\src\client\link-intercept.ts:4-8`；`THEME\src\client\features\conversation\header-actions\entries.ts:36`；`THEME\src\client\compat\browser-menu.ts:31` | **P+条件**：`sidebarRightTabs.get('browser')` 存在才给入口，`sidebarRight.openTab('browser')` | 无 kind 时按钮变成死按钮 | 系统浏览器 / 隐藏入口 |

---

## 4. `dsh-better-sidebar` 0.28.2 详审

### 4.1 服务与扩展点

- 服务在客户端半启动时发布：`ctx.provide('betterSidebar', service)`（`NM\dsh-better-sidebar\src\client\index.tsx:172`）。类型通过 `declare module '@deepseek-ai/cordis'` 合并（`src\context-types.ts:923,949-956`），消费方用 `import type {} from 'dsh-better-sidebar'` 取得 `ctx.betterSidebar`。
- 消费者契约（`src\client\service.ts:621-800`）：`registerTab` / `registerFileViewer` / `registerFileIcon` / `openTab` / `closeTab` / `updateTab` / `activateTab` / `openFile` / `getSnapshot` / `subscribeState` / `hostRouteUrl` / `clearUnread`，以及 `version` 与单调增 `features` 数组（`service.ts:839,867-882`）。`features` 永不删项，是唯一的版本门控手段。
- 去重与生命周期：`single`/`dedupeKey`（`service.ts:204-230`）、`onOpen`/`onActivate`/`onClose`（`service.ts:277-290`）、`bottomOnly`（`service.ts:188-203`）。重复 id 直接抛错（`service.ts:930-932`），所以任何写扩展都必须是 `dsh-deepclaude:*` 命名空间。
- 打开路由：`openTab` 先查启用态，再决定“原生右栏”还是“底部工作台”；`seed.target === 'bottom'` 或 `bottomOnly` 才落底部（`service.ts:1100-1211`，判断在 `1127`）。带 `path`/`url` 的 editor 打开走 `surface.openResource`（`service.ts:1167-1188`）。

**事件面**：没有跨插件事件总线。对外只有两类信号：`subscribe`（注册表变化，`service.ts:719-720`）与 `subscribeState`（会话/布局/prefs 变化，`service.ts:735-737`），加上 tab 生命周期回调 `onOpen`/`onActivate`/`onClose`（`service.ts:277-290`）。宿主侧只有 `slots/changed`（`dsh-cost-meter\lib\client.js:2` 用它感知 dsh-context 出现）。主题不得假设任何自定义 DOM 事件。

**持久化面**：
- 底部工作台布局按会话写 `localStorage`，键 `dsh-sidebar:v1:<sessionId>`（`NM\dsh-better-sidebar\src\client\state.ts:1-6,644,1195-1197`），刷新后原样恢复；结构与 `meta` 都做校验与降级（`state.ts:712-846`）。
- 用户偏好走插件自己的围栏路由 `/sidebar` 读写 settings 命名空间，失败即回落到 schema 默认（`src\client\prefs.ts:1-7`）。
- 第三方 tab 的私有设置放在 `pluginSettings[<descriptor id>]`（`src\client\service.ts:131-145`）。主题若要持久化自己的偏好，应使用宿主 `configForms`，不要借用该命名空间。

### 4.2 双工作台归属与 native 回退

- 右栏：`registerNativeSurface` 在 `ctx.inject(['sidebarRightTabs'])` 内把每个描述符注册成宿主 tab 类型，并在 `sidebar.right.pane.tab` / `.title` 槽里挂内容体与 chip 标题（`src\client\native\index.ts:286-287,306-322,368-402`）。`priority: 'extension'` 让它压过宿主自带查看器（`native/index.ts:379`）；`files` 页整类被 takeover（`native/index.ts:432-449`）。
- 因此：**右栏 DOM 属于宿主 DockKit**，插件内容只是 pane body。样式通过 DockKit 钩子一次覆盖（`THEME\src\client\compat\host-dom.ts:84-112`）。
- 原生面缺失时的行为（必须写进主题的回退策略）：
  - 缺 `sidebarRight`：`createNativeSurface` 仍会安装（`src\client\index.tsx:178-181`），所有打开进入 `pending` 队列（`src\client\native\surface.ts:143-193`），**不会退回底部工作台**；只有显式 `target: 'bottom'` 与 `bottomOnly` 类型还能落地。
  - 缺 `sidebarRightTabs`：不产生任何 tab 类型与 guide 行，`native/index.ts:286-288` 直接返回。
  - 结论：底部工作台可用 ≠ 右栏可用。主题必须分别探测 `sidebarRight` 与 `sidebarRightTabs`。
- 半可选 peer：`@deepseek-ai/dsh-client-ui-sidebar-right` 在 `peerDependenciesMeta` 中标为 optional（`package.json:95-101`），说明上游自己承认这条线可以缺席。

### 4.3 稳定钩子（可主题化面）

| 钩子 | 语义 | 证据 |
| --- | --- | --- |
| `body > [data-dsh-better-sidebar]` | 插件 portal 根 | `src\client\index.tsx:313-315` |
| `[data-dsh-panel-host]` | 视口级固定层（`position: fixed; inset:0; height:100vh; z-index:25; overflow:clip`） | `src\client\sidebar.module.css:35-99` |
| `[data-dsh-panel-host-degraded]` | 页面级 transform 兜底模式 | `src\client\index.tsx:269-308`；`sidebar.module.css:126-130` |
| `[data-dsh-panel][data-dsh-bottom-panel]` + `data-dragging` | 底部工作台面板 | `src\client\Sidebar.tsx:701-719` |
| `[data-dsh-bottom-toggle][data-active]` | 会话头开关 | `src\client\Sidebar.tsx:802-803` |
| `body[data-dsh-sidebar-collapsed]` / `[data-dsh-sidebar-dragging]` / `[data-dsh-tab-dragging]` | 布局状态 | `src\client\layout.css:50,54`；`src\client\TabBar.tsx:53` |
| `--dsh-sidebar-height` | 中列底部留白 | `src\client\Sidebar.tsx:336,485`；`layout.css:29-30` |
| `[data-dsh-better-sidebar-settings-nav]` | 设置导航行图标替身 | `src\client\layout.css:63-77`；`src\client\settings-nav-icon.ts:17` |
| `[data-dsh-revealed]` / `[data-dsh-selected]` / `[data-git-tone]` | 文件树行状态（仅这三个） | `src\client\FileTree.tsx`（grep 结果，行内属性） |
| `data-dsh-custom-css` | 用户自定义 CSS 标签 | `src\client\Sidebar.tsx:90-96,252-261` |

除此之外的一切（`.bottomPanel`、`.pane`、`.tab`、`.paneCard` 等）都是 CSS Module 哈希（`src\client\sidebar.module.css:139-660`），**不属于主题契约**。

### 4.4 主题化边界

可以做：
1. 用宿主通用别名（`--dsw-alias-bg-layer-1/2/3`、`--dsw-alias-border-l1/l2`、`--dsw-alias-label-*`、`--dsw-font-*`、`--dsw-radius-*`）统一底部面板观感。
2. 只对 `[data-dsh-bottom-panel]` 做卡片化（圆角/边线/阴影/内缩），不改其 `position/left/right/height`（几何由 `centerRect` 写入，`Sidebar.tsx:701-719`）。
3. 通过 `registerFileIcon` 换图标语言（这是唯一“官方支持的内容注入”）。
4. 读 `getSnapshot()` / `subscribeState()` 判断底部工作台是否展开，以决定主题自己浮层的位置。
5. 主题若需要“打开某个文件/页”，用 `openFile` / `openTab`，不要自己维护一套。

不可以做：
1. 注册 tab/viewer/`urlTarget`。
2. 给 `[data-dsh-center-col]` 写 `margin-bottom` 或对 `main.conversation` 槽做实体包裹。
3. 依赖任何哈希类名做结构定位。
4. 对 `.pane` 内部（第三方 tab body）做全局后代选择器；那是别人的 React 树（`sidebar.module.css:2180-2199` 明确说到“third-party tab content we do not own”）。
5. 用 `!important` 争胜它的 `-webkit-app-region`（`sidebar.module.css:103-110`）。

---

## 5. `dsh-context` 0.79.0

### 5.1 真实扩展点（三次注册，全部核实）

| 面 | 注册 | 证据 |
| --- | --- | --- |
| Context Insights 左栏行 | `sidebar.panellist`，`id: dsh-context`，`order: 20` | `NM\dsh-context\lib\client.js:31` |
| Context Insights 中列页 | `main`，`key: dsh-context` | 同上 |
| 右栏 Context 面板 | `sidebarRightTabs.register({ id, kind: 'dsh-context', guide.order: 20 })` | `NM\dsh-context\lib\client.js:46` |
| 设置卡 | `plugins.bundle.config`，key 为其包名 | `lib\client.js`（`plugins.bundle.config` 唯一出现处） |

结论：**不存在会话级 “Context tab / Fleet tab” 槽注册**。README 的 “Context tab” 指右栏那个 kind 的页面，“Fleet” 是该页面内部第二个页签；`defaultPlacement` 的 `tab | sidebar` 是该面板自身的呈现方式（`lib\client.js` 设置项 `placement.*`），不是两种宿主槽位。主题不应再造一个会话头 Context tab。

它读取的宿主服务：`sessions`、`sidebarRight`、`connection`、`uiWorkspace`、`uiConversation`、`pluginNavigation`、`locale`、`inputTriggers`（`lib\client.js` 内 `get(\`…\`)` 统计）。**没有对外服务**——`dsh-better-sidebar` 的注释把这一点说死了：`src\client\context-diagnostics.ts:4`（“dsh-context 0.72.0 registers this type and keyed body; it exposes no service.”）。所以主题对它只能做样式，不能做数据耦合。

### 5.2 主题化面

- 根：`.lc-root`（`background: var(--lc-canvas, transparent)`，`color: var(--dsw-alias-label-primary)`）→ 深色下透明，直接吃主题画布；浅色下 `--lc-canvas: var(--dsw-static-neutral-bluish-75)`，会盖住主题的浅色画布。
- 自有变量族：`--lc-canvas`、`--lc-subpanel-bg`、`--lc-control-track`、`--lc-line-fine/-strong/-dashed`、`--lc-shadow-card/-tile/-hover`、`--lc-fleet-*`、`--lc-list-stripe`、`--lc-member-hue` 等（`lib\client.js:47`）。
- 类名族：`lc-*`（未哈希，可读），`.lc-card`、`.lc-agent-card`、`.lc-bar-stack`、`.lc-chart` 等（`lib\client.js:31,47`）。
- 明暗判定：`body:not([data-ds-dark-theme])`（`lib\client.js:47`）——主题必须保留宿主 `data-ds-dark-theme` 的语义。

### 5.3 该主题化 vs 该放手

该主题化（作用域在 `.lc-root` 内）：
1. `--lc-canvas` → 主题画布；`--lc-subpanel-bg` → `--dsc-surface-raised`。
2. `--lc-line-fine/-strong` → 主题 hairline；`--lc-shadow-card/-tile` → 主题阴影档。
3. `.lc-root` 的排版（字号/行高/密度）与滚动条，使其与主题会话区一致。

该放手：
1. 图表的数据色（`--lc-kind`/分类色）——语义色不应被品牌色替换。
2. 面板内部布局（列数、卡片结构），版本升级即失效。
3. 设置卡、`/context` 弹层结构。

### 5.4 冲突点

- `data-lc-surface` / `data-lc-modal` 写在最近的 `[data-conversation-scroll]` 上，并隐藏 `[data-composer-seat]` 与 `[data-width-handle]`（`lib\client.js:26`）。主题若重挂 scroll/composer 或改名锚点，会导致它的面板与输入区重叠。
- 与 `dsh-better-sidebar` 的耦合是**单向**的：better-sidebar 探测 `sidebarRightTabs.get('dsh-context')` 和 `sidebar.right.pane.tab` 里对应 key 才显示三个诊断入口（`src\client\context-diagnostics.ts:98-110`）。主题不要动这两个注册。

---

## 6. `dsh-cost-meter` 1.9.50

### 6.1 数据与显示分离

- 宿主半注册 `costUsage` 会话投影（`NM\dsh-cost-meter\lib\index.js:471`，注册在 `:3841-3845`），客户端用 `useProjection('costUsage')` 读 token 桶并按当前价格表计价（README.zh-CN `:515`）。
- 全局账本/预算/余额/配置走 `remote.costMeter.*`（`getState | updateConfig | fetchPrices | refreshBalance | resetHistory`，README.zh-CN `:516`；服务实现在 `lib\index.js:1519,3849`）。
- 因此：主题的 composer 费用行应**读投影**，不得自行累加 usage。

### 6.2 它与宿主的接触面（全部来自槽位）

`NM\dsh-cost-meter\lib\client.js:2`（该 bundle 物理上只有 9 行，全部字符串在此行）：

| 槽 | entry id / order | 视觉 |
| --- | --- | --- |
| `sidebar.footer.action` | `cost-meter`(0)、`cost-meter-peak-alert`(0)、`cost-meter-codex-compat`(1)、`cost-meter-display-onboarding`(1) | 余额行、峰谷条、Codex 额度、首次引导 |
| `conversation.composer.dock` | `cost-meter-corner`(9) | 输入区下方/右下成本卡 |
| `conversation.input.dock` | `cost-meter-qstrip`(5) | 输入框上方额度横条（预算/Go/Coding Plan chips） |
| `conversation.chat.turnTail` | `cost-meter-turn`(10) | 逐轮费用 |
| `conversation.session.header.actions` | （参数化） | 标题栏费用 |
| `settings.section` / `settings.general.item` | `cost-meter`(30)、`cost-meter-usage`(31) 等 | 费用设置 |

行为证据：README.zh-CN `:62`（本会话费用：输入区下方/标题栏，位置可配，可只显示金额）、`:72`（额度横条）、`:74`（简化侧栏，面板高度 ≤ 视口 38% 且 ≤ 320px）、`:87`（峰谷时段条）、`:91`（隐藏余额/今日的整块不渲染）。

### 6.3 主题化接缝

1. **颜色**：它把颜色压成 `var(--dsw-alias-*)` 引用（bundle 内 CSS DSL 以 `var(--dsw-alias-~` 开头），所以主题对宿主别名的覆盖会自然生效。
2. **唯一硬编码表面**：`body{--cm-opaque-base:#fff}`，`body[data-ds-dark-theme],body[data-theme=dark]` 下 `#151517`（`lib\client.js:2`）。主题应在 `body[data-dsc-theme]` 下把它改为主题的实底/抬升色，否则玻璃卡片会露出纯灰白。
3. **可读的结构钩子**：`data-cm-display="balance|codex|plan|today|…"`、`cm-foot`、`cm-num`、`cm-bal-err`、`cm-balance-name`、`cm-qstrip`（`lib\client.js:2`）。这些是手写类名（非哈希），但属于插件内部，只建议做**局部**修正（如字号、溢出、横向滚动）。
4. **不要碰**：`sidebar.footer.action` 包装层的 `:has()` 布局（它依赖该包装识别 footer stack）、峰谷弹窗的 `z-index:9999`、`data-dsh-pocket-layout=mobile` 分支。

### 6.4 冲突风险

- 左栏页脚被四个入口占满：主题的页脚改版必须按“插件条目”渲染，而不是“余额一个 + 今日一个”硬编码。
- 与 `dsh-context` 的联动：cost-meter 监听 `slots/changed`，当 `slots.entries` 中出现 `locale === 'dsh-context'` 时刷新统计（`lib\client.js:2`）。主题若替换槽实现或延迟注册，统计页可能空一帧。
- 与 `git-graph` 同处 composer dock 区（order 5 vs 100），主题新增 dock 项要选空档 order，避免挤掉任何一方。

---

## 7. 其他已安装插件

| 插件 | 与 v1 工作台的重叠 | 结论 |
| --- | --- | --- |
| `dshmarket` | 左栏 `dsh-market` 行（order 1）、`main` 页、设置页 tab（order 60）、`shell.overlay` toast | 左栏面板清单必须通用渲染；不要占用/遮挡 `shell.overlay`；它的安装流程会改 profile bundle，主题设置页不要假设 bundle 列表稳定 |
| `@linxin666/dsh-client-ui-git-graph` | composer dock 分支胶囊（order 100）、空白会话 hero 行提升、worktree 管理弹层、局部宿主 token 重定义 | 保留 `conversation.input.dock` 列表语义与宿主 hero 类名；发布 `body[data-dsh-*]`；不要试图用自己的分支控件替换 |
| `@linxin666/dsh-client-ui-task-board` | 左栏行（order 20）、`main` 页与两个子槽、插件卡座 | 与 `dsh-context` 同 order 20，主题必须保持宿主稳定排序，不要按名称重排 |
| `@linxin666/dsh-client-ui-skill-explorer` | 左栏行（order 30）、`main` 页 | 同上 |
| `@michengai/dsh-skills-manager` | 左栏行（order 2）、`main` 页、设置区、设置导航图标 DOM 打标 | 它用 body 级 `MutationObserver` 改 `[role="dialog"] nav button`；主题不要重写设置导航文本，也不要在同一子树再挂一个高频 observer |
| `billion-context` | 仅设置页（`settings.section` + `plugins.bundle.config`） | 完全不重叠 v1 工作台；其 iframe 主题参数由背景亮度推断，主题改画布后需接受其明暗自判 |

**重复 UI 风险清单**（主题绝不能提供第二份）：
1. 文件树/编辑器（better-sidebar `editor` 同时接管宿主 `files` 页与 `dsh-resource://file/**`）。
2. 终端（宿主 `terminal` kind + better-sidebar `terminal-bottom`）。
3. Browser（宿主 `browser` kind）。
4. 上下文分解面板（宿主 `ContextMeter` 面板 + dsh-context）。
5. 费用账本/预算/余额（cost-meter）。
6. Git 变更/提交图（better-sidebar `git` 页 + git-graph）。
7. 任务/子代理（better-sidebar `subagent` 页 + task-board）。

---

## 8. Browser tab 结论

| 问题 | 结论 | 证据 |
| --- | --- | --- |
| 宿主是否提供 browser/webview 页？ | **是**。Desktop 有 `browser` kind（webview），Web profile 禁用 | `NM\dsh-better-sidebar\src\client\link-intercept.ts:4-8`（“the host's own browser tab (a kind the Web profile disables)”）；`THEME\src\client\compat\browser-menu.ts:31`（`querySelector('webview')` + `capturePage`）；`THEME\src\client\features\conversation\header-actions\entries.ts:36`（`kind: 'browser'`） |
| better-sidebar 是否提供？ | **否**，明确让位 | `src\client\builtins\tabs.tsx:9-13,72`；内置 6 个 tab 无 browser；仅留 `browserTabIcon`（`builtins\tab-icons.tsx:69-71`）与 `urlTarget` 认领机制 |
| 已安装插件是否提供？ | **否**。7 个插件均无 `webview`/browser kind 注册（唯一 `webview` 命中是 dshmarket 注释） | grep 统计：`dsh-context`/`cost-meter`/`task-board`/`skill-explorer`/`git-graph`/`skills-manager` = 0 |
| 能否注册一个 browser viewer？ | 技术上可以（`registerFileViewer` 或 `registerTab` + iframe/webview），但会与宿主 kind 重复且需要 Electron `webview` 权限 | — |
| 推荐 | **Browser 保持条件化**：仅当 `ctx.sidebarRightTabs.get('browser')` 存在时渲染入口，点击走 `ctx.sidebarRight.openTab('browser')`；主题只负责 pane 外观（`[data-dockkit-pane]`、地址栏区域） | `THEME\src\client\contracts\ports.ts:88-90,130-140` |
| 回退 | 无 browser kind（Web 或裁剪构建）→ 隐藏入口，外链走系统浏览器（`window.open`） | `src\client\link-intercept.ts:84-105`（fallback 到真实浏览器标签） |

---

## 9. 推荐的 peer / fallback 策略

### 9.1 peer 声明

```jsonc
"peerDependencies": {
  "dsh-better-sidebar": "^0.28.0",
  "dsh-context": "^0.73.3",
  "dsh-cost-meter": "^1.9.19"
},
"peerDependenciesMeta": {
  "dsh-better-sidebar": { "optional": true },
  "dsh-context": { "optional": true },
  "dsh-cost-meter": { "optional": true }
}
```

理由与约束：
1. **可选是硬要求**：profile 用 `autoInstallPeers: false`（`PROFILE\pnpm-workspace.yaml:5`），peer 不会被自动安装；声明只为类型与语义，不构成运行时依赖。
2. **不要放进 `inject`**。`ctx.inject(['betterSidebar'])` 会让主题的整段逻辑等待该服务；应仿照 `dsh-better-sidebar` 自己探测 `betterLocale` 的写法（`src\client\index.tsx:88-120`）用 `ctx.get('betterSidebar')` 惰性探测。
3. **能力门控优先于版本比较**：`betterSidebar.features.includes('fileIcons')`（`service.ts:867-882`）比 semver 判断更稳。
4. 类型导入用 `import type {} from 'dsh-better-sidebar'`（`src\context-types.ts:949-956`），运行时不加载该包。
5. `dsh-context` 与 `dsh-cost-meter` 只用于“读取投影/样式适配”，没有服务面可依赖（dsh-context 明确无服务，`context-diagnostics.ts:4`）。

### 9.2 三档回退

| 场景 | 主题行为 |
| --- | --- |
| 三插件全在（当前机器） | 右栏 = 宿主 DockKit + better-sidebar 原生 tab；底部 = better-sidebar 面板；composer 费用行读 `costUsage`；Context 面板随 DockKit 主题化 |
| 无 better-sidebar | 右栏 = 宿主原生 tab（files/terminal/browser）；**不渲染**底部工作台外壳、分栏把手、“在底部打开”类动作；中列底部留白维持 `--dsh-sidebar-height` 默认 0；会话头 utilities 只保留宿主条目 |
| 有 better-sidebar 但宿主无 `sidebarRight`/`sidebarRightTabs` | 视为“仅底部工作台”部署：右栏 tab 打开会静默入队（`native\surface.ts:143-193`），主题不得承诺右栏可打开插件页；隐藏依赖右栏的入口 |
| 无 cost-meter | 隐藏 composer 费用行与额度横条；**不自行计算**费用 |
| 无 dsh-context | 右栏无 Context 面板；主题的上下文环仍读宿主 `contextPressure`，不提供“简化版分解页” |
| 无 browser kind | 隐藏 Browser 入口，外链走系统浏览器 |
| better-sidebar 的半可选 peer（`dsh-client-ui-sidebar-right`）缺席 | 同“宿主无 sidebarRight”分支 |

### 9.3 版本门控

建议在 `src/contracts` 里维护一张最小能力表：

| 能力 | 探测方式 |
| --- | --- |
| better-sidebar 存在 | `ctx.get('betterSidebar')` 且 `version` 可读 |
| 文件图标扩展点 | `features.includes('fileIcons')` |
| tab 元数据/定向打开 | `features.includes('tabMeta')`、`'targetedOpen'` |
| 右栏可用 | `ctx.get('sidebarRight')?.openTab` 为函数 |
| 右栏类型注册表可用 | `ctx.get('sidebarRightTabs')?.get` 为函数 |
| browser 页存在 | 上者 `get('browser') !== undefined` |
| 费用投影 | 宿主投影 `costUsage` 存在（`useProjection` 返回非空） |

---

## 10. 主题化硬约束清单（实现阶段直接当验收项）

1. 根标记：`data-dsc-theme` **加** `body[data-dsh-deepclaude]`。后者让 `git-graph` 的 stock-light 判定失败（`BranchChip.tsx:36-46`），也让未来按 `data-dsh-*` 判定的插件识别到“已换肤”。
2. 保留 `data-ds-dark-theme` 与 `html { color-scheme }` 语义（`dsh-context` 与 `cost-meter` 都读它）。
3. 不改 `[data-dsh-center-col]` 的 `margin-bottom`，不覆写 `--dsh-sidebar-height`。
4. 不把 `main.conversation` 槽包进实体盒；必须包裹时 `display: contents`（`center-column.ts:44-50`）。
5. 不改 `[data-conversation-scroll]`、`[data-composer-seat]`、`[data-composer-card]` 的节点身份与锚点属性（`dsh-context\lib\client.js:26`；`THEME\...\host-dom.ts:400-437`）。
6. 左栏页脚保留 `[data-slot="sidebar.footer.action"]` 包装（cost-meter 的 `:has()` 依赖它）。
7. 会话头 utilities 保留 better-sidebar 的 order 10/20 两个条目，主题条目另选 order。
8. composer dock / input dock 是列表：git-graph 100、cost-meter 9/5/10，主题新增项避开这些语义位置。
9. 左栏面板清单通用渲染 `sidebar.panellist`（当前 5 个来源：market 1、skills-manager 2、context 20、task-board 20、skill-explorer 30），保持宿主排序。
10. 不注册 `sidebarRightTabs`、`sidebar.right.pane.tab`、`registerTab`、`registerFileViewer`、`urlTarget`。
11. 主题设置用 `settings.section` + `plugins.bundle.config`（key = 包名），与 `billion-context` / `task-board` 同法；不接管 `settings.plugins.tab` / `settings.plugin.item`（dshmarket 领地）。
12. 若实现页面缩放（Claude Code 密度），必须同时规划底部工作台的像素补偿；否则 `[data-dsh-bottom-panel]` 在非 1 倍缩放下会溢出或压住会话（`STYLE\packages\client\src\features\bottom-panel-fit\bottom-panel-fit.ts:1-75` 是现成做法）。
13. 每个作用域只挂一个 `MutationObserver`；`skills-manager` 已在 body 上挂了一个高频 observer（`lib\client.js:26`）。
14. 对第三方面板只做 token 层与“自有变量”层覆盖：`--lc-*`（context）、`--cm-opaque-base`（cost-meter）、`--gitgraph-stock-*`（git-graph 可选），不写组件类名。

---

## 11. Unknowns / evidence gaps

1. **rc.5 的 DockKit 属性集未实测**。`data-dockkit-*`、`data-sidebar-right-*` 的证据来自参考仓库对 `0.2.0-rc.2` / `0.2.1-rc.3` 的验证（`THEME\src\client\compat\host-dom.ts:17-57`），rc.5 是否新增/改名需 02 号票据的 host probe 复核。
2. **宿主 `browser` kind 在 Windows Desktop rc.5 是否默认启用未实测**。只有代码注释“Web profile 禁用”（`link-intercept.ts:6-7`）与参考仓库的 webview 用法可佐证。
3. **`dsh-better-sidebar` 的接入文档不在安装包内**。README 指向 `docs/external-plugin-guide.md`（`README_ZH.md:127`），但 `package.json` 的 `files` 未包含 `docs`，离线无法核对完整的第三方契约（事件、生命周期边界）。
4. **`dsh-context` 只有压缩产物**。`lib/client.js` 46 行 / 618 KB，结论全部来自字符串与 README；`defaultPlacement` 的 `tab` 与 `sidebar` 究竟对应哪两种宿主呈现，无法从产物确证。另：README 提到“reply-row jump”，但未找到对应的槽注册（仅 3 次 `register`），其实现方式未知。
5. **`dsh-cost-meter` 的槽位→视觉映射是推断**。由 entry id（`cost-meter-corner` / `qstrip` / `turn`）与 README 表格对照得出，需在运行页确认“仅金额模式”“简化侧栏”两种形态下的实际节点。
6. **版本漂移**：所有结论基于 0.28.2 / 0.79.0 / 1.9.50；票据记录的 0.28.0 / 0.73.3 / 1.9.19 未验证。`dsh-cost-meter` 1.9.50 新增的 `dsh-context` 联动（`slots/changed` + `locale==='dsh-context'`）在 1.9.19 中可能不存在。
7. **未做运行时验证**。本次为只读静态审计，未启动应用，因此“冲突风险”均为静态推断（缺槽、变节点、类名哈希、order 竞争），没有真实页面证据。
8. **`billion-context` 的宿主半未审**。`dist/agent/*` 与 `dsh.bundle.patch.yml` 会在宿主侧做代理/补丁，可能影响会话与上下文数据，超出本票据范围。
9. **`dsh-cost-meter` 的 `typert` 清单**（`./typert` 导出）未展开，`remote.costMeter.*` 的精确 RPC 形状未逐一核对。
10. **`dsh-better-sidebar` 的 `pluginSettings` 持久化位置**（sidebar 自有 prefs 文档的 `pluginSettings[<id>]`，`service.ts:131-145`）与宿主的实际存储文件映射未验证；若主题要持久化偏好，建议用宿主 `configForms` 而不是借用它的 `pluginSettings`。
