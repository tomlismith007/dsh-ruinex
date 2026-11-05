# 右栏移植分析：把 `dsh-claude-desktop-theme` 的右侧栏 1:1 搬到 `dsh-deepclaude`

> **Archived (2026-11-04).** 分析已完成，右栏移植已落地；下方 “Status: analysis (未实施)” 是当时的规划状态。当前所有权见 [ADR 0006](../../adr/0006-right-panel-geometry-layer.md) 与 [release notes](../../release-notes.md)。

Status: analysis (未实施) · 参考基线 `dsh-claude-desktop-theme@ff758d0` (0.9.1) · 主仓 `dsh-deepclaude` 工作树

---

## 0. 结论摘要

参考实现的右栏**不是一套 CSS 皮肤**，而是一个约 2 700 行的 DOM 布局引擎：它调用宿主 `sidebarRight.float()/dock()` 把**已存在的标签页**逐个变成浮窗，再用自己算出的矩形（CSS 变量）把它们排成 1–2 列、任意行的卡片网格，并在每张卡片里注入标题行、标签芯片、搜索/刷新/更多/放大/关闭控件。宿主原来的 DockKit 标签条、空态和 pane 容器在这一层里被整体隐藏。

因此「一模一样」的真实含义是：**把 `src/client/compat/{right-panes,pane-tiles,pane-chrome,pane-icons,files-pane}.ts` + `src/client/features/right-panel/*.css` 一起移植**，而不是继续加主题 CSS。

主仓当前右栏是「CSS 皮肤 + 只读状态」：`features/right-sidebar/mount.ts`（7 KB 样式串）给 DockKit 卡片上色，`features/right-files/mount.ts`（25 KB 样式串）给 Better Sidebar 编辑器做皮肤，`compat/file-workbench.ts` 只生成面包屑。三者加起来仍**不拥有几何**，与参考的差距是结构性的。

三个必须先定的问题（见 §11）：

1. Files 面板到底用**宿主原生 Files**（参考实现）还是 **Better Sidebar 编辑器**（主仓现状）——两者是不同的文件 UI，不能同时当主视图。
2. 是否接受推翻 `requirements.md` §5.4「theme does not own geometry」与 `ownership-matrix.md` §4 的三行，并新增 ADR 0006。**不改文档就无法合法移植**。
3. 属性前缀用主仓 `data-dsc-*`（推荐）还是照抄 `data-ccd-*`。

---

## 1. 参考实现解剖

### 1.1 文件地图

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `features/right-panel/mount.ts` | 23 | 特性入口：挂两份 CSS + `mountFilesPane` + `mountRightPanes`，由 `config.features['right-panel']` 开关（默认 true） |
| `features/right-panel/frame.css` | 65 | 卡片外框：列底色、panel 内缩、surface 填充/描边/圆角/阴影、去宿主过渡 |
| `features/right-panel/right-panel.css` | 1 367 | 面板内部全部外观：标题条、Files 树、pane 卡片、seam、浏览器/终端/文本 pane、菜单、空态 |
| `compat/right-panes.ts` | 679 | 布局引擎：读标签页 → 分组 → float → 算矩形 → 写 CSS 变量 → seam 拖拽/键盘/最大化/收起 |
| `compat/pane-tiles.ts` | 132 | 纯几何：`reconcilePanes` / `tilePanes` / `resizePanes` |
| `compat/pane-chrome.ts` | 453 | 每张卡片的标题行 DOM：标题、标签芯片、控件、菜单、关闭组 |
| `compat/pane-icons.ts` | 25 (13 KB) | 18 个 1 000×1 000 的填充图标 + 2 个 24×24 描边箭头 |
| `compat/files-pane.ts` | 506 | Files 面板的筛选框、树开关、空态、文件标记、行过滤 |
| `compat/pane-labels.ts` | 170 | zh/en 文案表 |
| `contracts/ports.ts:84-131` | — | `SidebarRightPort`：`openResource/openTab/focus/close?/openTabs/toggleExpanded?/isExpanded?/float?/dock?` |
| `theme/tokens.css:187-207, 254-272, 287-289, 573, 677-710, 795` | — | `--ccd-right-panel-*`、`--ccd-files-*`、深浅两套颜色 |

### 1.2 运行时结构

```
mountRightPanel(ctx, env, scope)
├─ scope.add(env.dom.mountStyles(frameCss))
├─ scope.add(env.dom.mountStyles(rightPanelCss))
├─ scope.add(mountFilesPane(document, report))
└─ scope.add(mountRightPanes(ctx, document, report))
      └─ ctx.inject(['sidebarRight'], scope => …)   // 没有 float/dock 就返回空 disposer
            └─ createRightPanes(document, sidebar, report)
```

`createRightPanes` 的循环由四类信号驱动：`MutationObserver`（body 子树 + 一组属性过滤）、`ResizeObserver`（surface / frame / 导航列）、`sidebar.openTabs.subscribe`、`window.resize`。所有入口都走 `schedule()`：重入时 `queueMicrotask` 排队，`sync()` 抛错走 `report()`。

