import type { Disposer } from '../core/cleanup.ts'

export interface EffortOption {
  readonly id: string | undefined
  readonly name: string
}

export interface EffortSnapshot {
  readonly options: readonly EffortOption[]
  readonly selected: string | undefined
}

/** Host reasoning-effort face for the selected model. */
export interface ComposerEffortPort {
  getSnapshot(): EffortSnapshot
  subscribe(listener: () => void): Disposer
  select(effort: string | undefined): void
  load?(): void
}

/** The host effort seat the theme replaces while the slider is mounted. */
export interface ComposerEffortSurfacePort {
  mount(element: HTMLElement): Disposer
}
