import type { Disposer } from '../core/cleanup.ts'
import { DEFAULT_ACCENT, DEFAULT_RADIUS } from '../theme/tokens.ts'

export type ThemeDensity = 'comfortable' | 'compact'

export const FEATURE_TOGGLES = [
  { id: 'sidebar-search', label: 'Search' },
  { id: 'sidebar-groups', label: 'Status groups' },
  { id: 'sidebar-editor', label: 'Edit sidebar' },
  { id: 'conversation-header', label: 'Header utility' },
  { id: 'conversation-process', label: 'Process summary' },
  { id: 'conversation-notices', label: 'Tool / notices' },
  { id: 'conversation-scroll', label: 'Scroll pill' },
  { id: 'composer-model', label: 'Model picker' },
  { id: 'composer-effort', label: 'Effort slider' },
  { id: 'composer-permission', label: 'Permission card' },
  { id: 'composer-context', label: 'Context ring' },
  { id: 'composer-host-surfaces', label: 'Attachments / question card' },
  { id: 'right-sidebar-theme', label: 'Right sidebar theme' },
  { id: 'right-sidebar-status', label: 'Right sidebar guard' },
  { id: 'bottom-workbench', label: 'Bottom workbench' },
  { id: 'browser-entry', label: 'Browser entry' },
] as const

export type FeatureToggleId = typeof FEATURE_TOGGLES[number]['id']

export const DEFAULT_FEATURE_FLAGS: Readonly<Record<FeatureToggleId, boolean>> = Object.freeze(
  Object.fromEntries(FEATURE_TOGGLES.map(toggle => [toggle.id, true])) as Record<FeatureToggleId, boolean>,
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
