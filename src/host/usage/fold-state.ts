/**
 * The state of one session's fold. An offset is stored with the key it was cut
 * from, so a revision change cannot leave a usable number behind.
 */
import type { UsageRecoveryReason } from '../../shared/usage.ts'

/** Identity of one stored log version. A missing size remains representable. */
export interface FoldKey {
  readonly sessionId: string
  readonly revision: string
  readonly size: number | null
}

/** A consumed event offset and the log key it belongs to. */
export interface FoldOffset {
  readonly key: FoldKey
  readonly consumed: number
}

export type FoldInvalidReason = UsageRecoveryReason

export type FoldState =
  | { readonly status: 'cold' }
  | { readonly status: 'warm'; readonly offset: FoldOffset }
  | { readonly status: 'refolding'; readonly key: FoldKey; readonly requestId: number }
  | { readonly status: 'settled'; readonly offset: FoldOffset }
  | {
    readonly status: 'invalid'
    readonly key: FoldKey
    readonly reason: FoldInvalidReason
  }

export type FoldEvent =
  | { readonly type: 'hydrate'; readonly offset: FoldOffset }
  | { readonly type: 'inspect'; readonly key: FoldKey }
  | { readonly type: 'invalidate'; readonly key: FoldKey; readonly reason: FoldInvalidReason }
  | { readonly type: 'refold'; readonly key: FoldKey; readonly requestId: number }
  | { readonly type: 'settle'; readonly requestId: number; readonly offset: FoldOffset }
  | { readonly type: 'abandon'; readonly requestId: number }

export const COLD_FOLD: FoldState = Object.freeze({ status: 'cold' })

function sameKey(left: FoldKey, right: FoldKey): boolean {
  return left.sessionId === right.sessionId
    && left.revision === right.revision
    && left.size === right.size
}

function staleReason(offset: FoldOffset, key: FoldKey): FoldInvalidReason | null {
  if (offset.key.sessionId !== key.sessionId || offset.key.revision !== key.revision) {
    return 'revisionChanged'
  }
  if (key.size === null) return null
  if (offset.key.size === null) return 'offsetOutOfRange'
  return key.size < offset.key.size ? 'offsetOutOfRange' : null
}

/**
 * Apply one fold event.
 *
 * `inspect` compares a listing with the key carried by the offset. A revision
 * change or a shrink yields `invalid`; the old offset is no longer reachable
 * from that state. `settle` and `abandon` only accept the current request id.
 */
export function reduceFoldState(state: FoldState, event: FoldEvent): FoldState {
  switch (event.type) {
    case 'hydrate':
      return state.status === 'cold' ? { status: 'warm', offset: event.offset } : state
    case 'inspect':
      if (state.status === 'warm' || state.status === 'settled') {
        const reason = staleReason(state.offset, event.key)
        return reason === null ? state : { status: 'invalid', key: event.key, reason }
      }
      return state.status === 'invalid'
        ? { status: 'invalid', key: event.key, reason: state.reason }
        : state
    case 'invalidate':
      return { status: 'invalid', key: event.key, reason: event.reason }
    case 'refold':
      return { status: 'refolding', key: event.key, requestId: event.requestId }
    case 'settle':
      if (state.status !== 'refolding' || state.requestId !== event.requestId) return state
      return sameKey(state.key, event.offset.key)
        ? { status: 'settled', offset: event.offset }
        : state
    case 'abandon':
      return state.status === 'refolding' && state.requestId === event.requestId
        ? COLD_FOLD
        : state
  }
}

/** The reusable offset, only from states that carry a validated key. */
export function foldOffset(state: FoldState): FoldOffset | null {
  return state.status === 'warm' || state.status === 'settled' ? state.offset : null
}

/** Whether a listing is the exact log key already folded. */
export function sameFoldListing(offset: FoldOffset, key: FoldKey): boolean {
  return sameKey(offset.key, key)
}
