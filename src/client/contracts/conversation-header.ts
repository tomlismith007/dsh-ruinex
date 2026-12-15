import type { Disposer } from '../core/cleanup.ts'

/** The host header utilities seat; the native title and actions stay outside it. */
export interface ConversationHeaderSurfacePort {
  mount(element: HTMLElement): Disposer
}