### 1.3 四个关键机制

**(a) 标签页 → 浮窗。** 对每个还没 `[data-dockkit-float]` 的 `[data-dockkit-content="<tabId>"]`，调用 `sidebar.float(tabId, paneRect)` 一次（`asked` 集合去重，失败回滚并上报）。参考代码注释记录了一个真实事故：在宿主恢复布局期间抢先 `openTab('files')` 会让 `rightbar.session` 抛 `sidebarRight: tab "<id>" has no committed occurrence`，整列失效——所以「打开预览时补开文件树」被绑定到用户动作、且 `setTimeout(…, 0)` 延后到宿主提交之后（`pairPreviewWithTree`）。

**(b) 几何由 CSS 变量写入。** `place()` 写 `--ccd-pane-left/top/width/height`，`right-panel.css` 用 `!important` 压过宿主浮窗的内联矩形：

```css
[data-ccd-pane] { left: var(--ccd-pane-left) !important; top: …; width: …; height: …;
                  border: 1px solid var(--ccd-right-panel-border);
                  border-radius: var(--ccd-right-panel-radius); background: var(--ccd-card);
                  box-shadow: var(--ccd-right-panel-shadow); }
```

**(c) 分组。** `groupsOf()` 把标签页折叠成组：`files` 组（树 + 所有文件预览，共用一个卡片，树在左、预览在右）、`terminals` 组、`browsers` 组，其余每个标签页自成一组。组 id 决定卡片身份，`reconcilePanes` 只按 id 增删，不重建。

**(d) 布局求解。** `tilePanes(area, layout, gap)`：最多两列；列宽 = `usableWidth × share`（`share` 夹在 0.15–0.85）；行高 = `usableHeight × sizes[i]`；`gap = 12`，只在相邻之间留缝，矩形贴边。`resizePanes` 只改被拖的那条边界的两个分数，行内两格之和恒为 1。

---

## 2. UI 规格（可直接照做）

### 2.1 卡片与外框（`frame.css`）

| 项 | 值 |
| --- | --- |
| 列底色 | `--ccd-canvas` (`#fcfcfb` / 深色见 §2.8) |
| panel 内缩 | `padding: var(--ccd-right-panel-inset)` = **8px**（卡片与列上/右/下的留白） |
| 卡片填充 | `var(--ccd-card)` = `#ffffff` |
| 描边 | `1px solid var(--ccd-right-panel-border)` = `#d7d7d6`（深色 `#484848`） |
| 圆角 | `var(--ccd-right-panel-radius)` = `12px` |
| 阴影 | `0 1px 3px rgb(0 0 0 / 4%), 0 5px 14px rgb(0 0 0 / 8%)`（深色 `0 1px 2px rgb(0 0 0 / 35%), 0 4px 10px rgb(0 0 0 / 35%)`） |
| 适用条件 | 仅 `[data-sidebar-right-open]`；折叠时画卡会盖住中栏 |
| 过渡 | `[data-animating]`、其 `.handle`、dock/empty/divider 全部 `transition: none` |
| 列 0 左缘 | `border-left: 0`（列外缘不是卡边） |

卡片画在 `[data-dockkit-surface]` 上——它是唯一包住分栏所有列的盒子，所以两栏共享一张卡，中间是卡内发丝线。

### 2.2 标题条（未分栏时的 DockKit strip）

| 项 | 值 |
| --- | --- |
| 高度 | `32px`，`padding-block: 4px` |
| 横向内距 | `calc(var(--dsh-dockkit-strip-inline-start, 10px) - 6px) 8px`（扣掉 4px，让第一个 24px 方块离卡边 4px；同时给 macOS 全屏红绿灯让位） |
| 标签 | 无底色、无内距、文字 `#52514f`；hover 才给 `--ccd-hover` |
| 标签图标 | 24×24、`padding: 4px`、圆角 6px、底 `#d3e2f9`、图标色 `--ccd-accent` |
| Files 标签 | 图标被换成插件节点 `[data-ccd-files-mark]`：同尺寸蓝底 + `--ccd-icon-files-list` 蒙版，墨色 `#304e91` |
| 控件 | split / fullscreen / add-tab / strip-chrome 全部 **26×26**，图标 14px，`gap: 0`，hover `--ccd-hover` |
| 分栏发丝线 | `[data-dockkit-divider]::before { top: 32px; background: var(--ccd-border) #e3e3e1 }` |

### 2.3 Pane 卡片（分栏后）

每张卡 = 一个宿主浮窗，`position: fixed`（宿主给的），尺寸由变量写死。

