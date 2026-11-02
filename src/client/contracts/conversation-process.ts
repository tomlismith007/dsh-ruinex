import type { Disposer } from '../core/cleanup.ts'

/** Host process containers; the theme only annotates them. */
export interface ConversationProcessSurfacePort {
  groups(): readonly HTMLElement[]
  subscribe(listener: () => void): Disposer
}
