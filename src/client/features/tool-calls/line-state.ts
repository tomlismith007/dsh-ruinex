/**
 * Which word the line stands on, pass by pass.
 *
 * Ported from the reference plugin's `features/chat-wait/wait-state.ts`: a word
 * stands for at least a second, so a fast sequence of states does not flicker,
 * and a call's own detail sits out a generic call rather than being replaced by
 * it. This module is pure state; the adapter keeps one `RowWords` per host row.
 */

export const WORD_LOCK_MS = 1_000
export const WAIT_OVERTIME_MS = 10_000

export interface StandingWords {
  readonly word: string
  readonly until: number
}

export interface RowWords {
  readonly standing: StandingWords
  readonly pending?: string | undefined
  readonly held?: string | undefined
}

export interface PassReading {
  /** The state's own word, or null when the state says nothing itself. */
  readonly word: string | null
  /** The word is the model's own text rather than a copy key. */
  readonly own: boolean
  /** The call's own detail (a file name, a declared description). */
  readonly detail: string | null
  /** The state speaks for the turn's calls in general. */
  readonly onCall: boolean
  /** The word a plain wait falls back to. */
  readonly host: string
}

/**
 * The word to stand on this pass. Inside the lock the standing word holds; the
 * call's own detail waits as `pending` and a model-written word as `held`.
 */
export function wordForPass(reading: PassReading, row: RowWords | undefined, now: number): RowWords {
  const waiting = reading.detail !== null
    ? reading.detail
    : reading.onCall ? undefined : row?.pending
  const held = reading.word === null ? row?.held : reading.own ? reading.word : undefined
  if (row !== undefined && now < row.standing.until) {
    return { standing: row.standing, pending: waiting ?? row.pending, held: held ?? row.held }
  }
  const candidate = waiting ?? reading.word ?? held ?? reading.host
  const standing = row !== undefined && row.standing.word === candidate
    ? row.standing
    : { word: candidate, until: now + WORD_LOCK_MS }
  return { standing, pending: waiting ?? row?.pending, held: held ?? row?.held }
}
