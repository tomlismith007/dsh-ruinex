import type { Disposer } from '../core/cleanup.ts'

export interface ContextRingSnapshot {
  readonly used: number
  readonly window: number
}

/** Read-only host context-pressure projection. */
export interface ComposerContextPort {
  getSnapshot(): ContextRingSnapshot | null
  subscribe(listener: () => void): Disposer
}

/** The host context-ring seat the theme replaces while mounted. */
export interface ComposerContextSurfacePort {
  mount(element: HTMLElement): Disposer
}
