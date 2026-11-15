import type { ReactElement } from 'react'
import type { Disposer } from '../core/cleanup.ts'
import { DEFAULT_ACCENT, DEFAULT_RADIUS } from '../theme/tokens.ts'

export const MODEL_ORDER_ID = 'id'
export const MODEL_ORDER_BRAND = 'brand'
export const MODEL_ORDER_CATALOG = 'catalog'
export const MODEL_ORDER_CUSTOM = 'custom'
export const MODEL_ORDERS = [
  MODEL_ORDER_ID,
  MODEL_ORDER_BRAND,
  MODEL_ORDER_CATALOG,
  MODEL_ORDER_CUSTOM,
] as const
export type ModelOrder = typeof MODEL_ORDERS[number]

export const QUICK_PROVIDERS_MAX = 64
export const MODEL_ORDER_ROWS_MAX = 200
export const MODEL_ORDER_ROW_MAX = 160

export const DEFAULT_MODEL_SETTINGS = Object.freeze({
  modelHoverOpen: true,
  quickProviders: [] as readonly string[],
  modelOrder: MODEL_ORDER_ID as ModelOrder,
  modelOrderRows: [] as readonly string[],
  modelDescriptions: true,
  modelRateBadges: true,
})

export const FEATURE_GROUPS = [
  {
    id: 'sidebar',
    index: '02',
    icon: 'sidebar',
    label: 'Sidebar',
    labelZh: '左侧栏',
    description: 'Search, session organization, and the entries around the sidebar.',
    descriptionZh: '搜索、会话组织，以及侧栏周边的快捷入口。',
    subgroups: [
      { id: 'navigation', label: 'Navigation', labelZh: '导航' },
      { id: 'organization', label: 'Session organization', labelZh: '会话组织' },
      { id: 'shortcuts', label: 'Shortcuts', labelZh: '快捷入口' },
    ],
  },
  {
    id: 'conversation',
    index: '03',
    icon: 'conversation',
    label: 'Conversation',
    labelZh: '对话区',
    description: 'Header chrome, reply reading, work steps, and scroll feedback.',
    descriptionZh: '页头与窗口、回复阅读、工作步骤，以及滚动反馈。',
    subgroups: [
      { id: 'chrome', label: 'Header & chrome', labelZh: '页头与窗口' },
      { id: 'reading', label: 'Reading surface', labelZh: '阅读界面' },
      { id: 'process', label: 'Work process', labelZh: '工作过程' },
    ],
  },
  {
    id: 'composer',
    index: '04',
    icon: 'composer',
    label: 'Composer',
    labelZh: '输入区',
    description: 'Model execution, input controls, and remembered drafts.',
    descriptionZh: '模型与执行、输入控制，以及本机草稿。',
    subgroups: [
      { id: 'controls', label: 'Model & execution', labelZh: '模型与执行' },
      { id: 'memory', label: 'Drafts & memory', labelZh: '草稿与记忆' },
    ],
  },
  {
    id: 'panels',
    index: '05',
    icon: 'workbench',
    label: 'Workbench',
    labelZh: '工作台',
    description: 'The right-side card workbench and the optional browser surface.',
    descriptionZh: '右侧卡片工作台，以及可选的浏览器入口。',
    subgroups: [
      { id: 'right-panel', label: 'Right sidebar', labelZh: '右侧栏' },
      { id: 'optional', label: 'Optional surfaces', labelZh: '可选面板' },
    ],
  },
  {
    id: 'data',
    index: '06',
    icon: 'data',
    label: 'Data & privacy',
    labelZh: '数据与隐私',
    description: 'Local usage analytics and the snapshots stored on this device.',
    descriptionZh: '本机用量分析，以及保存在这台设备上的草稿快照。',
    subgroups: [
      { id: 'analytics', label: 'Usage', labelZh: '用量' },
      { id: 'local', label: 'On this device', labelZh: '本机数据' },
    ],
  },
] as const

