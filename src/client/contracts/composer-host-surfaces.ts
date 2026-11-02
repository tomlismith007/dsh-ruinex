import type { Disposer } from '../core/cleanup.ts'

/** Host-owned composer surfaces the theme only marks/stylizes. */
export interface ComposerHostSurfacesPort {
  attachments(): readonly HTMLElement[]
  questionCards(): readonly HTMLElement[]
  subscribe(listener: () => void): Disposer
}
