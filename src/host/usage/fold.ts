/**
 * The usage fold: one pass over a session log into per-local-day token and
 * prompt counters. Only committed events are read, and the fold is additive, so
 * a later pass continues from the offset it already consumed.
 */
import { localDayKey } from '../../shared/usage.ts'

/** The usage counters one assistant message carries. */
export interface TokenCounts {
  readonly inputTokens?: number
  readonly outputTokens?: number
  readonly cacheReadTokens?: number
  readonly cacheWriteTokens?: number
  readonly totalTokens?: number
}

/** A committed session event, as far as the fold reads it. */
export interface UsageEvent {
  readonly seq: number
  readonly time: number
  readonly type: string
  readonly data?: unknown
}

/** One local day's contribution from one session. */
export interface UsageDayCount {
  readonly tokens: number
  readonly prompts: number
}

/** What one session contributed, per local day. */
export interface SessionUsage {
  readonly prompts: number
  readonly tokens: number
  /** Cache reads and writes included in {@link tokens}. */
  readonly cacheTokens: number
  /** Generated tokens included in {@link tokens}. */
  readonly outputTokens: number
  readonly days: Readonly<Record<string, UsageDayCount>>
}

/** The value of a session whose log holds nothing countable. */
export const EMPTY_SESSION_USAGE: SessionUsage = Object.freeze({
  prompts: 0,
  tokens: 0,
  cacheTokens: 0,
  outputTokens: 0,
  days: Object.freeze({}) as Readonly<Record<string, UsageDayCount>>,
})

/** A non-negative finite counter. */
function counter(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

/**
 * Tokens at the provider's scale for one assembled message.
 *
 * @param usage - the step's reported usage.
 * @returns the message's token total, never negative.
 */
export function rawTokens(usage: TokenCounts): number {
  const total = counter(usage.totalTokens)
  if (total > 0) return total
  return counter(usage.inputTokens) + counter(usage.outputTokens)
    + counter(usage.cacheReadTokens) + counter(usage.cacheWriteTokens)
}

function userSourceKind(data: unknown): string | undefined {
  if (typeof data !== 'object' || data === null) return undefined
  const source = (data as { source?: unknown }).source
  if (typeof source !== 'object' || source === null) return undefined
  const kind = (source as { kind?: unknown }).kind
  return typeof kind === 'string' ? kind : undefined
}

function messageUsage(data: unknown): TokenCounts | undefined {
  if (typeof data !== 'object' || data === null) return undefined
  const usage = (data as { usage?: unknown }).usage
  return typeof usage === 'object' && usage !== null ? usage as TokenCounts : undefined
}

/**
 * Advance one session's fold by the events read since the last pass.
 *
 * @param state - the value covering every event read before.
 * @param events - committed events in ascending order.
 * @returns the next value; the same object when nothing countable arrived.
 */
export function foldEvents(state: SessionUsage, events: readonly UsageEvent[]): SessionUsage {
  let prompts = state.prompts
  let tokens = state.tokens
  let cacheTokens = state.cacheTokens
  let outputTokens = state.outputTokens
  const days: Record<string, UsageDayCount> = { ...state.days }

  for (const event of events) {
    if (event.type === 'user/message') {
      if (userSourceKind(event.data) !== 'user') continue
      prompts += 1
      const day = localDayKey(event.time)
      const previous = days[day] ?? { tokens: 0, prompts: 0 }
      days[day] = { tokens: previous.tokens, prompts: previous.prompts + 1 }
      continue
    }
    if (event.type !== 'assistant/message') continue
    const usage = messageUsage(event.data)
    if (usage === undefined) continue
    const added = rawTokens(usage)
    if (added === 0) continue
    /* Keep both parts inside the message total even if a log disagrees with it:
       the card derives new input as `tokens - cacheTokens - outputTokens`. */
    const output = Math.min(counter(usage.outputTokens), added)
    const cache = Math.min(
      counter(usage.cacheReadTokens) + counter(usage.cacheWriteTokens),
      added - output,
    )
    tokens += added
    cacheTokens += cache
    outputTokens += output
    const day = localDayKey(event.time)
    const previous = days[day] ?? { tokens: 0, prompts: 0 }
    days[day] = { tokens: previous.tokens + added, prompts: previous.prompts }
  }

  if (prompts === state.prompts && tokens === state.tokens) return state
  return { prompts, tokens, cacheTokens, outputTokens, days }
}