export const FEATURE_TOGGLES = [
  {
    id: 'sidebar-search',
    label: 'Sidebar search',
    labelZh: '侧栏搜索',
    group: 'sidebar',
    subgroup: 'navigation',
    description: 'Open a title palette for sessions and projects with Ctrl/Cmd+K.',
    descriptionZh: '用 Ctrl/Cmd+K 打开会话与项目标题的快捷面板。',
  },
  {
    id: 'sidebar-editor',
    label: 'Sidebar edit entry',
    labelZh: '侧栏编辑入口',
    group: 'sidebar',
    subgroup: 'organization',
    description: 'Choose which host panel entries appear in the sidebar; the preference stays local.',
    descriptionZh: '选择侧栏显示哪些宿主面板入口；偏好只保存在本机。',
  },
  {
    id: 'sidebar-settings-gear',
    label: 'Sidebar account card',
    labelZh: '侧栏账户卡片',
    group: 'sidebar',
    subgroup: 'shortcuts',
    description: 'Turn the account row into a light glass card with settings, feedback, and sign-in actions.',
    descriptionZh: '把账户行变成浅色玻璃卡片，并提供设置、反馈和登录/退出入口。',
  },
  {
    id: 'conversation-header',
    label: 'Whale status tool',
    labelZh: '蓝鲸状态工具',
    group: 'conversation',
    subgroup: 'chrome',
    description: 'Show a whale status button with build, support level, and platform.',
    descriptionZh: '显示蓝鲸状态按钮，查看构建、支持级别和平台。',
  },
  {
    id: 'header-band',
    label: 'Merge header into title bar',
    labelZh: '标题栏合并',
    group: 'conversation',
    subgroup: 'chrome',
    description: 'On Windows, lift the existing title, actions, utilities, and view tabs into the native caption row.',
    descriptionZh: 'Windows 下把现有标题、操作、工具和视图标签抬进原生标题栏。',
  },
  {
    id: 'conversation',
    label: 'Conversation styling',
    labelZh: '对话区样式',
    group: 'conversation',
    subgroup: 'reading',
    description: 'Reply typography, code and table cards, user bubbles, turn actions, and panel reading surfaces.',
    descriptionZh: '回复排版、代码与表格卡片、用户气泡、回合操作条，以及面板阅读表面。',
  },
  {
    id: 'conversation-process',
    label: 'Fold work steps automatically',
    labelZh: '自动折叠工作步骤',
    group: 'conversation',
    subgroup: 'process',
    description: 'Fold a settled turn into one counted line for thoughts, output, tools, and records.',
    descriptionZh: '回合结束后把思考、输出、工具和记录收成一行，并显示计数。',
  },
  {
    id: 'tool-calls',
    label: 'Running status line',
    labelZh: '生成中提示',
    group: 'conversation',
    subgroup: 'process',
    description: 'Write the whale guidance phrase and host duration onto the host running row; tool rows stay host-owned.',
    descriptionZh: '在宿主运行行上写大肥鱼引导语和宿主用时；工具行本身仍归宿主。',
  },
  {
    id: 'composer-model',
    label: 'Custom model picker',
    labelZh: '自定义模型选择器',
    group: 'composer',
    subgroup: 'controls',
    description: 'A model menu with search, provider groups, and an icon fallback.',
    descriptionZh: '带搜索、供应商分组和图标回退的模型菜单。',
  },
  {
    id: 'composer-effort',
    label: 'Reasoning effort slider',
    labelZh: '推理强度滑杆',
    group: 'composer',
    subgroup: 'controls',
    description: 'Choose reasoning effort with a slider whose colour follows the selected tier.',
    descriptionZh: '用滑杆选择推理强度，读数颜色跟随当前档位。',
  },
  {
    id: 'composer-permission',
    label: 'Permission picker card',
    labelZh: '权限选择卡',
    group: 'composer',
    subgroup: 'controls',
    description: 'Arrange host permission presets into a card with risk labels and descriptions.',
    descriptionZh: '把宿主权限预设整理成带风险标签和说明的卡片。',
  },
  {
    id: 'composer-context',
    label: 'Context usage ring',
    labelZh: '上下文用量环',
    group: 'composer',
    subgroup: 'controls',
    description: 'Read the host context projection and tone both rings as the window fills.',
    descriptionZh: '读取宿主上下文投影，并让两个环形读数随占用升高变色。',
  },
  {
    id: 'composer-memory',
    label: 'Remember unsent drafts',
    labelZh: '记住未发送草稿',
    group: 'composer',
    subgroup: 'memory',
    description: 'Keep the New Session text and attachments locally, then offer them back through one chip.',
    descriptionZh: '把新会话的文字和附件保存在本机，再用一个胶囊提供恢复。',
  },
  {
    id: 'right-panel',
    label: 'Right sidebar appearance',
    labelZh: '右侧栏外观',
    group: 'panels',
    subgroup: 'right-panel',
    description: 'Card frame, tiled panes, seams, focus mode, Files enhancements, and document reading.',
    descriptionZh: '卡片外框、分栏、拖动缝隙、聚焦模式、文件增强和文档阅读。',
  },
  {
    id: 'browser-entry',
    label: 'Browser shortcut',
    labelZh: '浏览器快捷入口',
    group: 'panels',
    subgroup: 'optional',
    description: 'Add a header entry only when the host publishes a browser surface.',
    descriptionZh: '只有宿主提供浏览器表面时，才在顶栏添加入口。',
  },
  {
    id: 'usage-heatmap',
    label: 'Blank-session usage card',
    labelZh: '空白页用量卡片',
    group: 'data',
    subgroup: 'analytics',
    description: 'Show workspace and input/output rings, a 26-week heatmap, and seven-day bars on a blank session.',
    descriptionZh: '在空白会话显示工作区与输入/输出环图、26 周热力图和近 7 天柱图。',
  },
] as const

