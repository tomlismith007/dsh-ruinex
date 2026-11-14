import type { Disposer } from '../core/cleanup.ts'

/** Session-owned Agent Teams state surfaced inside the Composer model menu. */
export interface AgentTeamSnapshot {
  readonly available: boolean
  readonly enabled: boolean
  readonly disabled: boolean
  /** Disabling after a model has run asks before stopping shared task tools. */
  readonly requiresConfirmation: boolean
}

export type AgentTeamWriteResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string }

/** Host projection and write face for the model menu's Team switch. */
export interface ComposerAgentTeamPort {
  getSnapshot(): AgentTeamSnapshot
  subscribe(listener: () => void): Disposer
  setEnabled(enabled: boolean): Promise<AgentTeamWriteResult>
}
