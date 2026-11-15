# dsh-deepclaude

面向 DSH Desktop 的 DeepSeek 品牌化 Claude Code 风格工作台主题层。它在不替换宿主 React 节点、也不接管宿主插件契约的前提下，为界面加入左侧栏工作台、对话区外观、输入区控制面、主题化右侧工作台和精简的设置区。

状态：**v1 已实现**，并在 v1 之后加入**新会话草稿记忆**与**两级模型选择器**；已在 Windows 上的 DSH Desktop（`0.2.1-rc.5`、`0.2.2-rc.1`、`0.2.2-rc.2` 与 `0.2.2-rc.3`）完成真实宿主验证。两级选择器已在 rc.3 实机检查浅/深色、全目录搜索、描述/品牌/费率、设置与 Agent Teams。参见[文档地图](docs/README.md)、[发布说明](docs/release-notes.md)、[需求](docs/requirements.md)、[所有权矩阵](docs/ownership-matrix.md)、[ADR](docs/adr/) 和[已归档的 v1 工单](docs/archive/v1-implementation/issues/)。

## v1 新增内容

- **左侧栏**——搜索入口/命令面板、编辑面板对话框，以及浅色流光玻璃账户卡片：顶部保留宿主头像与名称并镜像账户联系方式，Remote 与设置齿轮收成右上两枚小图标，底部左侧是更新状态、右侧是反馈和登录/退出图标，两层之间只有一条 1px 细线；收起态回到宿主头像加齿轮的窄轨。宿主行的顺序、所有权和会话行为保持不变。
- **对话区**——单行会话页头、Claude 风格回复排版与正文宽度、用户消息表面、代码/表格/引用样式、页头工具/浮层、过程摘要外观和工具/提示注释。Markdown、代码、表格、流式输出和操作仍由宿主渲染。
- **Windows 标题栏带**——在桌面窗口里把会话标题、智能体/模式控件、右侧工具与会话视图 tabs 抬进原生 caption row：标题让开 File/Edit 菜单，右侧工具停在窗口按钮前，tabs 居中在剩余空间；原 header 收口为零高度，侧栏与工作台填充延伸到窗口顶端。宿主节点不换父级，窗口太窄时整组回退到原 header（[ADR 0028](docs/adr/0028-windows-header-band.md)）。
- **输入区**——Claude 风格两级模型选择器：一级包含官方/账号领衔、快捷供应商、当前模型补行、“更多模型”和 Agent Teams；二级提供全目录搜索、供应商折叠与键盘路径。菜单支持模型描述、厂商标识、发布标记、四种排序、可编辑自定义顺序、峰谷费率徽标、悬停/点击两种打开方式，以及独立外部挂载。宿主重枚举期间保留最后可用目录；第三方模型座位优先时主题让位；`modelDirectories` 缺失时原生位置保持可见。Effort 滑杆、权限卡片和上下文环保持原有行为；附件与问题卡片仍归宿主。
- **使用卡**——问候语下方的空白会话 token 卡片：全历史工作区与输入/输出环形图、26 周每日热力图和七日柱状图。宿主侧折叠已存会话，缓存每个会话的折叠结果以支持热重启，并通过 `GET /api/dsc-usage` 提供一个 v2 快照。首次快照会绘制卡片：环形图从 12 点方向扫开，七根柱子从基线生长，热力图周淡入，所有可见读数从零递增；后续轮询落到新值且不重放，reduced motion 直接显示稳定卡片。
- **输入区草稿记忆**（v1 后）——在“新会话”页面，文本和粘贴的文件按宿主自己的会话 id 生成快照；回到另一个空白会话时，通过一个胶囊提供最新快照，而不是空的输入区。恢复通过输入区自己的输入表面重放（文本用合成 `paste`，文件用隐藏文件输入的 `change`），绝不写入宿主状态；快照存放在主题自己的 IndexedDB 中，带 7 天 TTL 和大小上限，在首个提示被接受或丢弃时移除，并可在“设置 → 已记住的草稿”中清除（[ADR 0018](docs/adr/0018-composer-draft-memory.md)）。
- **右侧工作台**——为宿主 DockKit 右侧栏提供 CSS/token 样式；为真实的 Better Sidebar 编辑器提供文件工作台外观（面板卡片、标签条、路径页头、树、宿主原生 Markdown/代码阅读表面、窄面板树浮层）；原生 Files/文档预览回退样式；预览文件树固定在文档左侧，打开文件时默认与文档并排；树宽可越过宿主的 180px 下限继续缩到 120px，再向左拖 2px 后，以 280ms 的宽度/透明度过渡收起文件树并让文档占满卡片；收起后点击整个顶部“文件”标签或标签内的黄色图标，会以同样的过渡展开文件树；可用性标记；以及仅在宿主发布 browser kind 时出现的浏览器入口。
- **设置**——顶部是启用整个插件的开关，之后是左侧栏、对话区、输入区、工作台、数据与隐私五个功能分区，共 16 个功能开关；“输入区”的模型选择器下另有描述、悬停展开、快捷供应商、排序、自定义顺序和峰谷费率控件。设置页保持透明背景、细分隔线和字号层级，不引入侧边导航或完整设置中心。所有偏好通过宿主配置表单持久化。

