import type { ReactElement } from 'react'
import type { Disposer } from '../core/cleanup.ts'
import { DEFAULT_ACCENT, DEFAULT_RADIUS } from '../theme/tokens.ts'

export type ThemeDensity = 'comfortable' | 'compact'

export const FEATURE_GROUPS = [
  { id: 'sidebar', label: 'Sidebar', labelZh: '侧边栏' },
  { id: 'conversation', label: 'Conversation', labelZh: '对话区' },
  { id: 'composer', label: 'Composer', labelZh: '输入区' },
  { id: 'panels', label: 'Panels & workbench', labelZh: '面板与工作台' },
  { id: 'data', label: 'Data', labelZh: '数据' },
] as const

export type FeatureGroupId = typeof FEATURE_GROUPS[number]['id']

export const FEATURE_TOGGLES = [
  { id: 'sidebar-search', label: 'Search', labelZh: '搜索', group: 'sidebar' },
  { id: 'sidebar-groups', label: 'Status groups', labelZh: '状态分组', group: 'sidebar' },
  { id: 'sidebar-editor', label: 'Edit sidebar', labelZh: '编辑侧栏', group: 'sidebar' },
  { id: 'sidebar-settings-gear', label: 'Settings gear', labelZh: '设置齿轮', group: 'sidebar' },
  { id: 'conversation-header', label: 'Header utility', labelZh: '顶栏工具', group: 'conversation' },
  { id: 'conversation', label: 'Conversation', labelZh: '对话区', group: 'conversation' },
  { id: 'conversation-process', label: 'Folded work steps', labelZh: '折叠工作步骤', group: 'conversation' },
  { id: 'tool-calls', label: 'Group tool calls', labelZh: '工具调用分组', group: 'conversation' },
  { id: 'conversation-notices', label: 'Tools & notices', labelZh: '工具与提示', group: 'conversation' },
  { id: 'conversation-scroll', label: 'Scroll pill', labelZh: '滚动胶囊', group: 'conversation' },
  { id: 'composer-model', label: 'Model picker', labelZh: '模型选择器', group: 'composer' },
  { id: 'composer-effort', label: 'Effort', labelZh: '推理强度', group: 'composer' },
  { id: 'composer-permission', label: 'Permission card', labelZh: '权限卡', group: 'composer' },
  { id: 'composer-context', label: 'Context ring', labelZh: '上下文环', group: 'composer' },
  { id: 'composer-host-surfaces', label: 'Attachments & questions', labelZh: '附件与问题卡', group: 'composer' },
  { id: 'composer-memory', label: 'Draft memory', labelZh: '草稿记忆', group: 'composer' },
  { id: 'mascot', label: 'Composer mascot', labelZh: '输入框蓝鲸', group: 'composer' },
  { id: 'right-panel', label: 'Right sidebar', labelZh: '右侧栏', group: 'panels' },
  { id: 'bottom-workbench', label: 'Bottom workbench', labelZh: '底部工作台', group: 'panels' },
  { id: 'browser-entry', label: 'Browser entry', labelZh: '浏览器入口', group: 'panels' },
  { id: 'usage-heatmap', label: 'Usage card', labelZh: '用量卡片', group: 'data' },
] as const

export type FeatureToggleId = typeof FEATURE_TOGGLES[number]['id']
export type FeatureToggleLabel = { readonly label: string; readonly labelZh: string }

const DEFAULT_OFF = new Set<FeatureToggleId>(['sidebar-groups'])

export const DEFAULT_FEATURE_FLAGS: Readonly<Record<FeatureToggleId, boolean>> = Object.freeze(
  Object.fromEntries(FEATURE_TOGGLES.map(toggle => [toggle.id, !DEFAULT_OFF.has(toggle.id)])) as Record<FeatureToggleId, boolean>,
)

/** @deprecated Kept for persisted host config compatibility; the settings page no longer exposes or applies these. */
export const DEFAULT_APPEARANCE = Object.freeze({
  accent: DEFAULT_ACCENT,
  radius: DEFAULT_RADIUS,
  font: '',
})

export interface SettingsSnapshot {
  readonly enabled: boolean
  readonly density: ThemeDensity
  readonly features: Readonly<Record<string, boolean>>
  /** @deprecated Kept for persisted host config compatibility; no longer applied by the settings page. */
  readonly accent: string
  /** @deprecated Kept for persisted host config compatibility; no longer applied by the settings page. */
  readonly radius: number
  /** @deprecated Kept for persisted host config compatibility; empty means the token stack's built-in UI font. */
  readonly font: string
}

/** The host config-form face the compact settings section reads and writes. */
export interface SettingsPort {
  getSnapshot(): SettingsSnapshot
  subscribe(listener: () => void): Disposer
  /** Resolves false when the host rejected a field; nothing is committed then. */
  write(patch: Partial<SettingsSnapshot>): Promise<boolean>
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
