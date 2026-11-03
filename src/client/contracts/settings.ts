import type { ReactElement } from 'react'
import type { Disposer } from '../core/cleanup.ts'
import { DEFAULT_ACCENT, DEFAULT_RADIUS } from '../theme/tokens.ts'

export type ThemeDensity = 'comfortable' | 'compact'

export const FEATURE_TOGGLES = [
  { id: 'sidebar-search', label: 'Search', labelZh: '搜索' },
  { id: 'sidebar-groups', label: 'Status groups', labelZh: '状态分组' },
  { id: 'sidebar-editor', label: 'Edit sidebar', labelZh: '编辑侧栏' },
  { id: 'conversation-header', label: 'Header utility', labelZh: '顶栏工具' },
  { id: 'conversation-body', label: 'Reply typography', labelZh: '回复正文' },
  { id: 'conversation-process', label: 'Process summary', labelZh: '过程摘要' },
  { id: 'conversation-notices', label: 'Tool / notices', labelZh: '工具/提示' },
  { id: 'conversation-scroll', label: 'Scroll pill', labelZh: '滚动胶囊' },
  { id: 'composer-model', label: 'Model picker', labelZh: '模型选择器' },
  { id: 'composer-effort', label: 'Effort slider', labelZh: 'Effort 滑块' },
  { id: 'composer-permission', label: 'Permission card', labelZh: '权限卡' },
  { id: 'composer-context', label: 'Context ring', labelZh: '上下文环' },
  { id: 'composer-host-surfaces', label: 'Attachments / question card', labelZh: '附件/问题卡' },
  { id: 'right-sidebar-theme', label: 'Right sidebar theme', labelZh: '右侧栏主题' },
  { id: 'right-sidebar-status', label: 'Right sidebar guard', labelZh: '右侧栏守卫' },
  { id: 'right-files', label: 'File workbench', labelZh: '文件工作台' },
  { id: 'bottom-workbench', label: 'Bottom workbench', labelZh: '底部工作台' },
  { id: 'browser-entry', label: 'Browser entry', labelZh: '浏览器入口' },
] as const

export type FeatureToggleId = typeof FEATURE_TOGGLES[number]['id']
export type FeatureToggleLabel = { readonly label: string; readonly labelZh: string }

const DEFAULT_OFF = new Set<FeatureToggleId>(['sidebar-groups'])

export const DEFAULT_FEATURE_FLAGS: Readonly<Record<FeatureToggleId, boolean>> = Object.freeze(
  Object.fromEntries(FEATURE_TOGGLES.map(toggle => [toggle.id, !DEFAULT_OFF.has(toggle.id)])) as Record<FeatureToggleId, boolean>,
)

export const DEFAULT_APPEARANCE = Object.freeze({
  accent: DEFAULT_ACCENT,
  radius: DEFAULT_RADIUS,
  font: '',
})

export interface SettingsSnapshot {
  readonly enabled: boolean
  readonly density: ThemeDensity
  readonly features: Readonly<Record<string, boolean>>
  readonly accent: string
  readonly radius: number
  /** Empty means the token stack's built-in UI font. */
  readonly font: string
}

/** The host config-form face the compact settings section reads and writes. */
export interface SettingsPort {
  getSnapshot(): SettingsSnapshot
  subscribe(listener: () => void): Disposer
  write(patch: Partial<SettingsSnapshot>): void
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
