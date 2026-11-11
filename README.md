# dsh-deepclaude

面向 DSH Desktop 的 DeepSeek 品牌化 Claude Code 风格工作台主题层。它在不替换宿主 React 节点、也不接管宿主插件契约的前提下，为界面加入左侧栏工作台、对话区外观、带小吉祥物的输入区控制面、主题化右侧工作台和紧凑的设置区。

状态：**v1 已实现**，并在 v1 之后加入**输入区吉祥物**与**新会话草稿记忆**；已在 Windows 上的 DSH Desktop（`0.2.1-rc.5` 与 `0.2.2-rc.1`，后者保持相同的 frame class 与 prefix 表）完成真实宿主的对话/页头验证。参见[文档地图](docs/README.md)、[发布说明](docs/release-notes.md)、[需求](docs/requirements.md)、[所有权矩阵](docs/ownership-matrix.md)、[ADR](docs/adr/) 和[已归档的 v1 工单](docs/archive/v1-implementation/issues/)。

## v1 新增内容

- **左侧栏**——搜索入口/命令面板、状态分组（置顶/等待输入/进行中/空闲，可选空分组、工作区模式）以及编辑面板对话框。宿主行的顺序、所有权和会话行为保持不变。
- **对话区**——单行会话页头、Claude 风格回复排版与正文宽度、用户消息表面、代码/表格/引用样式、页头工具/浮层、过程摘要外观、工具/提示注释，以及被动的滚动进度胶囊。Markdown、代码、表格、流式输出和操作仍由宿主渲染。
- **Windows 标题栏带**——在桌面窗口里把会话标题、智能体/模式控件、右侧工具与会话视图 tabs 抬进原生 caption row：标题让开 File/Edit 菜单，右侧工具停在窗口按钮前，tabs 居中在剩余空间；原 header 收口为零高度，侧栏与工作台填充延伸到窗口顶端。宿主节点不换父级，窗口太窄时整组回退到原 header（[ADR 0028](docs/adr/0028-windows-header-band.md)）。
- **输入区**——支持搜索/供应商折叠/图标回退的模型选择器、Effort 滑杆、权限卡片、上下文环，以及附件/问题卡片注释。宿主服务缺失时，原生位置保持可见。
- **输入区吉祥物**（v1 后）——一只站在输入卡片右上边缘的小鲸鱼，跟随会话级别（空闲、思考、工作中），安静一分钟后入睡，回合或工具调用失败时显示 4.8 秒错误反应。[docs/gifs](docs/gifs/README.md) 中的五张源 GIF 由 `npm run mascot:assets` 转换为按内容寻址的动画 WebP 片段与静态 PNG 回退；客户端通过 `require.asset` 向 DSH 包资源路由请求它们。96×104 的座位右对齐在卡片上方、与卡片顶边重叠 4 px，在 shell 的侧栏/右栏轨道移动时跟随输入区，在窗口变窄或右栏打开时保持可见，在 reduced motion 下显示静态帧。它只读取宿主信号，从不写入输入区或对话记录。
- **使用卡**——问候语下方的空白会话 token 卡片：全历史工作区与输入/输出环形图、26 周每日热力图和七日柱状图。宿主侧折叠已存会话，缓存每个会话的折叠结果以支持热重启，并通过 `GET /api/dsc-usage` 提供一个 v2 快照。首次快照会绘制卡片：环形图从 12 点方向扫开，七根柱子从基线生长，热力图周淡入，所有可见读数从零递增；后续轮询落到新值且不重放，reduced motion 直接显示稳定卡片。
- **输入区草稿记忆**（v1 后）——在“新会话”页面，文本和粘贴的文件按宿主自己的会话 id 生成快照；回到另一个空白会话时，通过一个胶囊提供最新快照，而不是空的输入区。恢复通过输入区自己的输入表面重放（文本用合成 `paste`，文件用隐藏文件输入的 `change`），绝不写入宿主状态；快照存放在主题自己的 IndexedDB 中，带 7 天 TTL 和大小上限，在首个提示被接受或丢弃时移除，并可在“设置 → 已记住的草稿”中清除（[ADR 0018](docs/adr/0018-composer-draft-memory.md)）。
- **右侧工作台**——为宿主 DockKit 右侧栏提供 CSS/token 样式；为真实的 Better Sidebar 编辑器提供文件工作台外观（面板卡片、标签条、路径页头、树、Markdown/代码阅读表面、窄面板树浮层）；原生 Files/文档预览回退样式；预览文件树固定在文档左侧，打开文件时默认与文档并排；树宽可越过宿主的 180px 下限继续缩到 120px，再向左拖 2px 后，以 280ms 的宽度/透明度过渡收起文件树并让文档占满卡片；收起后点击整个顶部“文件”标签或标签内的黄色图标，会以同样的过渡展开文件树；可用性标记；存在 `dsh-better-sidebar` 时可选底部工作台样式；以及仅在宿主发布 browser kind 时出现的浏览器入口。
- **设置**——启用/禁用、密度、22 个功能开关（分组胶囊开关）、跟随 `<html lang>` 的中英双语主题自有文案、通过宿主配置表单持久化，以及只读的集成探测。

