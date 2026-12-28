# dsh-ruinex

面向 DSH Desktop 的 Ruinex 工作台与 UI 增强插件（后续面向多 Agent 编排演进）。它在不替换宿主 React 节点、不移动宿主 DOM 父级、也不接管宿主插件契约的前提下，为桌面端提供三栏卡片壳层、左侧栏工作台、Windows 顶栏合并、输入区增强控制面、空白页用量卡片与精简设置区。

## 核心特性

- **左侧栏（Anchored Dock）**——固定顶部品牌行、白底微凸起「新会话」按钮、30px 紧凑全局导航与「工作区」标题栏，仅下方工作区会话列表滚动；全栏统一 8px 图标左轴与 32px 标签起始线，配合 1px 连续树状层级引导线和 2px DeepSeek 蓝选中竖条。底部账户区整理为单行圆角卡片，保留宿主头像、名称与联系方式，右侧横向排布远程模式、明暗主题切换、更新入口与设置齿轮；侧栏收起时自动回退为窄轨。
- **Windows 顶部包裹卡片与标题栏合并**——采用 framed-sheet 三栏壳层，中栏与右侧栏作为圆角卡片延伸至窗口顶端，会话标题、视图胶囊标签页、页头操作按钮与 DeepSeek 蓝鲸插件开关均在原生标题栏轴线上对齐；Windows 原生菜单（「应用 / 编辑」）平时收起，按 `Alt` 或悬停品牌行触发按钮就地展开；窗口变窄时自动平滑切换为双行卡内布局。
- **对话区**——保持宿主原生消息、Markdown、代码块、表格与流式输出不变；在页头提供 DeepSeek 蓝鲸开关（一键切换插件启用状态并打开设置），并在宿主运行行上叠加生成中引导语与宿主用时提示。
- **输入区**——输入框卡片与附件栏共用一体化表面，空白会话输入区底对齐；内置两级模型选择器（官方/账号领衔、快捷供应商、全目录搜索、厂商锁标、模型描述、四种排序与自定义顺序编辑器、峰谷费率徽标及 Agent Teams 开关）、推理强度滑杆、权限选择卡、上下文用量环，以及基于本机 IndexedDB 的新会话草稿记忆胶囊。
- **右侧工作台**——为原生 DockKit 右侧栏提供顶部延伸的圆角卡片外框并与 Windows 标题栏对齐，不注册自定义标签页或文件查看器，保持宿主及第三方右侧栏插件的原生行为。
- **空白页用量卡片**——在空白会话页展示全历史工作区与输入/输出环形图、26 周每日热力图和近 7 天柱图，由宿主路由 `GET /api/dsh-ruinex/usage` 与本机折叠缓存驱动，并在点击空白页鲸鱼动画时自动让位。
- **精简设置**——直接挂载在宿主设置表单中：顶部提供插件总开关，下设「左侧栏」「对话区」「输入区」「工作台」「数据与隐私」五个分区共 13 项功能开关及模型选择器偏好，所有配置通过宿主表单持久化。

主题激活时在 `document.body` 上写入 `data-dsh-ruinex` 与 `data-dsc-theme`，卸载时完整清理所有自有节点、样式与监听器；全程遵循宿主的 `data-ds-dark-theme`，不覆写 `color-scheme`。

## 安装与启用

请先完全退出 DSH Desktop（包含 Windows 系统托盘进程），再通过 DSH CLI 安装：

```sh
dsh plugin --profile desktop add dsh-ruinex
```

如未全局注册 `dsh` 命令，可使用已安装应用的 `resources/runtime/cli/bin/dsh`（Windows 为 `dsh.cmd`）。更新与卸载命令：

```sh
dsh plugin --profile desktop add dsh-ruinex@latest
dsh plugin --profile desktop remove dsh-ruinex
```

本地开发构建并链接到桌面端 profile：

```sh
npm ci
npm run build
dsh plugin --profile desktop add "D:/dsh-ruinex"
```

> **从 `dsh-deepclaude` 迁移（破坏性更名）**：插件包名、Cordis 配置 ID（`ui-skin-deepclaude` → `ui-skin-ruinex`）及本机草稿库（`dsh-ruinex.composer-memory`）已切换。旧用户请先完全退出 DSH Desktop，执行 `dsh plugin --profile desktop remove dsh-deepclaude`，再执行 `dsh plugin --profile desktop add dsh-ruinex` 并重新确认插件设置；用量与峰谷费率缓存会在 `cache/dsh-ruinex/` 下自动重建。

包通过 DSH 模块加载器暴露 `lib/client.js`，并在 `cordis.patch.yml` 中声明 bundle patch；`package.json` 声明 `engines.dsh` 为 `>=0.2.1-rc.5 <0.5.0-0`。客户端 fiber 仅静态注入 `slots`、`theme`、`locale` 三项必需服务，其余宿主服务按需惰性解析并在缺失时回退至宿主原生表面。

## 兼容性

- **平台**：面向 Windows 桌面端 DSH Desktop（`0.2.x` / `0.3.x` / `0.4.x`）；macOS 尽力支持；DSH Web 不在支持范围内。
- **第三方插件**：与 `dsh-better-sidebar`、`dsh-context`、`dshmarket`、`billion-context` 等使用公开插槽/端口的插件共存。主题不注册标签页、文件查看器或 `urlTarget`，不替换宿主 DOM；不支持会直接替换宿主 DOM 或抢占同一单占插槽的插件。

## 单独组合功能（可选）

除宿主加载入口 `./client` 外，包还导出 `./client-api`（ESM，CSS 已内联，React 为外部依赖）：

```ts
import { activateTheme, FEATURES } from 'dsh-ruinex/client-api'

const detach = activateTheme({ effect() {} }, {
  document,
  features: FEATURES.filter(feature => feature.id === 'sidebar-style'),
})
// detach() 会完整移除该功能与根标记
```

独立插件也可通过 `window.__DSH_RUINEX_CONTROLS__.mount('model-picker', { slot, directory })` 或 `dsh-ruinex/client-api` 导出的 `mountModelPicker` 在自有座位挂载同一套两级模型选择器。

## 开发与质量门禁

```sh
npm ci
npm run check   # typecheck → architecture → docs → build → test → bundle
```

- `npm run typecheck`——TypeScript 严格类型检查。
- `npm run check:architecture`——校验模块分层边界、颜色 token 单一来源（`src/client/theme/tokens.ts`）、禁止注册 tab/文件查看器/`urlTarget`，以及限制 `MutationObserver` 归属。
- `npm run check:docs`——校验仓库文档的相对链接有效性，禁止外链指向本地忽略目录。
- `npm test`——基于 `node:test` 与 `jsdom` 的单元测试套件（当前 216 项测试覆盖全部功能模块与激活接缝）。
- `npm run check:bundle`——校验 `lib/client.js` 与 `lib/client-api.js` 构建产物处于 1.5 MB 预算内。

## 许可证

MIT。参见 [LICENSE](LICENSE)。
