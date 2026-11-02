import type { Disposer } from '../core/cleanup.ts'

/** Host tool-call and plan/task notice surfaces; the theme only annotates them. */
export interface ConversationNoticesSurfacePort {
  toolCalls(): readonly HTMLElement[]
  notices(): readonly HTMLElement[]
  subscribe(listener: () => void): Disposer
}