主题在激活时发布 `data-dsh-deepclaude` 与 `data-dsc-theme`，并在卸载时移除所有自有节点/监听器/样式。它保留宿主的 `data-ds-dark-theme`，且不写入 `color-scheme`。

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

包通过 DSH 模块加载器暴露 `lib/client.js`，并在 `cordis.patch.yml` 中声明 bundle patch；`package.json` 将 `engines.dsh` 声明为 `>=0.2.1-rc.5 <0.3.0-0`，因此 0.2 系列中的补丁版本可以加载，而 probe 无法识别的构建仍会降级为仅 token。吉祥物的 WebP 和 PNG 文件是 `lib/assets/mascot/` 下的包资源，由 DSH 客户端资源路由提供；加载器没有 `require.asset` 的宿主会保留输入区，但不显示吉祥物。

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
| DSH Desktop `0.2.2-rc.1` Windows | **支持** | 已验证 frame class `mP3x-q_frame`；24 个 Windows prefix 值与 rc.5 一致。 |
| DSH Desktop `0.2.1-rc.5` Windows | **支持** | 已验证 frame class `mP3x-q_frame`；Windows rc.5 复用 rc.3 的 24/24 prefix 表。 |
| DSH Desktop `0.2.1-rc.5` / `0.2.2-rc.1` macOS | **尽力支持/未验证** | 当前环境没有检查 macOS 的 `app.asar`；依赖哈希的布局样式可能失效。 |
| DSH Web | **不在范围内** | 显式声明 `web` 平台时，即使 frame class 碰撞，也不会声明桌面支持。 |
| 未知桌面构建 | **降级** | 仅应用 token 样式，并写入诊断标记 `data-dsc-host-diagnostic`；宿主插槽保持不动。 |

## 插件兼容性

**支持**（已验证的已安装组合）：`dsh-better-sidebar` 0.28.2、`dsh-context` 0.79.0、`dshmarket` 1.66.44、`billion-context` 0.1.202、`@linxin666/dsh-client-ui-git-graph` 0.4.14、`@linxin666/dsh-client-ui-skill-explorer` 0.4.14、`@linxin666/dsh-client-ui-task-board` 0.4.8、`@michengai/dsh-skills-manager` 1.2.26、`@local/dsh-coding-preset`。

**尽力支持**：其他使用公开插槽/端口的插件。**不支持**：自定义渲染器、其他主题、DOM 替换器，以及抢占同一单占插槽的插件。兼容意味着共存且不隐藏行为变化，而不是像素级一致。

**已移除**：`dsh-cost-meter` 已卸载，不是依赖。v1 不提供成本、余额或峰谷 UI，也没有相应回退。

主题从不注册标签页、文件查看器或外链 `urlTarget`，也从不移动宿主节点。`dsh-better-sidebar` 只负责底部工作台；它不存在时不渲染底部外壳。右侧栏由宿主 DockKit 负责；`sidebarRight`/`sidebarRightTabs` 缺失时，主题只写入回退标记，不添加条目。浏览器入口仅在宿主发布 browser kind 时出现。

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

只激活单个功能时，该功能依赖的宿主服务仍通过 `host` 选项按需提供；缺失时按 FR5 保留宿主原生表面。完整功能表见 `FEATURES`（24 个 visual + 3 个 base）。这个入口不经过 DSH 的模块加载器，等价于主题内部的激活接缝。

## 开发与质量门禁

```sh
npm ci
npm run check   # typecheck → architecture → mascot → port → docs → build → tests → bundle
```

- `npm test`——`node:test` 测试套件，覆盖激活接缝与各功能模块，使用贴近宿主的测试夹具。
- `npm run check:architecture`——层级边界、token 源之外禁止字面颜色、禁止注册 tab/文件查看器/`urlTarget`，并把 `MutationObserver` 限制在带作用域的 compat/core 模块。
- `npm run check:bundle`——客户端 bundle 与组合入口 bundle 各 1.5 MB 预算。
- 架构边界和 bundle 检查也会针对构建产物 `lib/client.js` 与 `lib/client-api.js` 运行。
- 视觉验证使用真实 Chromium 渲染宿主夹具（[visual-fixture.html](docs/evidence/fixtures/visual-fixture.html)）；仓库不依赖 Playwright。

