import type { DraftFile, DraftStash } from './store.ts'
import { DRAFT_TTL_MS } from './store.ts'

export interface DraftSnapshot {
  readonly text: string
  readonly files: readonly DraftFile[]
}

export interface DraftOffer {
  readonly kind: 'full' | 'attachments' | 'previous'
  readonly source: DraftStash
}

export type DraftNotice =
  | { readonly kind: 'attachmentsUnavailable' }
  | { readonly kind: 'fallback'; readonly text: string }

export interface DraftRestore {
  readonly token: number
  readonly generation: number
  readonly sessionId: string
  readonly offer: DraftOffer
  readonly phase: 'text' | 'files'
  readonly keepText: boolean
}

export interface DraftSaveEntry {
  readonly revision: number
  readonly stash: DraftStash
  readonly signature: string
}

export interface DraftSave {
  readonly revision: number
  readonly pending?: DraftSaveEntry | undefined
  readonly inFlight?: DraftSaveEntry | undefined
  readonly lastSignature?: string | undefined
  readonly written: boolean
}

export interface DraftClosing {
  readonly snapshot: DraftSnapshot
  readonly signature: string
  readonly token: number
}

export interface DraftDiscard {
  readonly token: number
  readonly reason: 'discard' | 'consume' | 'restore' | 'save' | 'teardown'
}

interface DraftBase {
  readonly sessionId: string
  readonly generation: number
  readonly stash?: DraftStash | undefined
  readonly latest?: DraftStash | undefined
  readonly touched: boolean
  readonly offer?: DraftOffer | undefined
  readonly notice?: DraftNotice | undefined
  readonly save: DraftSave
  readonly closing?: DraftClosing | undefined
}

export type DraftState =
  | (DraftBase & { readonly status: 'idle' })
  | (DraftBase & { readonly status: 'loading' })
  | (DraftBase & { readonly status: 'offering' })
  | (DraftBase & { readonly status: 'restoring'; readonly restore: DraftRestore })
  | (DraftBase & { readonly status: 'restored' })
  | (DraftBase & { readonly status: 'saving' })
  | (DraftBase & { readonly status: 'saved' })
  | (DraftBase & { readonly status: 'discarding'; readonly discard: DraftDiscard })

export type DraftEvent =
  | { readonly type: 'sessionChanged'; readonly sessionId: string; readonly generation: number }
  | {
    readonly type: 'draftsLoaded'
    readonly sessionId: string
    readonly generation: number
    readonly stash?: DraftStash | undefined
    readonly latest?: DraftStash | undefined
    readonly hasText: boolean
    readonly now: number
  }
  | {
    readonly type: 'observed'
    readonly sessionId: string
    readonly generation: number
    readonly hasText: boolean
    readonly now: number
  }
  | {
    readonly type: 'changed'
    readonly sessionId: string
    readonly generation: number
    readonly snapshot: DraftSnapshot
    readonly signature: string
    readonly updatedAt: number
  }
  | {
    readonly type: 'filesReplaced'
    readonly sessionId: string
    readonly generation: number
    readonly files: readonly DraftFile[]
  }
  | { readonly type: 'saveDue'; readonly sessionId: string; readonly generation: number }
  | {
    readonly type: 'saveFinished'
    readonly sessionId: string
    readonly generation: number
    readonly revision: number
    readonly success: boolean
    readonly stash: DraftStash
    readonly signature: string
    readonly updatedAt: number
  }
  | {
    readonly type: 'restoreRequested'
    readonly sessionId: string
    readonly generation: number
    readonly token: number
    readonly editorEmpty: boolean
  }
  | {
    readonly type: 'restoreTextFinished'
    readonly token: number
    readonly generation: number
    readonly liveSessionId: string
    readonly applied: boolean
  }
  | {
    readonly type: 'restoreFilesFinished'
    readonly token: number
    readonly generation: number
    readonly liveSessionId: string
    readonly applied: boolean
  }
  | {
    readonly type: 'discardRequested'
    readonly sessionId: string
    readonly generation: number
    readonly token: number
  }
  | {
    readonly type: 'leftHero'
    readonly sessionId: string
    readonly generation: number
    readonly snapshot: DraftSnapshot
    readonly signature: string
    readonly updatedAt: number
    readonly engaged: boolean
    readonly token: number
  }
  | {
    readonly type: 'teardownRequested'
    readonly sessionId: string
    readonly generation: number
    readonly snapshot: DraftSnapshot
    readonly signature: string
    readonly token: number
  }
  | { readonly type: 'cleared' }

