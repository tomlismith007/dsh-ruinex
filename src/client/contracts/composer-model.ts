import type { Disposer } from '../core/cleanup.ts'

export interface ModelEntry {
  readonly id: string
  readonly provider: string
  readonly name: string
  /** A short glyph/letter; the picker falls back to the name initial. */
  readonly icon?: string
}

export interface ModelProvider {
  readonly id: string
  readonly name: string
  readonly models: readonly ModelEntry[]
}

export interface ModelSnapshot {
  readonly providers: readonly ModelProvider[]
  readonly selected: ModelEntry | null
}

/** Host model directory face; selection is written through the host service. */
export interface ComposerModelPort {
  getSnapshot(): ModelSnapshot
  subscribe(listener: () => void): Disposer
  select(model: ModelEntry): void
  load?(): void
}

/** The host model seat the theme replaces while its picker is mounted. */
export interface ComposerModelSurfacePort {
  mount(element: HTMLElement): Disposer
}