| 项 | 值 |
| --- | --- |
| 标题行 | 32px，`padding-inline: 8px`，`cursor: default`（浮窗拖拽把手被停用） |
| 标题 | 14px / 20px，色 `#52514f` |
| 控件 | 26×26，图标 **16px**，`border: 0`，`border-radius: 6px`，透明底 |
| 隐藏 | `[data-dockkit-float-dock]`、`[data-dockkit-float-resize]`（拖 dock 回去与改尺寸都归 tiler） |
| 标签芯片 | `min-width: 96px; max-width: 200px; height: 24px; padding: 3px 3px 3px 4px; border-radius: 6px; font-size: 13px; line-height: 18px` |
| 芯片 hover | `#f2f2f2`；选中 `#e6e6e6` + 墨色 `#0b0b0b` |
| 关闭按钮 | 18×18，圆角 5px，图标 10px；hover `#d9d9d9`，按下 `#cecece` |
| 关闭组 | 捕获阶段拦截宿主关闭按钮；`data-ccd-close-tab` 标记用于「只关单页」的转发 |
| 面板收起 | `:not([data-sidebar-right-open]) [data-ccd-pane], [data-ccd-pane-seam] { display: none }` |
| 分栏模式 | `[data-dockkit-surface][data-ccd-panes] { background: transparent; border: 0; box-shadow: none; overflow: visible }`；strip / tab / add-tab / split-button / pane 的第二子节点全部 `display: none` |

### 2.4 布局与 seam

| 项 | 值 |
| --- | --- |
| 列数 | 1–2（`DockLayout` 只支持两列，浮窗不受限） |
| 行数 | 每列任意 |
| 间隙 | `GAP = 12`（**无可见分隔线**，缝就是间距） |
| 拖拽命中带 | `[data-ccd-pane-seam]`：`position: fixed`、`z-index: calc(var(--dsh-dockkit-float-layer, 60) + 2)`、`touch-action: none`；行向 `cursor: row-resize`，列向 `col-resize` |
| 最小份额 | `MIN_SHARE = 0.15`；行最小 96px、列最小 160px、文件树最小 140px（按 `min(0.15, px/extent)` 折算） |
| 键盘 | `ArrowUp/Down/Left/Right` 每次 24px（`Shift` 8×）、`Home/End` 到端点；`role="separator"` + `aria-valuemin/now/max`（百分比） |
| 文件树分隔 | `boundary.files` 走 `state.fileShare`，默认 `0.4`，夹在 `[min, 1-min]` |
| 拖拽态 | 根节点 `[data-ccd-pane-dragging]` → `user-select: none` |

### 2.5 Files 面板

未分栏（单卡）与分栏（树 + 预览合成一张卡）两套布局，共用同一套行样式。

| 项 | 值 |
| --- | --- |
| 头部 | 32px，`padding: 0 8px`，`gap: 4px`，无下边框；宿主的根路径标签隐藏，筛选框占它的位 |
| 筛选框 | 26px 高，圆角 8px，`1px solid #e3e3e1`，`padding: 0 8px`，`gap: 6px`，13px 字；放大镜 16px 蒙版 |
| 聚焦 | `border-color: var(--ccd-accent)` + `box-shadow: 0 0 0 3px color-mix(in srgb, var(--ccd-accent) 11%, transparent)` |
| 清除按钮 | 16px 座，`--ccd-icon-plus` 转 45°，空查询时 `[hidden]` |
| 树体 | `padding: 8px 8px 8px`；行距 **24px**（参考是 @2x 的 48 设备像素） |
| 行 | `padding: 2px 8px 2px 3px`，`gap: 5px`，圆角 6px，13px/20px，墨色 `#0b0b0b` |
| 目录 | 宿主文件夹图标隐藏，换成 16px `--ccd-icon-chevron-right` 蒙版；`aria-expanded="true"` → `rotate(90deg)`，0.15s |
| 文件 | 两种标记：正文/许可证 = 页面；编程/配置扩展名 = 尖括号。扩展名清单写在 CSS 里（`.c .cc .cpp .cs .css .dart .ex .exs .go .gradle .graphql .h .hpp .hs .html .ini .java .js .json .json5 .jsonc .jsx .kt .kts .less .lua .mjs .ml .php .pl .proto .ps1 .py .r .rb .rs .sass .scala .scss .sh .sql .svelte .swift .tf .toml .ts .tsx .vue .wasm .xml .yaml .yml .zig .cjs .mts .cts /Dockerfile /Makefile`） |
| 收起树 | `[data-ccd-files-tree="hidden"]`：树体 `display:none`，头下留一行 24px 的「展开文件树」；分栏时该行缩成 26×26 图标 |
| 过滤 | 按**文件名**（路径最后一段）小写包含匹配；命中的祖先链保留，其余行 `[data-ccd-files-hidden]`；无命中显示 `没有匹配的文件` |
| 空态（单卡） | 28px 文件夹标记 + 13/19 标题 + 12/15 说明，整体居中，`padding: 0 24px` |
| 分栏合成卡 | `[data-files-root]` 变 grid：`grid-template-columns: var(--ccd-files-tree-width, 34%) minmax(0,1fr)`，`grid-template-rows: 32px minmax(0,1fr)`；树占第 1 列两行，预览第 2 列；分隔线是 `::after` 的 1px，`left: 34%` |
| 窄卡 | `rect.width < 420` → `[data-ccd-files-compact]`：只显示树，隐藏空预览 |
| 合成时机 | 预览浮窗已存在（`preview.hasAttribute('data-dockkit-float')`）才合并，避免 React 提交过程中树不可用 |