export type DraftEffect =
  | { readonly type: 'loadDrafts'; readonly sessionId: string; readonly generation: number }
  | {
    readonly type: 'write'
    readonly sessionId: string
    readonly generation: number
    readonly revision?: number | undefined
    readonly stash: DraftStash
    readonly signature?: string | undefined
    readonly purpose: 'save' | 'keepText' | 'leave' | 'teardown'
  }
  | {
    readonly type: 'remove'
    readonly sessionId: string
    readonly generation: number
    readonly token: number
    readonly reason: DraftDiscard['reason']
  }
  | {
    readonly type: 'applyText'
    readonly sessionId: string
    readonly generation: number
    readonly token: number
    readonly text: string
  }
  | {
    readonly type: 'applyFiles'
    readonly sessionId: string
    readonly generation: number
    readonly token: number
    readonly files: readonly DraftFile[]
  }

export interface DraftTransition {
  readonly state: DraftState
  readonly effects: readonly DraftEffect[]
}

export const EMPTY_DRAFT_SAVE: DraftSave = { revision: 0, written: false }

export const INITIAL_DRAFT_STATE: DraftState = {
  status: 'idle',
  sessionId: '',
  generation: 0,
  touched: false,
  save: EMPTY_DRAFT_SAVE,
}

function baseOf(state: DraftState): DraftBase {
  return {
    sessionId: state.sessionId,
    generation: state.generation,
    stash: state.stash,
    latest: state.latest,
    touched: state.touched,
    offer: state.offer,
    notice: state.notice,
    save: state.save,
    closing: state.closing,
  }
}

function current(state: DraftState, sessionId: string, generation: number): boolean {
  return state.sessionId === sessionId && state.generation === generation
}

function offerFor(state: DraftBase, hasText: boolean, now: number): DraftOffer | undefined {
  if (state.touched || state.notice !== undefined) return undefined
  const stash = state.stash
  if (stash?.sessionId === state.sessionId) {
    if (stash.files.length > 0) return { kind: hasText ? 'attachments' : 'full', source: stash }
    if (!hasText && stash.text.trim() !== '') return { kind: 'full', source: stash }
  }
  const latest = state.latest
  if (!hasText && latest !== undefined && latest.sessionId !== state.sessionId && now - latest.updatedAt <= DRAFT_TTL_MS) {
    return { kind: 'previous', source: latest }
  }
  return undefined
}

function entry(snapshot: DraftSnapshot, signature: string, updatedAt: number, sessionId: string, revision: number): DraftSaveEntry {
  return {
    revision,
    signature,
    stash: { sessionId, text: snapshot.text, files: snapshot.files, updatedAt },
  }
}

function emptySnapshot(snapshot: DraftSnapshot): boolean {
  return snapshot.text.trim() === '' && snapshot.files.length === 0
}

function removeEffect(state: DraftState, token: number, reason: DraftDiscard['reason']): DraftEffect {
  return {
    type: 'remove',
    sessionId: state.sessionId,
    generation: state.generation,
    token,
    reason,
  }
}

function writeEffect(
  state: DraftState,
  stash: DraftStash,
  purpose: 'save' | 'keepText' | 'leave' | 'teardown',
  revision?: number,
  signature?: string,
): DraftEffect {
  return {
    type: 'write',
    sessionId: state.sessionId,
    generation: state.generation,
    revision,
    stash,
    signature,
    purpose,
  }
}

function dropRestore(state: DraftState): DraftState {
  return {
    ...baseOf(state),
    status: 'offering',
    touched: true,
    offer: undefined,
    notice: undefined,
  }
}

function commitRestore(state: DraftState, attempt: DraftRestore, keepText: boolean): DraftTransition {
  if (attempt.offer.source.sessionId !== state.sessionId) {
    return {
      state: {
        ...baseOf(state),
        status: 'restored',
        touched: true,
        offer: undefined,
        notice: undefined,
      },
      effects: [],
    }
  }
  if (keepText) {
    const kept: DraftStash = {
      ...attempt.offer.source,
      files: [],
      updatedAt: state.stash?.updatedAt ?? attempt.offer.source.updatedAt,
    }
    return {
      state: {
        ...baseOf(state),
        status: 'restored',
        stash: kept,
        touched: true,
        offer: undefined,
        notice: undefined,
        save: { ...state.save, written: true },
      },
      effects: [writeEffect(state, kept, 'keepText')],
    }
  }
  return {
    state: {
      ...baseOf(state),
      status: 'discarding',
      stash: undefined,
      touched: true,
      offer: undefined,
      notice: undefined,
      discard: { token: attempt.token, reason: 'restore' },
    },
    effects: [removeEffect(state, attempt.token, 'restore')],
  }
}