主题在激活时发布 `data-dsh-deepclaude` 与 `data-dsc-theme`，并在卸载时移除所有自有节点/监听器/样式。它保留宿主的 `data-ds-dark-theme`，且不写入 `color-scheme`。外部插件可通过 `window.__DSH_DEEPCLAUDE_CONTROLS__` 的 `model-picker` 控制，或从 `dsh-deepclaude/client-api` 导入 `mountModelPicker`，在独立座位挂载同一套模型菜单。

## 安装与启用

包已发布到 npm，名称为 `dsh-deepclaude`。请完全退出 DSH Desktop（包括 Windows 托盘进程），再用应用自带的 CLI 安装：

```sh
dsh plugin --profile desktop add dsh-deepclaude
```

如果 `dsh` 命令未注册，请通过已安装应用的 `resources/runtime/cli/bin/dsh` 启动器（Windows 上为 `dsh.cmd`）运行同一命令。安装后重新打开 DSH Desktop。使用同一 profile 更新与移除：

```sh
dsh plugin --profile desktop add dsh-deepclaude@latest
dsh plugin --profile desktop remove dsh-deepclaude
```

包通过 DSH 模块加载器暴露 `lib/client.js`，并在 `cordis.patch.yml` 中声明 bundle patch；`package.json` 将 `engines.dsh` 声明为 `>=0.2.1-rc.5 <0.3.0-0`，因此 0.2 系列中的补丁版本可以加载，而 probe 无法识别的构建仍会降级为仅 token。

本地开发时，从本检出构建并链接到 profile：

```sh
npm ci
npm run build
dsh plugin --profile desktop add "D:/dsh-deepclaude"
```

客户端 fiber 只静态声明主题无法激活的 3 个宿主服务（`slots`、`theme`、`locale`）；其余服务在功能挂载时通过 `context.get` 惰性解析，缺失时按 FR5 降级为宿主原生表面，而不是让整个主题失效。

## 支持的平台

| 宿主 | 级别 | 说明 |
| --- | --- | --- |
| DSH Desktop `0.2.2-rc.3` Windows | **支持** | 实机验证 composer 的晚到 `modelDirectories` 服务、两级模型目录、描述/品牌/费率、搜索与两段 Escape、快捷供应商、自定义排序编辑器、Agent Teams 写入/停用确认，以及浅/深色和右侧栏打开状态。 |
| DSH Desktop `0.2.2-rc.2` Windows | **支持** | 实机验证 composer 的晚到 `modelDirectories` 服务、模型选择与 Effort；frame class 仍为 `mP3x-q_frame`。 |
| DSH Desktop `0.2.2-rc.1` Windows | **支持** | 已验证 frame class `mP3x-q_frame`；24 个 Windows prefix 值与 rc.5 一致。 |
| DSH Desktop `0.2.1-rc.5` Windows | **支持** | 已验证 frame class `mP3x-q_frame`；Windows rc.5 复用 rc.3 的 24/24 prefix 表。 |
| DSH Desktop `0.2.1-rc.5` / `0.2.2-rc.1` macOS | **尽力支持/未验证** | 当前环境没有检查 macOS 的 `app.asar`；依赖哈希的布局样式可能失效。 |
| DSH Web | **不在范围内** | 显式声明 `web` 平台时，即使 frame class 碰撞，也不会声明桌面支持。 |
| 未知桌面构建 | **降级** | 仅应用 token 样式，并写入诊断标记 `data-dsc-host-diagnostic`；宿主插槽保持不动。 |