### 2.6 Terminal / Browser / Text pane

**Terminal**：标题 `终端 <workspace>`（宿主标题若是 `zsh/bash/fish/pwsh/powershell/cmd/终端/terminal` 或等于 tabId 则退回工作区名）；多标签时芯片为 `终端 1 <workspace>`；`+` 调 `sidebar.openTab('terminal')`；标题行只保留 32px 几何。

**Browser**：标题行变成 **68px 两行网格**：

```css
[data-ccd-pane-kind="browser"] [data-dockkit-float-grip] {
  display: grid; grid-template-columns: minmax(0,1fr) auto 26px;
  grid-template-rows: 28px 28px; height: 68px; padding: 4px; gap: 4px;
  border-bottom: 1px solid var(--ccd-border);
}
```

第 1 行：标签芯片 / 控件 / 关闭；第 2 行：`[data-ccd-browser-navigation]`（后退、前进、刷新、地址槽）。地址输入框是**宿主真实表单**，被 `position: fixed` 到 `--ccd-address-left/top/width/height`（`ResizeObserver` 镜像 `[data-ccd-browser-address-slot]` 的矩形），输入框 24px 高、圆角 6px、`.5px` 描边、14px 字，提交按钮隐藏。加载态是 `[data-ccd-browser-wait="loading"]` 覆盖层：`#f7f7f7` 底 + `#d1d0ce` 点阵（`radial-gradient(... .75px, transparent .75px)` / `16px 16px`）+ 48px 圆角方块图标；`idle` 时变纯卡片。`⋮` 菜单含「保存截图」（`[data-ccd-browser-menu]`）。

**Text**：标题下显示相对路径（`relativeFilePath(path, cwd)`，去掉 `dsh-resource://file/session/<id>` 前缀并 `decodeURIComponent`）；`data-ccd-preview-path` 14px/20px；Markdown 有 `[data-ccd-markdown-toggle]`（预览/源码，驱动宿主 `[data-document-viewer-menu]`）；刷新按钮点宿主 `[data-textpreview-tool="reload"]`；代码区 `pre code` 字重 500，行号保持 400。

### 2.7 最大化 / 全屏 / 空态

| 项 | 值 |
| --- | --- |
| 最大化区域 | 左 = 导航列 `right`（或中栏 `left`、frame `left`）+ 8；上 = `max(中栏 top, Windows 标题栏 40)` + 8；右/下 = frame 边 − 8 |
| 最大化态 | 面板 `[data-ccd-pane-expanded]`；非当前组 `[data-ccd-pane-inactive] { display: none }`；seam 全部移除 |
| 退出 | `Esc`（焦点不在输入类元素时）；或再点放大按钮 |
| 切组 | 活动标签页换组时，最大化跟着换组；组消失则取消最大化 |
| macOS 全屏 | `html[data-platform="darwin"]:not([data-fullscreen]) [data-sidebar-right-panel="fullscreen"] [data-ccd-pane-leading] [data-dockkit-float-grip] { padding-inline-start: 88px }`（红绿灯让位） |
| 空态 | 宿主 `[data-dockkit-empty]` 里的一行说明被隐藏，换成 28px 文件夹 + 标题 + 说明的居中块；分栏模式下整个 empty 隐藏 |
| 关最后一页 | 先盖 `[data-ccd-panes-closing]`，延后一拍重读 `openTabs`，确认无记录才 `toggleExpanded()` 收起整列 |

### 2.8 颜色 token（浅 / 深）

| token | 浅 | 深 |
| --- | --- | --- |
| `--ccd-canvas` | `#fcfcfb` | 见 tokens 深色块 |
| `--ccd-card` | `#ffffff` | — |
| `--ccd-border` | `#e3e3e1` | `#383838` |
| `--ccd-right-panel-border` | `#d7d7d6` | `#484848` |
| `--ccd-right-panel-glyph-bg` | `#d3e2f9` | — |
| `--ccd-files-ink` | `#0b0b0b` | — |
| `--ccd-right-panel-tab-ink` | `#52514f` | — |
| `--ccd-files-chip-ink` | `#304e91` | — |
| `--ccd-file-tab-hover` | `#f2f2f2` | `var(--ccd-hover)` |
| `--ccd-file-tab-selected` | `#e6e6e6` | — |
| `--ccd-file-close-hover` | `#d9d9d9` | `var(--ccd-hover-strong)` |
| `--ccd-file-close-pressed` | `#cecece` | `var(--ccd-border-strong)` |
| `--ccd-browser-canvas` | `#f7f7f7` | `#242423` |
| `--ccd-browser-dot` | `#d1d0ce` | `#454542` |
| `--ccd-text-muted` | `#8f8f8a` | `#999991` |
| `--ccd-text-placeholder` | `#89877f` | `#999991` |
| `--ccd-hover` | `#f0f0ee` | — |
| `--ccd-track` | `#f3f3f2` | — |
| `--ccd-view-menu-shadow` | `0 1px 3px rgb(0 0 0/.08), 0 8px 20px rgb(0 0 0/.12), 0 16px 32px rgb(0 0 0/.06)` | — |