export type FeatureToggleId = typeof FEATURE_TOGGLES[number]['id']

export const DEFAULT_FEATURE_FLAGS: Readonly<Record<FeatureToggleId, boolean>> = Object.freeze(
  Object.fromEntries(FEATURE_TOGGLES.map(toggle => [toggle.id, true])) as Record<FeatureToggleId, boolean>,
)

/** @deprecated Kept for persisted host config compatibility; the settings page no longer exposes or applies these. */
export const DEFAULT_APPEARANCE = Object.freeze({
  accent: DEFAULT_ACCENT,
  radius: DEFAULT_RADIUS,
  font: '',
})

export interface SettingsSnapshot {
  readonly enabled: boolean
  readonly features: Readonly<Record<string, boolean>>
  readonly modelHoverOpen: boolean
  readonly quickProviders: readonly string[]
  readonly modelOrder: ModelOrder
  readonly modelOrderRows: readonly string[]
  readonly modelDescriptions: boolean
  readonly modelRateBadges: boolean
  /** @deprecated Kept for persisted host config compatibility; no longer applied by the settings page. */
  readonly accent: string
  /** @deprecated Kept for persisted host config compatibility; no longer applied by the settings page. */
  readonly radius: number
  /** @deprecated Kept for persisted host config compatibility; empty means the token stack's built-in UI font. */
  readonly font: string
}

export type SettingsWriteResult =
  | { readonly status: 'applied' }
  | { readonly status: 'rolledBack'; readonly field: string }
  | {
    readonly status: 'diverged'
    readonly field: string
    readonly host: SettingsSnapshot
    readonly port: SettingsSnapshot
    readonly failure: unknown
  }

export type SettingsTransaction =
  | { readonly status: 'clean' }
  | {
    readonly status: 'applying'
    readonly revision: number
    readonly field: string
    readonly before: SettingsSnapshot
    readonly after: SettingsSnapshot
    readonly written: readonly string[]
  }
  | { readonly status: 'applied'; readonly revision: number }
  | { readonly status: 'rolledBack'; readonly revision: number; readonly field: string }
  | {
    readonly status: 'diverged'
    readonly revision: number
    readonly field: string
    readonly host: SettingsSnapshot
    readonly port: SettingsSnapshot
  }

export type SettingsTransactionEvent =
  | {
    readonly type: 'begin'
    readonly revision: number
    readonly field: string
    readonly before: SettingsSnapshot
    readonly after: SettingsSnapshot
  }
  | { readonly type: 'fieldWritten'; readonly field: string }
  | { readonly type: 'applied'; readonly revision: number }
  | { readonly type: 'rolledBack'; readonly revision: number; readonly field: string }
  | {
    readonly type: 'diverged'
    readonly revision: number
    readonly field: string
    readonly host: SettingsSnapshot
    readonly port: SettingsSnapshot
  }

/** The host config-form face the compact settings section reads and writes. */
export interface SettingsPort {
  getSnapshot(): SettingsSnapshot
  getTransaction(): SettingsTransaction
  subscribe(listener: () => void): Disposer
  /** Reports whether the host applied the write, restored it, or diverged from the port. */
  write(patch: Partial<SettingsSnapshot>): Promise<SettingsWriteResult>
}

/**
 * The host settings dialog, opened from outside the settings tree (the sidebar
 * gear). `open()` reports false when the host exposes no settings shell.
 */
export interface SettingsLauncherPort {
  open(): boolean
}

/** Where the host settings page accepts a theme section. */
export interface SettingsSurfacePort {
  mount(element: HTMLElement): Disposer
}

export interface SettingsSectionProps {
  readonly close?: () => void
  readonly t?: (key: string, params?: Record<string, unknown>) => string
}

export interface SettingsSectionOptions {
  readonly id: string
  readonly order?: number
  readonly label: () => string
  readonly locale?: string
  readonly component: (props: SettingsSectionProps) => ReactElement | null
}

/** Register a theme-owned, independently navigable host settings section. */
export interface SettingsSectionPort {
  register(options: SettingsSectionOptions): Disposer
}
