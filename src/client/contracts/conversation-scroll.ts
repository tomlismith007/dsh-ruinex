import type { Disposer } from '../core/cleanup.ts'

/** Conversation scroll surfaces; the host remains the scroll owner. */
export interface ConversationScrollSurfacePort {
  scrollers(): readonly HTMLElement[]
  subscribe(listener: () => void): Disposer
}