## 插件兼容性

**支持**（已验证的已安装组合）：`dsh-better-sidebar` 0.28.2、`dsh-context` 0.79.0、`dshmarket` 1.66.44、`billion-context` 0.1.202、`@linxin666/dsh-client-ui-git-graph` 0.4.14、`@linxin666/dsh-client-ui-skill-explorer` 0.4.14、`@linxin666/dsh-client-ui-task-board` 0.4.8、`@michengai/dsh-skills-manager` 1.2.26、`@local/dsh-coding-preset`。

**尽力支持**：其他使用公开插槽/端口的插件。**不支持**：自定义渲染器、其他主题、DOM 替换器，以及抢占同一单占插槽的插件。兼容意味着共存且不隐藏行为变化，而不是像素级一致。

**已移除**：`dsh-cost-meter` 已卸载，不是依赖。主题不提供成本、余额或会话账单 UI；模型菜单中的峰谷费率徽标由主题自己的 host 路由提供，不读取该插件。

主题从不注册标签页、文件查看器或外链 `urlTarget`，也从不移动宿主节点。`dsh-better-sidebar` 的底部工作台保持插件原生，本主题不再提供底部工作台样式；右侧栏由宿主 DockKit 负责，`sidebarRight`/`sidebarRightTabs` 缺失时只写入回退标记，不添加条目。浏览器入口仅在宿主发布 browser kind 时出现。

## 单独组合功能（可选）

除 DSH 加载器使用的 `./client` 之外，包还导出 `./client-api`（ESM，CSS 已内联，React 为外部依赖）：

```ts
import { activateTheme, FEATURES } from 'dsh-deepclaude/client-api'

const detach = activateTheme({ effect() {} }, {
  document,
  features: FEATURES.filter(feature => feature.id === 'sidebar-search'),
})
// ... detach() 移除该功能与根标记
```

只激活单个功能时，该功能依赖的宿主服务仍通过 `host` 选项按需提供；缺失时按 FR5 保留宿主原生表面。完整功能表见 `FEATURES`（18 个 visual + 3 个 base；其中 16 个 visual 功能有用户开关）。这个入口不经过 DSH 的模块加载器，等价于主题内部的激活接缝。

独立插件也可以把同一套模型菜单挂到自己的座位：`window.__DSH_DEEPCLAUDE_CONTROLS__.mount('model-picker', { slot, directory })`，或从 `dsh-deepclaude/client-api` 导入 `mountModelPicker`。调用方提供结构化的 `HostModelDirectory`，返回的 disposer 会移除菜单、弹层、样式和订阅。

## 开发与质量门禁

```sh
npm ci
npm run check   # typecheck → architecture → port → docs → build → tests → bundle
```

- `npm test`——`node:test` 测试套件，覆盖激活接缝与各功能模块，使用贴近宿主的测试夹具。
- `npm run check:architecture`——层级边界、token 源之外禁止字面颜色、禁止注册 tab/文件查看器/`urlTarget`，并把 `MutationObserver` 限制在带作用域的 compat/core 模块。
- `npm run check:bundle`——客户端 bundle 与组合入口 bundle 各 1.5 MB 预算。
- 架构边界和 bundle 检查也会针对构建产物 `lib/client.js` 与 `lib/client-api.js` 运行。
- 视觉验证使用真实 Chromium 渲染宿主夹具（[visual-fixture.html](docs/evidence/fixtures/visual-fixture.html)）；仓库不依赖 Playwright。

