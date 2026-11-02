import type { Disposer } from '../core/cleanup.ts'

export type ThemeDensity = 'comfortable' | 'compact'

export interface SettingsSnapshot {
  readonly enabled: boolean
  readonly density: ThemeDensity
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

export interface HostServices {
  readonly settings?: SettingsPort
  readonly settingsSurface?: SettingsSurfacePort
}
