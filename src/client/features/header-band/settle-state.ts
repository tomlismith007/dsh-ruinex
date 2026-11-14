export const CAPTION_SETTLE_LIMIT = 3

export type CaptionSettleState =
  | { readonly status: 'idle' }
  | { readonly status: 'placing'; readonly passes: number; readonly signature: string }
  | { readonly status: 'settled'; readonly signature: string }
  | { readonly status: 'capped'; readonly signature: string }
  | { readonly status: 'fallback' }

export type CaptionSettleEvent =
  | { readonly type: 'inputsChanged'; readonly signature: string }
  | { readonly type: 'placed'; readonly changed: boolean; readonly signature: string }
  | { readonly type: 'fallback'; readonly signature: string }

export const INITIAL_CAPTION_SETTLE_STATE: CaptionSettleState = { status: 'idle' }

export function reduceCaptionSettleState(
  state: CaptionSettleState,
  event: CaptionSettleEvent,
): CaptionSettleState {
  if (event.type === 'inputsChanged') {
    return { status: 'placing', passes: 0, signature: event.signature }
  }
  if (event.type === 'fallback') {
    return state.status === 'placing' && state.signature !== event.signature
      ? state
      : { status: 'fallback' }
  }
  if (state.status !== 'placing') return state
  if (event.signature !== state.signature) return state
  if (!event.changed) return { status: 'settled', signature: event.signature }
  const passes = state.passes + 1
  if (passes >= CAPTION_SETTLE_LIMIT) {
    return { status: 'capped', signature: event.signature }
  }
  return { status: 'placing', passes, signature: event.signature }
}