### 2.9 尺寸 token

| token | 值 |
| --- | --- |
| `--ccd-right-panel-inset` | `8px` |
| `--ccd-right-panel-strip-height` | `32px` |
| `--ccd-right-panel-gutter` | `8px` |
| `--ccd-right-panel-gap` | `12px` |
| `--ccd-right-panel-glyph-size` | `24px` |
| `--ccd-right-panel-radius` | `var(--ccd-radius-panel)` = `12px` |
| `--ccd-files-row-height` | `24px` |
| `--ccd-files-field-height` | `26px` |
| `--ccd-files-glyph-size` | `16px` |
| `--ccd-radius-row` / `--ccd-chip-radius` | `8px` / `6px` |
| 代码常量 | `GAP = 12`、`HEADER = 32`、`MIN_SHARE = 0.15`、`fileShare = 0.4`、compact `< 420`、行最小 `96`、列最小 `160`、树最小 `140` |

---

## 3. DOM 契约（必须存在的宿主 hook）

| hook | 用途 | 主仓是否已在用 |
| --- | --- | --- |
| `[data-sidebar-right-panel]` | 面板根；`[data-sidebar-right-open]` 判开合 | ✅ |
| `[data-sidebar-right-session]` | 会话 id（分组/状态键） | ⚠️ 仅 CSS |
| `[data-dockkit-surface]` | 卡片承载盒 | ✅ |
| `[data-dockkit-strip]` / `-tab` / `-tab-title` / `-strip-chrome` / `-split-button` / `-add-tab` | 原生标签条 | ✅（部分） |
| `[data-dockkit-pane]` / `-empty` / `-divider` / `-column` | 原生分栏 | ✅ |
| `[data-dockkit-content="<tabId>"]` | 一个标签页的 body | ❌ |
| `[data-dockkit-float]` / `-float-active` / `-float-grip` / `-float-title` / `-float-close` / `-float-dock` / `-float-resize` | 浮窗与标题行 | ❌ |
| `[data-dockkit-host="dock"|"float"]` | 层 | ❌ |
| `[data-files-root]` / `-body` / `-entry` / `-path` / `[data-files-reload]` | 原生 Files 树 | ✅（回退皮肤） |
| `[data-textpreview-path]` / `-tool="reload"` / `[data-document-viewer-menu]` | 文本预览 | ✅ |
| `[data-slot="sidebar.right.tab.files.actions"]` / `…document.actions` | 插槽根（`display:contents`，需 `!important` 压制） | ❌ |
| `[data-dsh-dockkit-strip-inline-start]` | 宿主写入的 strip 起点（红绿灯让位） | ❌ |
| `--dsh-dockkit-float-layer` | 浮窗层 z-index 基数（默认 60） | ❌ |
| 哈希类 `._6Qf49G_frame` / `_sidebarCol` / `_centerCol` / `_rightbarCol` | 最大化区域与列底色 | ❌（主仓 `compat/host-build.ts` 有前缀表机制） |
| `[data-ccd-header-view]`（参考自建） | 会话头部视图按钮的 `aria-pressed` 同步、点已激活按钮关闭该 pane | ❌ |

---

## 4. 用户可见功能清单

1. 右栏是一张浮在列里的圆角卡片（8px 内缩、12px 圆角、发丝描边、双层阴影）。
2. 标签页以 24px 蓝底方块 + 文字呈现，不是填充式芯片。
3. 打开第二个标签页 → 自动分两列；第三个 → 在较空的一列里上下分。
4. 任意两条边界都能拖：列宽、行高、文件树宽度；有键盘替代与 ARIA 数值。
5. 每张卡片自带标题、标签芯片、搜索、刷新、更多、放大、关闭；关闭按钮关整组。
6. 放大一张卡片 → 覆盖会话区（保留左导航），`Esc` 还原。
7. Files：筛选文件名、收起/展开树、点目录展开、点文件在右侧预览、窄卡片只留列表。
8. Terminal：多标签、`+` 新建、工作区名。
9. Browser：地址栏、前进/后退/刷新、标签、截图菜单、加载态。
10. Text：相对路径、Markdown 预览/源码切换、刷新。
11. 收起整列时 pane 与 seam 一起消失，不留 `position: fixed` 残影。
12. 关掉最后一个标签页 → 整列自动收起（延迟一拍，避开宿主提交）。

---

## 5. 主仓现状与差距

