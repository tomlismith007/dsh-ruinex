import type { Disposer } from '../core/cleanup.ts'

export type PermissionRisk = 'low' | 'medium' | 'high'

export interface PermissionOption {
  readonly id: string
  readonly label: string
  readonly description?: string
  readonly risk: PermissionRisk
}

export interface PermissionSnapshot {
  readonly options: readonly PermissionOption[]
  readonly selected: PermissionOption | null
}

/** Host permission presets; the host keeps the confirmation dialog. */
export interface ComposerPermissionPort {
  getSnapshot(): PermissionSnapshot
  subscribe(listener: () => void): Disposer
  select(option: PermissionOption): void
}

/** The host permission seat the theme replaces while mounted. */
export interface ComposerPermissionSurfacePort {
  mount(element: HTMLElement): Disposer
}
