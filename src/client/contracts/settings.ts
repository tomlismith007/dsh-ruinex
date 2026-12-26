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
  /** @deprecated Kept for persisted host config compatibility; all providers now render in one level. */
  quickProviders: [] as readonly string[],
  modelOrder: MODEL_ORDER_ID as ModelOrder,
  modelOrderRows: [] as readonly string[],
  /** @deprecated Kept for persisted host config compatibility; model row descriptions were removed. */
  modelDescriptions: false,
  modelRateBadges: true,
})

export const FEATURE_GROUPS = [
  {
    id: 'sidebar',
    index: '02',
    icon: 'sidebar',
    label: 'Sidebar',
    labelZh: '左侧栏',
    description: 'Anchored Dock sidebar styling and single-row footer account card.',
    descriptionZh: '左侧栏视觉节奏整理与底部单行账户卡片。',
    subgroups: [
      { id: 'appearance', label: 'Appearance', labelZh: '外观' },
      { id: 'shortcuts', label: 'Shortcuts', labelZh: '快捷入口' },
    ],
  },
  {
    id: 'conversation',
    index: '03',
    icon: 'conversation',
    label: 'Conversation',
    labelZh: '对话区',
    description: 'Header chrome and running status feedback while keeping native messages.',
    descriptionZh: '页头与标题栏合并，以及生成中状态提示；消息排版保持原生。',
    subgroups: [
      { id: 'chrome', label: 'Header & chrome', labelZh: '页头与窗口' },
      { id: 'process', label: 'Work process', labelZh: '工作过程' },
    ],
  },
  {
    id: 'composer',
    index: '04',
    icon: 'composer',
    label: 'Composer',
    labelZh: '输入区',
    description: 'Composer styling, model picker, execution controls, and remembered drafts.',
    descriptionZh: '输入区样式、模型选择器、执行控制，以及本机草稿。',
    subgroups: [
      { id: 'appearance', label: 'Appearance', labelZh: '外观' },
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
    description: 'The top-wrapped right sidebar card frame.',
    descriptionZh: '右侧栏顶部卡片外框。',
    subgroups: [
      { id: 'right-panel', label: 'Right sidebar', labelZh: '右侧栏' },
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
    id: 'sidebar-style',
    label: 'Sidebar styling',
    labelZh: '侧栏样式',
    group: 'sidebar',
    subgroup: 'appearance',
    description: 'Apply the Anchored Dock 4px rhythm, 48px collapsed icon rail, quiet navigation icons, tree hierarchy guides, and active accent bar.',
    descriptionZh: '统一侧栏行高与图标对齐轴、折叠时保留 48px 图标柱、工作区层级引导线，以及选中项的左侧品牌蓝竖标。',
  },
  {
    id: 'sidebar-settings-gear',
    label: 'Sidebar account card',
    labelZh: '侧栏账户卡片',
    group: 'sidebar',
    subgroup: 'shortcuts',
    description: 'Style the sidebar footer as a compact single-row rounded card with Remote, theme toggle and settings shortcuts.',
    descriptionZh: '把侧栏底部账户区整理为单行圆角卡片，横向排布远程、主题切换与设置快捷按钮。',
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
    id: 'conversation-header',
    label: 'DeepSeek plugin toggle',
    labelZh: 'DeepSeek 插件开关',
    group: 'conversation',
    subgroup: 'chrome',
    description: 'Show the official DeepSeek whale icon (blue when enabled) to toggle the plugin and open settings.',
    descriptionZh: '显示官方 DeepSeek 蓝鲸图标（启用时为品牌蓝），点击可切换插件启用状态并打开设置。',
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
    id: 'composer',
    label: 'Composer styling',
    labelZh: '输入区样式',
    group: 'composer',
    subgroup: 'appearance',
    description: 'Card surface, attachment rail seam, control bar rhythm, and blank-session composer positioning.',
    descriptionZh: '输入框卡片表面、附件栏衔接、底部控制栏排布，以及空白页输入区定位。',
  },
  {
    id: 'composer-model',
    label: 'Custom model picker',
    labelZh: '自定义模型选择器',
    group: 'composer',
    subgroup: 'controls',
    description: 'A compact single-level model menu with provider groups, brand marks, and rate readouts.',
    descriptionZh: '带供应商分组、品牌标识与费率读数的紧凑单层模型菜单。',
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
    label: 'Right sidebar top card',
    labelZh: '右侧栏顶部卡片',
    group: 'panels',
    subgroup: 'right-panel',
    description: 'Extend the native right sidebar card to the top edge and align its tab strip with the Windows title bar.',
    descriptionZh: '让原生右侧栏作为圆角卡片延伸至窗口顶部，并与 Windows 标题栏控制按钮对齐。',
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
  /** @deprecated Kept for persisted host config compatibility; all providers now render in one level. */
  readonly quickProviders: readonly string[]
  readonly modelOrder: ModelOrder
  readonly modelOrderRows: readonly string[]
  /** @deprecated Kept for persisted host config compatibility; model row descriptions were removed. */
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