| 能力 | 参考 | 主仓现状 | 差距 |
| --- | --- | --- | --- |
| 卡片外框 | `frame.css` 65 行 | `right-sidebar/mount.ts` 已有等价规则 | ≈ 已达成，只差 token 命名 |
| 标题条 | 32px、24px 蓝方块、26px 控件 | strip 44px、tab 28px、图标 15px、无蓝方块 | 需重做 |
| 分栏 | 1–2 列 × 任意行、12px 缝、可拖 | 宿主原生双列，主题不碰几何 | **需新建引擎** |
| Pane 标题行 | 自建 chrome（标题/芯片/控件/菜单） | 无 | **需新建** |
| Files 面板 | 宿主原生树 + 筛选 + 收起 + 合成卡 | Better Sidebar 编辑器皮肤 + 面包屑 | **产品口径不同** |
| Terminal / Browser / Text | 各自定制 | 仅宿主默认 | 需新建 |
| 最大化 | 自算区域 + `Esc` | 无 | 需新建 |
| 空态 | 自建居中块 | 仅 CSS | 需新建 |
| 开合模型 | `openTabs` 快照 + 订阅 | 从 DOM 的 `aria-selected` 反推 | 需接端口 |
| 浮窗 API | `float/dock/focus/close` | 未声明（`sidebarRight` 只声明了 `openTab`） | 需扩契约 |
| 属性前缀 | `data-ccd-*` | `data-dsc-*` | 需统一 |
| 文案 | zh/en 表 | 部分硬编码 | 需抽表 |

---

## 6. 约束冲突（必须先处理）

| 文档 | 原文 | 冲突 |
| --- | --- | --- |
| `docs/requirements.md:95` | "the theme applies CSS/tokens only" | 移植后主题拥有几何 |
| `docs/requirements.md:115` (FR1) | "must not replace host React nodes or move nodes when a slot/port exists" | 参考不 reparent 任何 React 节点，只写属性/样式/浮窗矩形 → **可满足**，需写明 |
| `docs/requirements.md:116` (FR2) | "must not register `sidebarRightTabs`, tabs, file viewers, or `urlTarget`" | 参考同样不注册，只 float 已有标签 → **可满足** |
| `docs/requirements.md:98` | "drag/dual/float/zoom behavior remains plugin-owned; the theme does not move geometry" | 直接冲突 |
| `docs/ownership-matrix.md:82` | "Right sidebar DockKit shell … theme CSS/tokens; no tab registration" | 需补 "pane tiling via float()" |
| `docs/ownership-matrix.md:84` | "Right file workbench … no behavior takeover" | 需改写 |
| `docs/ownership-matrix.md:87` | "Drag, dual-column, float, zoom … theme does not own geometry" | 直接冲突 |
| `docs/adr/0001-react-first-hybrid.md` | "compat adapters only where the host exposes no service" | 宿主只提供 `float/dock`，不提供分栏布局服务 → **属于允许的 compat adapter**；但"rejected a style-style DOM engine"一句需澄清边界 |
| `docs/adr/0002-host-plugin-boundary.md` | "right sidebar belongs to the host's DockKit" | 需补一句"含以 float 为原语的 pane 层" |

结论：**新增 ADR 0006「Right panel pane layer」**，并同步改 `requirements.md` §5.4/FR1/FR2、`ownership-matrix.md` §4 三行。否则实现完成即违规。

---

## 7. 方案对比

| | A. 原样移植（compat + CSS） | B. React 重写 | C. 混合（推荐） |
| --- | --- | --- | --- |
| 视觉 1:1 | ✅ 最高（同一套数值） | ⚠️ 宿主双列上限，做不出多行 | ✅ |
| 功能 1:1 | ✅ | ❌ 无法控制浮窗矩形 | ✅ |
| 工作量 | 中（移植 + 适配前缀/契约） | 大（要重写几何） | 中 |
| 维护成本 | 高（依赖宿主内部 hook） | 中 | 高 |
| 与 ADR 0001 | 属 compat adapter，需补 ADR | ✅ | ✅ |
| 与现有 `right-files` | 冲突（两套 Files） | 可共存 | 决策：旧皮肤整体退场，只留移植层 |

**推荐 C**：几何/浮窗/chrome 这类"宿主没有服务"的部分照搬参考的 compat 代码（`pane-tiles` 可逐字复制，`right-panes`/`pane-chrome`/`files-pane` 改前缀与契约）；新增的、宿主有插槽的部分（如未来的右栏头部按钮、设置项）继续用 React。最终执行时旧 `right-files`/`right-sidebar` 皮肤整体删除（2026-11-03），右栏 Files 与编辑器全部交回宿主原生，底部工作台特性不受影响。

---

## 8. 分阶段计划

