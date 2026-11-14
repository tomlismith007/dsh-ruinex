export type ConversationPhase = 'running' | 'settled' | 'unknown'

export const THINK_STATE_ATTRIBUTE = 'data-state'

/** The process header's shimmer is the host's running marker. */
export function processPhase(shimmer: boolean): ConversationPhase {
  return shimmer ? 'running' : 'settled'
}

/** The host's known thought states, collapsed to the same vocabulary. */
export function thoughtPhase(state: string | null): ConversationPhase {
  if (state === 'running') return 'running'
  if (state === 'ok' || state === 'error') return 'settled'
  return 'unknown'
}

export function phaseWantsOpen(phase: ConversationPhase): boolean {
  return phase === 'running'
}
