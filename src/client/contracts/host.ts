import type { SearchPort, SearchSurfacePort } from './search.ts'
import type { SettingsPort, SettingsSurfacePort } from './settings.ts'

/** Ports the theme may receive from the host; every member is optional. */
export interface HostServices {
  readonly search?: SearchPort
  readonly searchSurface?: SearchSurfacePort
  readonly settings?: SettingsPort
  readonly settingsSurface?: SettingsSurfacePort
}