| 阶段 | 内容 | 交付物 | 验收 |
| --- | --- | --- | --- |
| **P0 契约** | 扩 `RuntimeHostContext.sidebarRight`（`float/dock/focus/close/openTabs/toggleExpanded/isExpanded`）；新增 `contracts/right-panel.ts`；`features/right-panel/` 骨架 + 开关 | 类型 + 空实现 | `npm run typecheck`；开关关闭时零视觉变化 |
| **P1 卡片与标题条** | 移植 `frame.css`；strip/tab/控件段；Files 蓝方块节点；26px 控件 | CSS + 小 DOM | 与参考 1392×932 截图对齐 |
| **P2 Pane 引擎** | 逐字移植 `pane-tiles.ts`；移植 `right-panes.ts`（分组/float/place/seam/拖拽/键盘/最大化/收起）；移植 `pane-chrome.ts` | 3 个模块 + 样式 | 1/2/3 个标签 → 1 列 / 2 列 / 2 列 3 卡；拖拽、`Esc`、收起、卸载 dock 回 |
| **P3 Files 面板** | 移植 `files-pane.ts`（筛选/开关/空态/标记/过滤）；树样式；合成卡 grid；compact | 1 模块 + 样式 | 筛选、收起/展开、34% 分隔线可拖、<420px 变列表 |
| **P4 Browser / Text** | 68px 网格、地址镜像、导航、等待层、截图菜单；相对路径、Markdown 切换、刷新 | 样式 + chrome 扩展 | 地址栏随窗口/分栏变化对齐；加载态；代码字重 |
| **P5 Terminal / 头部联动** | 终端芯片与 `+`、工作区名；`[data-ccd-header-view]` 的 `aria-pressed` 与点击关闭 | chrome 扩展 | 多终端切换；头部按钮状态正确 |
| **P6 打磨与文档** | a11y（separator/aria-value/focus-visible/reduced-motion）、全屏红绿灯、i18n 表、ADR 0006 + 文档改写、README 截图、release notes | 文档 + 截图 | `npm run check`；截图口径复核 |

估时：P0 0.5d、P1 1d、P2 2–3d、P3 1–2d、P4 1–2d、P5 1d、P6 1d → **8–11 个工作日**。

---

## 9. 验收方法

1. **像素对照**：同一窗口 1392×932 @2x、默认配色、Geist；分别截参考与主仓的右栏（1 页 / 2 页 / 3 页 / Files 打开 / 浏览器 / 最大化），叠图看 1px 级偏差。
2. **行为脚本**（agent browser）：开两个标签 → 断言两张卡矩形与 `GAP=12`；拖 seam 40px → 断言比例变化且和为 1；`Esc` 退出最大化；收起整列 → pane `display:none`；卸载特性 → 所有 `float` 被 `dock()` 回。
3. **回归**：底部工作台、左栏、会话、Composer 截图不变（`right-files` 已退场，不再作为回归对象）。
4. **异常路径**：宿主恢复布局时开文件预览不得触发 `has no committed occurrence`（用参考的 `pairPreviewWithTree` 策略）。
5. **a11y**：seam 可 Tab 聚焦、方向键调整、`aria-valuenow` 随拖动更新。

---

## 10. 风险

| 风险 | 说明 | 缓解 |
| --- | --- | --- |
| 宿主内部 hook 漂移 | `._6Qf49G_frame/_sidebarCol/_centerCol/_rightbarCol` 是哈希类名 | 复用 `compat/host-build.ts` 前缀表 + `scripts/host-prefixes.mjs` 重解 |
| `float()` 时序 | 抢在宿主提交前 `openTab` 会让整列失效（参考已记录事故） | 绑定用户动作 + `setTimeout(…,0)` + 重读 `openTabs` |
| 浮窗重复请求 | 每轮 sync 都可能重复 float | `asked` 集合 + 只在缺 `[data-dockkit-float]` 时请求 |
| 与 Better Sidebar 冲突 | 两套 Files UI、两套树拖拽 | 已解决：旧皮肤删除，右栏只保留移植层一套 |
| React 共存 | 不得 reparent 宿主节点 | 只写属性/样式/矩形，保持参考的"no React-owned node is reparented" |
| 性能 | body 级 `characterData` 观察 + 每帧重排 | 区域门控（`recordsTouch`）、`queueMicrotask` 合并、`ResizeObserver` 只在三处 |
| 特性降级 | 旧宿主无 `float` | `typeof sidebar.float !== 'function'` → 保留今天的 CSS-only 面板 |

---

## 11. 决策（已定，2026-11-03）

| # | 决策 | 结论 |
| --- | --- | --- |
| 1 | Files 面板口径 | **宿主原生 Files**，与参考一致；Better Sidebar 皮肤退到只服务底部工作台 |
| 2 | 文档改动 | **授权**：新增 ADR 0006，改写 `requirements.md` §5.4 / FR1 / FR2 与 `ownership-matrix.md` §4 三行，随 P0 一起提交 |
| 3 | 命名前缀 | DOM 属性 `data-dsc-*`；token `--dsc-rp-*`（右栏专属命名空间，避免与主仓 `--dsc-*` 调色板冲突） |
| 4 | 本轮范围 | **只做右栏**；会话头部视图按钮与上下文面板留待后续 |
| 5 | 截图验收 | 暂不做双插件叠图（两插件不能同时启用）；改为「按参考数值逐项核对 + 主仓内 1/2/3 页与最大化截图」，数值表见 §2 |

---

## 12. 实施状态（P0 + 退场收口完成，2026-11-03）