当前证据（2026-11-09 复跑）：308 项测试通过；客户端 bundle 757,829 字节；吉祥物资源在五个状态下共 815,900 字节；每个宿主表面作用域一个 observer。吉祥物座位现在跟随输入区所在列和 shell frame 的面板轨道属性，因此侧栏开关会重新测量它，而不是把它留在原地；一个模拟宿主形状的无头 Chrome 页面切换 frame 的 `grid-template-columns` 时，打开和关闭各读到 0 px 漂移，而上一版 bundle 两个方向各漂移 141 px。吉祥物已在真实 `0.2.2-rc.1` Desktop 窗口中检查：在 2576×1544 下，96×104 的工作片段右对齐在输入卡片顶边，右栏打开时仍在；在 1024×911 下，侧栏收成抽屉时它仍在那里。夹具暴露并验证了一个侧栏 observer 循环修复（标题不再重写未变化的标签）。一个真实的 DSH Desktop rc.5 窗口验证了对话页头、770px 正文、14/20 正文（字号/行高）、用户气泡、围栏代码横幅、表格、消息操作，以及从构建产物加载时的右栏折叠保护。使用卡宿主侧针对真实存储计时：冷启动 6.5 秒，从 10.4 KB 折叠缓存热启动 1 毫秒；一个模拟 Desktop 的宿主（环境无 `DSH_HOME`）从该缓存返回耗时 18 毫秒。真实的 Better Sidebar 文件编辑器也在 1280×820 的浅色和深色外观下验证，包括窄面板树浮层。2026-11-05 又用同一张表复查了 `0.2.2-rc.1` Windows 的 `app.asar`：frame class 和全部 24 个 prefix 值均未变化。使用卡读数现在会随首次快照递增显示；`tests/usage-reveal.test.ts` 覆盖帧时钟、共享循环、reduced motion 和不重放路径。

## 已知限制

- 对话/页头的真实宿主验证在 DSH Desktop rc.5、1280×820、浅色模式下完成。输入区和设置区仍通过宿主夹具验证；右侧工作台的其他标签页（Git/Tasks/Terminal/Browser）也仍由夹具验证。Better Sidebar 文件工作台已在真实宿主中验证浅色和深色外观。
- 在检查 `app.asar` 的 frame class 和 shell 几何之前，`0.2.1-rc.5` 与 `0.2.2-rc.1` 的 macOS 均未验证。
- 运行时 DockKit 属性和输入区链路行为由宿主夹具验证，而不是真实 rc.5 会话。
- 对话内容由宿主渲染；主题不提供 Markdown/消息渲染器。
- Better Sidebar 文件工作台通过插件稳定的语义 class 后缀（`editorHeader`、`explorerRow` 等）以及宿主的 `data-dsh-native-tab-host`/`data-dsh-md-surface` 钩子选择编辑器。未来重命名会降级为面板卡片和原生编辑器，不会破坏编辑器。
- 功能开关只安装或卸载受影响的功能，不重装整个视觉层；宿主自有字符串永不翻译。
- 吉祥物已在真实 `0.2.2-rc.1` Desktop 窗口的 2576×1544 和 1024×911 下验证。其 96×104 座位使用实时 `[data-composer-card]` 几何，右对齐在卡片上方、重叠 4 px；侧面板打开或关闭时跟随输入区，窗口变窄或右栏打开时保持可见，只在卡片上方没有垂直空间时隐藏。加载器没有 `require.asset`，或宿主未发布 `uiSession`/`sessions`/`uiConversation` 中的任何一个时，它不显示。
- 可访问性覆盖是行为性的（角色、名称、键盘路径），不是完整的 WCAG 审计。

## 非目标

不做首页布局；除空白会话使用卡外，不做统计面板（书籍、模型或小时拆分）；不做问候语、品牌皮肤切换、完整设置中心、自定义 Markdown 渲染器、自定义文件/终端/浏览器引擎、右侧文件工作台之外的第三方深度 DOM 主题化、DSH Web 支持，或成本/余额/峰谷 UI。不使用 Anthropic 字体、Clawd 美术或 Sodium 引擎。

## 许可证

MIT。参见 [LICENSE](LICENSE) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

