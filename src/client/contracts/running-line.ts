import type { Disposer } from '../core/cleanup.ts'

/**
 * What the open turn is doing, read off the host's chat target.
 *
 * The host's running row publishes a clock but not the call in flight; the chat
 * target publishes the turn's newest activity. The line reads both and says the
 * precise thing, so this shape is the theme's own view of that host data.
 */
export interface RunningLineCall {
  readonly name?: string
  readonly phase?: string
  readonly argsRaw?: unknown
}

export interface RunningLineReading {
  /** The open turn's number, or null when nothing runs. */
  readonly turn: number | null
  /** The turn's own start time in ms, or null before the host sets it. */
  readonly startTime: number | null
  /** The newest assistant block's kind, when the newest step is streaming one. */
  readonly newestKind: string | null
  /** The newest reasoning block's text, when that is what the step streams. */
  readonly reasoningText: string | null
  /** The newest running tool call, when the turn is running calls. */
  readonly call: RunningLineCall | null
}

/** The line's source: one reading and a subscription for the next one. */
export interface RunningLinePort {
  read(): RunningLineReading
  subscribe(listener: () => void): Disposer
}

export const EMPTY_RUNNING_READING: RunningLineReading = {
  turn: null,
  startTime: null,
  newestKind: null,
  reasoningText: null,
  call: null,
}
