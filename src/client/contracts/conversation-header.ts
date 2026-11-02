import type { Disposer } from '../core/cleanup.ts'

export interface HeaderSnapshot {
  readonly build: string
  readonly support: string
  readonly platform: string
}

/** Read-only build/support status for the header utility. */
export interface ConversationHeaderPort {
  getSnapshot(): HeaderSnapshot
  subscribe(listener: () => void): Disposer
}

/** The host header utilities seat; the native title and actions stay outside it. */
export interface ConversationHeaderSurfacePort {
  mount(element: HTMLElement): Disposer
}