| 项 | 落点 | 状态 |
| --- | --- | --- |
| 端口契约 | `src/client/contracts/right-panel.ts`（`SidebarRightPort`、`SidebarTabRecord`、`supportsPanes`）+ `contracts/host.ts` 的 `rightPanel?` | 完成 |
| 适配器 | `compat/host-services.ts` 的 `createRightPanelPort`（`openTabs` 快照归一化、方法 `.bind`、缺能力返回 `null`） | 完成 |
| 机械移植 | `scripts/port-right-panel.mjs` 生成 11 个文件；`html[data-dsh-ccd-style]`→`body[data-dsh-deepclaude]`、`data-ccd-`→`data-dsc-`、`--ccd-`→`--dsc-rp-` | 完成，`ccd` 残留 0 |
| 宿主选择器 | `compat/host-dom.ts` 手写 14 键，改为 hash-agnostic（`[class*="_sidebarCol"]`、`data-dockkit-*`、`[data-files-root]`） | 完成 |
| 特性挂载 | `features/right-panel/mount.ts`（`id: 'right-panel'`）+ 注册进 `features/index.ts` 的 `VISUAL_FEATURES` | 完成，默认开启 |
| token | `theme/tokens.ts` 内 58 个 `--dsc-rp-*`（浅 46 / 深 26，逐字取自参考，含 8 个图标蒙版） | 完成 |
| 测试 | `tests/right-panel.test.ts` 6 例 + `tests/css-hook.mjs`（Node 下 import `.css`）：样式挂载、无 `float`/`dock` 降级、端口不能 float、Files 过滤、树开关，以及**模拟宿主 float 的窗格引擎用例**（float 收到正矩形、两格在面板内不重叠平铺、seam 带 `role="separator"` 与 `aria-valuenow`、teardown 时 `dock()` 回收） | 完成，`npm run check` 全绿（86 tests，bundle 372,075 B） |
| 文档 | `docs/adr/0006-right-panel-geometry-layer.md`；`requirements.md` §5.4 新增 2 条用户故事 + 4 条验收并改写 FR1/FR2；`ownership-matrix.md` §4 新增 3 行、拆分 float/zoom 行 | 完成 |
| 与旧 CSS 的关系 | `right-sidebar`/`right-files` 两个 CSS-only 特性已整体退场（连同 `compat/file-workbench.ts` 与两个测试文件），右栏只剩 `right-panel` 一套 | **完成**：卡片、标题条、窗格、Files 全部由移植层唯一负责 |
| 保真校验 | `scripts/check-right-panel-port.mjs`（`npm run check:port`，已串进 `check`）：按同一套重命名重写参考源后逐字节比对 | 完成，9/11 逐字节相同，2 个为已记录偏离 |
| 窗格模式可视化 | `.scratch/dsh-deepclaude-v1/right-panel-fixture.html` 用宿主近似 DOM 加载真实 bundle，端口桩把 `float()` 落到 `[data-dockkit-float]`（宿主行为：浮动叶是 viewport 定位窗口），`#debug` 回读几何 | 完成：三标签得到两列布局（Files+Terminal 上下、Browser 整列），tiler 写入的矩形与渲染位置一致，间隙 8px；截图为 `.scratch/shots/pane-mode.png` 与 `card-mode.png` |
| 宿主契约实证（夹具暴露） | ① 浮动叶必须由宿主设为 `position: fixed`（主题写的是 viewport 坐标，写在 `relative` 容器里会二次偏移）；② 宿主结构是 `[data-dockkit-pane]` 包 `[data-dockkit-content]` 两层（`right-panel.css` 的 `[data-dsc-panes] [data-dockkit-pane] > div:nth-child(2)` 依赖它）；③ `[data-dockkit-float-grip]` 在宿主里是 flex 单行（标题弹性、按钮 26px） | 已核对并写回夹具；移植代码不需要改 |
| 真实宿主验证 | 尚未在 DSH Desktop 窗口中打开 | **待做**：窗格标题行的图标/更多/放大/关闭由 `pane-chrome` 依据宿主浮动叶的 header 节点挂载，夹具只能伪造近似 header，只能在真机复验 |
| 文档 Markdown 排版（本仓扩展） | `features/right-panel/document-markdown.css`：把 `conversation.css` 的回复排版（288–632 行）重定作用域到 `[data-document-markdown] [class*="_markdown"]`，由 `features/right-panel/mount.ts` 挂第三张样式表 | 完成，`tests/right-panel.test.ts` 增加 1 例；参考本身不样式化渲染后的正文，这一行是本仓自己的扩写 |

### 卡片降级路径（宿主无 `float`/`dock`）

卡片、32px 标签条、Files body 与过滤框都正常（`.scratch/shots/card-mode.png`）。标签上的图标方块由 `compat/files-pane.ts:359` 的 `adoptTab` 插入：先找 `[data-dockkit-pane], [data-dockkit-float]` 祖先，浮动叶读 `[data-dockkit-float-title]`，停靠叶读 pane 内的 `[data-dockkit-tab][aria-selected="true"]`。停靠时 tab 在标签条里而不在 pane 内，因此取不到——**参考自身的卡片模式同样不插这个 mark**，纯文本标签是参考行为，不是移植差异；真机总是浮动，这条分支只在宿主缺能力时出现。