/** The one transition table for draft ownership; illegal or stale events change nothing. */
export function reduceDraft(state: DraftState, event: DraftEvent): DraftTransition {
  if (event.type === 'sessionChanged') {
    return {
      state: {
        status: 'loading',
        sessionId: event.sessionId,
        generation: event.generation,
        touched: false,
        save: EMPTY_DRAFT_SAVE,
      },
      effects: [{
        type: 'loadDrafts',
        sessionId: event.sessionId,
        generation: event.generation,
      }],
    }
  }

  if (event.type === 'cleared') {
    return {
      state: {
        ...state,
        status: 'offering',
        stash: undefined,
        latest: undefined,
        touched: true,
        offer: undefined,
        notice: undefined,
        save: EMPTY_DRAFT_SAVE,
        closing: undefined,
      },
      effects: [],
    }
  }

  if (event.type === 'draftsLoaded') {
    if (!current(state, event.sessionId, event.generation) || state.status !== 'loading') {
      return { state, effects: [] }
    }
    const next: DraftState = {
      ...state,
      status: 'offering',
      stash: event.stash,
      latest: event.latest,
    }
    return {
      state: { ...next, offer: offerFor(next, event.hasText, event.now) },
      effects: [],
    }
  }

  if (event.type === 'observed') {
    if (!current(state, event.sessionId, event.generation)) return { state, effects: [] }
    if (state.status === 'restoring' || state.status === 'discarding' || state.status === 'loading') {
      return { state, effects: [] }
    }
    if (state.status === 'saving') return { state, effects: [] }
    return {
      state: {
        ...state,
        status: 'offering',
        offer: offerFor(state, event.hasText, event.now),
      },
      effects: [],
    }
  }

  if (event.type === 'changed') {
    if (!current(state, event.sessionId, event.generation)) return { state, effects: [] }
    if (state.status === 'restoring' || state.status === 'idle' || state.status === 'loading') {
      return { state, effects: [] }
    }
    const revision = state.save.revision + 1
    return {
      state: {
        ...state,
        status: state.save.inFlight === undefined ? 'offering' : 'saving',
        touched: true,
        offer: undefined,
        notice: undefined,
        save: {
          ...state.save,
          revision,
          pending: entry(event.snapshot, event.signature, event.updatedAt, state.sessionId, revision),
        },
      },
      effects: [],
    }
  }

  if (event.type === 'filesReplaced') {
    if (!current(state, event.sessionId, event.generation) || state.status === 'restoring') {
      return { state, effects: [] }
    }
    if (state.stash?.sessionId !== state.sessionId) return { state, effects: [] }
    return {
      state: {
        ...state,
        stash: { ...state.stash, files: event.files },
      },
      effects: [],
    }
  }

  if (event.type === 'saveDue') {
    if (!current(state, event.sessionId, event.generation)) return { state, effects: [] }
    if (state.status === 'restoring' || state.status === 'discarding' || state.save.pending === undefined) {
      return { state, effects: [] }
    }
    const pending = state.save.pending
    if (pending.signature === state.save.lastSignature) {
      return {
        state: {
          ...state,
          status: 'saved',
          save: { ...state.save, pending: undefined },
        },
        effects: [],
      }
    }
    if (state.save.inFlight !== undefined) return { state, effects: [] }
    if (pending.stash.text.trim() === '' && pending.stash.files.length === 0) {
      return {
        state: {
          ...state,
          status: 'discarding',
          stash: undefined,
          save: { ...state.save, pending: undefined },
          discard: { token: pending.revision, reason: 'save' },
        },
        effects: [removeEffect(state, pending.revision, 'save')],
      }
    }
    return {
      state: {
        ...state,
        status: 'saving',
        save: { ...state.save, pending: undefined, inFlight: pending },
      },
      effects: [writeEffect(state, pending.stash, 'save', pending.revision, pending.signature)],
    }
  }

  if (event.type === 'saveFinished') {
    if (!current(state, event.sessionId, event.generation)) return { state, effects: [] }
    const inFlight = state.save.inFlight
    if (inFlight === undefined || inFlight.revision !== event.revision) return { state, effects: [] }

    const completedSave: DraftSave = {
      ...state.save,
      revision: Math.max(state.save.revision, inFlight.revision),
      inFlight: undefined,
      pending: event.success ? state.save.pending : inFlight,
      lastSignature: event.success ? event.signature : state.save.lastSignature,
      written: state.save.written || event.success,
    }
    const completedStash = event.success ? event.stash : state.stash
    const closing = state.closing

    if (closing !== undefined) {
      if (event.success && closing.signature === event.signature) {
        return {
          state: {
            ...state,
            status: 'saved',
            stash: completedStash,
            save: completedSave,
            closing: undefined,
          },
          effects: [],
        }
      }
      if (emptySnapshot(closing.snapshot)) {
        return {
          state: {
            ...state,
            status: 'discarding',
            stash: undefined,
            save: completedSave,
            closing: undefined,
            discard: { token: closing.token, reason: 'teardown' },
          },
          effects: [removeEffect(state, closing.token, 'teardown')],
        }
      }
      const revision = completedSave.revision + 1
      const nextEntry = entry(closing.snapshot, closing.signature, event.updatedAt, state.sessionId, revision)
      return {
        state: {
          ...state,
          status: 'saving',
          stash: completedStash,
          save: { ...completedSave, revision, inFlight: nextEntry },
          closing: undefined,
        },
        effects: [writeEffect(state, nextEntry.stash, 'teardown', revision, nextEntry.signature)],
      }
    }

    return {
      state: {
        ...state,
        status: event.success ? 'saved' : 'offering',
        stash: completedStash,
        save: completedSave,
      },
      effects: [],
    }
  }

  if (event.type === 'restoreRequested') {
    if (!current(state, event.sessionId, event.generation)) return { state, effects: [] }
    const offer = state.offer
    if (offer === undefined || state.status === 'saving' || state.save.inFlight !== undefined) {
      return { state, effects: [] }
    }
    const keepText = offer.source.text.trim() !== ''
    const baseRestore = {
      token: event.token,
      generation: state.generation,
      sessionId: state.sessionId,
      offer,
      keepText,
    } as const
    if (offer.kind !== 'attachments' && keepText && event.editorEmpty) {
      const next: DraftState = {
        ...state,
        status: 'restoring',
        touched: true,
        notice: undefined,
        restore: { ...baseRestore, phase: 'text' },
      }
      return {
        state: next,
        effects: [{
          type: 'applyText',
          sessionId: state.sessionId,
          generation: state.generation,
          token: event.token,
          text: offer.source.text,
        }],
      }
    }
    if (offer.source.files.length > 0) {
      const next: DraftState = {
        ...state,
        status: 'restoring',
        touched: true,
        notice: undefined,
        restore: { ...baseRestore, phase: 'files' },
      }
      return {
        state: next,
        effects: [{
          type: 'applyFiles',
          sessionId: state.sessionId,
          generation: state.generation,
          token: event.token,
          files: offer.source.files,
        }],
      }
    }
    return commitRestore(state, { ...baseRestore, phase: 'files' }, keepText)
  }

  if (event.type === 'restoreTextFinished') {
    if (state.status !== 'restoring' || state.restore.token !== event.token) return { state, effects: [] }
    if (
      state.restore.generation !== state.generation
      || event.generation !== state.generation
      || event.liveSessionId !== state.restore.sessionId
    ) {
      return { state: dropRestore(state), effects: [] }
    }
    if (!event.applied) {
      return {
        state: {
          ...baseOf(state),
          status: 'offering',
          touched: true,
          notice: { kind: 'fallback', text: state.restore.offer.source.text },
        },
        effects: [],
      }
    }
    const attempt: DraftRestore = { ...state.restore, phase: 'files', keepText: false }
    if (state.restore.offer.source.files.length === 0) {
      return commitRestore(state, attempt, false)
    }
    return {
      state: { ...state, status: 'restoring', restore: attempt },
      effects: [{
        type: 'applyFiles',
        sessionId: state.sessionId,
        generation: state.generation,
        token: attempt.token,
        files: attempt.offer.source.files,
      }],
    }
  }

  if (event.type === 'restoreFilesFinished') {
    if (state.status !== 'restoring' || state.restore.token !== event.token) return { state, effects: [] }
    if (
      state.restore.generation !== state.generation
      || event.generation !== state.generation
      || event.liveSessionId !== state.restore.sessionId
    ) {
      return { state: dropRestore(state), effects: [] }
    }
    if (!event.applied) {
      return {
        state: {
          ...baseOf(state),
          status: 'offering',
          touched: true,
          notice: { kind: 'attachmentsUnavailable' },
        },
        effects: [],
      }
    }
    return commitRestore(state, state.restore, state.restore.keepText)
  }

  if (event.type === 'discardRequested') {
    if (!current(state, event.sessionId, event.generation)) return { state, effects: [] }
    const offer = state.offer
    if (offer === undefined || state.save.inFlight !== undefined) return { state, effects: [] }
    if (offer.kind === 'previous' || offer.source.sessionId !== state.sessionId) {
      return {
        state: {
          ...state,
          status: 'offering',
          touched: true,
          offer: undefined,
          notice: undefined,
        },
        effects: [],
      }
    }
    const kept = offer.kind === 'attachments' && offer.source.text.trim() !== ''
      ? { ...offer.source, files: [] }
      : undefined
    const next: DraftState = {
      ...state,
      status: 'discarding',
      touched: true,
      offer: undefined,
      notice: undefined,
      discard: { token: event.token, reason: 'discard' },
      stash: kept,
      save: kept !== undefined ? { ...state.save, written: true } : state.save,
    }
    return {
      state: next,
      effects: kept !== undefined
        ? [writeEffect(state, kept, 'keepText')]
        : [removeEffect(state, event.token, 'discard')],
    }
  }

  if (event.type === 'leftHero') {
    if (!current(state, event.sessionId, event.generation)) return { state, effects: [] }
    if (state.save.inFlight !== undefined) return { state, effects: [] }
    if (event.engaged) {
      return {
        state: {
          ...state,
          status: 'discarding',
          stash: undefined,
          touched: true,
          offer: undefined,
          discard: { token: event.token, reason: 'consume' },
        },
        effects: [removeEffect(state, event.token, 'consume')],
      }
    }
    if (emptySnapshot(event.snapshot)) {
      return {
        state: {
          ...state,
          status: 'discarding',
          stash: undefined,
          touched: true,
          offer: undefined,
          discard: { token: event.token, reason: 'discard' },
        },
        effects: [removeEffect(state, event.token, 'discard')],
      }
    }
    const pending = entry(event.snapshot, event.signature, event.updatedAt, state.sessionId, state.save.revision + 1)
    return {
      state: {
        ...state,
        status: 'saving',
        touched: true,
        offer: undefined,
        save: { ...state.save, revision: pending.revision, inFlight: pending },
      },
      effects: [writeEffect(state, pending.stash, 'leave', pending.revision, pending.signature)],
    }
  }

  if (event.type === 'teardownRequested') {
    if (!current(state, event.sessionId, event.generation)) return { state, effects: [] }
    if (state.save.inFlight !== undefined) {
      return {
        state: {
          ...state,
          status: 'saving',
          touched: true,
          closing: {
            snapshot: event.snapshot,
            signature: event.signature,
            token: event.token,
          },
        },
        effects: [],
      }
    }
    const pending = state.save.pending
    if (pending !== undefined) {
      if (pending.signature === state.save.lastSignature) {
        return { state: { ...state, status: 'saved', save: { ...state.save, pending: undefined } }, effects: [] }
      }
      if (pending.stash.text.trim() === '' && pending.stash.files.length === 0) {
        return {
          state: {
            ...state,
            status: 'discarding',
            stash: undefined,
            save: { ...state.save, pending: undefined },
            discard: { token: event.token, reason: 'teardown' },
          },
          effects: [removeEffect(state, event.token, 'teardown')],
        }
      }
      return {
        state: {
          ...state,
          status: 'saving',
          save: { ...state.save, pending: undefined, inFlight: pending },
        },
        effects: [writeEffect(state, pending.stash, 'teardown', pending.revision, pending.signature)],
      }
    }
    if (state.save.written) {
      return { state: { ...state, status: 'saved' }, effects: [] }
    }
    return {
      state: {
        ...state,
        status: 'discarding',
        stash: undefined,
        discard: { token: event.token, reason: 'teardown' },
      },
      effects: [removeEffect(state, event.token, 'teardown')],
    }
  }

  return { state, effects: [] }
}