当前证据（2026-11-15 复跑）：379 项测试通过；客户端 bundle 1,036,417 字节（`client-api` 963,812 字节）；每个宿主表面作用域一个 observer。两级模型菜单开放耗时在 jsdom 代理中约 4.5 ms；外部挂载、主/子 composer 座位选择、第三方座位让渡、最后可用目录、模型描述/品牌/排序、费率徽标和两条 host 数据路由都有独立测试。rc.3 实机确认 `/api/dsh-deepclaude/model-descriptions.json` 返回 69 条 family 规则与 28 条品牌规则，模型行显示品牌锁标、描述、`1017` 与费率徽标；`/api/dsh-deepclaude/peakrate` 在外网刷新失败时正确回退到随包的 42 条费率目录。实机还验证了快捷供应商进入一级、自定义排序编辑器、Agent Teams 写入与停用确认模态。账户卡片在无头 Chromium 中按 262×106 px 渲染，齿轮中心与账户行对齐，底部两枚图标右对齐；暗色宿主下卡片仍为浅色玻璃，收起态回到 36 px 头像加齿轮。夹具暴露并验证了一个侧栏 observer 循环修复（标题不再重写未变化的标签）。一个真实的 DSH Desktop rc.5 窗口验证了对话页头、770px 正文、14/20 正文（字号/行高）、用户气泡、围栏代码横幅、表格、消息操作，以及从构建产物加载时的右栏折叠保护。使用卡宿主侧针对真实存储计时：冷启动 6.5 秒，从 10.4 KB 折叠缓存热启动 1 毫秒；一个模拟 Desktop 的宿主（环境无 `DSH_HOME`）从该缓存返回耗时 18 毫秒。真实的 Better Sidebar 文件编辑器也在 1280×820 的浅色和深色外观下验证，包括窄面板树浮层。2026-11-05 又用同一张表复查了 `0.2.2-rc.1` Windows 的 `app.asar`：frame class 和全部 24 个 prefix 值均未变化。使用卡读数现在会随首次快照递增显示；`tests/usage-reveal.test.ts` 覆盖帧时钟、共享循环、reduced motion 和不重放路径。

## 已知限制

- 对话/页头的真实宿主验证在 DSH Desktop rc.5、1280×820、浅色模式下完成。模型选择器与设置已在 rc.3 实机验证；360px 布局、主/子 composer 同时挂载、第三方座位让渡和外部挂载仍由宿主夹具验证。右侧工作台的其他标签页（Git/Tasks/Terminal/Browser）也仍由夹具验证。Better Sidebar 文件工作台已在真实宿主中验证浅色和深色外观。
- rc.3 实机的费率路由因外网刷新不可用而返回随包目录；24 小时刷新、5 分钟失败重试、缓存损坏回退和最后有效快照由 host 测试覆盖，未把当前网络失败当作远端刷新成功。
- 在检查 `app.asar` 的 frame class 和 shell 几何之前，`0.2.1-rc.5` 与 `0.2.2-rc.1` 的 macOS 均未验证。
- 运行时 DockKit 属性、窄窗口与多 composer 边界仍由宿主夹具验证，而不是全部在真实 rc.5 会话中逐项走查。
- 对话内容由宿主渲染；主题不提供 Markdown/消息渲染器。右侧文件预览和计划页同样保持宿主原生 Markdown 排版。
- Better Sidebar 文件工作台通过插件稳定的语义 class 后缀（`editorHeader`、`explorerRow` 等）以及宿主的 `data-dsh-native-tab-host`/`data-dsh-md-surface` 钩子选择编辑器。未来重命名会降级为面板卡片和原生编辑器，不会破坏编辑器。
- 功能开关只安装或卸载受影响的功能，不重装整个视觉层；宿主自有字符串永不翻译。
- 可访问性覆盖是行为性的（角色、名称、键盘路径），不是完整的 WCAG 审计。

## 非目标

不做首页布局；除空白会话使用卡外，不做统计面板（书籍、模型或小时拆分）；不做问候语、品牌皮肤切换、完整设置中心、自定义 Markdown 渲染器、自定义文件/终端/浏览器引擎、右侧文件工作台之外的第三方深度 DOM 主题化、DSH Web 支持，或成本/余额/会话账单 UI。模型菜单的峰谷费率徽标是唯一例外。不使用 Anthropic 字体、Clawd 美术或 Sodium 引擎。

## 许可证

MIT。参见 [LICENSE](LICENSE) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

