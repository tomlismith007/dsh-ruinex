/**
 * The token heatmap's wire contract. No host service publishes cross-session
 * tokens bucketed by local day, so the host half folds the stored session logs
 * into that shape and the browser half renders it; both halves read the same
 * declarations here.
 */

/** Exact route the host half registers on the authenticated fetch registry. */
export const USAGE_PATH = '/api/dsh-ruinex/usage'

/** Wire version. A browser that reads another number ignores the body. */
export const USAGE_VERSION = 2

/**
 * Weeks the card draws. Twenty-six columns stay inside the Composer column at
 * every width the theme supports; the last column is the week holding today.
 */
export const USAGE_WEEKS = 26

/** Steps the heat scale draws, 1..4 above the empty cell. */
export const USAGE_LEVELS = 4

/** `[local day key, tokens]`, oldest first. Days without tokens are absent. */
export type UsageDay = readonly [day: string, tokens: number]

/** Tokens one workspace contributed over the whole history. */
export interface UsageWorkspace {
  /** The workspace folder name, e.g. `dsh-ruinex`; never empty. */
  readonly name: string
  /** Cache-inclusive tokens, so the workspaces sum towards {@link UsageTotals.tokens}. */
  readonly tokens: number
}

/** Whole-history totals, independent of the drawn window. */
export interface UsageTotals {
  /** Cache-inclusive tokens the provider reported. */
  readonly tokens: number
  /** Cache reads and writes included in {@link tokens}. */
  readonly cacheTokens: number
  /** Generated tokens included in {@link tokens}. */
  readonly outputTokens: number
  /** Human prompts (`user/message` with source kind `user`). */
  readonly prompts: number
  /** Sessions that contributed at least one token or prompt. */
  readonly sessions: number
  /** Days holding a token or prompt. */
  readonly activeDays: number
  /** Consecutive active days ending today or yesterday. */
  readonly streak: number
}

/** Why a cached fold offset was discarded and recounted. */
export type UsageRecoveryReason = 'revisionChanged' | 'offsetOutOfRange'

/** One snapshot of the fold, as the card receives it. */
export interface UsageSnapshot {
  readonly version: number
  readonly days: readonly UsageDay[]
  /** Workspaces with tokens, largest first; unknown folders are omitted. */
  readonly workspaces: readonly UsageWorkspace[]
  readonly totals: UsageTotals
  readonly pending: number
  /** Set for the pass that recounted an invalid cached offset. */
  readonly recovery?: UsageRecoveryReason | null
  readonly computedAt: number
}

/**
 * Local `YYYY-MM-DD` day key.
 *
 * @param time - epoch milliseconds.
 * @returns the key of the local day holding that instant.
 */
export function localDayKey(time: number): string {
  const date = new Date(time)
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** A local day key, `YYYY-MM-DD`. */
export function isDayKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

/**
 * Move a local day key by whole days.
 *
 * @param key - `YYYY-MM-DD` on the local calendar.
 * @param days - whole days to add; negative moves towards the past.
 * @returns the moved key.
 */
export function shiftDayKey(key: string, days: number): string {
  const [year, month, day] = key.split('-').map(Number)
  /* Noon keeps a daylight-saving shift from landing on the neighbouring date. */
  const date = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1, 12)
  date.setDate(date.getDate() + days)
  return localDayKey(date.getTime())
}

/**
 * Weekday index of a local day key.
 *
 * @param key - `YYYY-MM-DD` on the local calendar.
 * @returns 0 for Sunday through 6 for Saturday.
 */
export function weekdayOf(key: string): number {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1, 12).getDay()
}

/**
 * First day the card draws: the Sunday that opens the oldest of its 26 columns.
 *
 * @param today - the local day the grid ends in.
 * @returns the grid's first day key.
 */
export function usageWindowStart(today: string): string {
  return shiftDayKey(today, -(weekdayOf(today) + (USAGE_WEEKS - 1) * 7))
}

/** A non-negative finite count. */
function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function readDays(value: unknown): readonly UsageDay[] | null {
  if (!Array.isArray(value)) return null
  const days: UsageDay[] = []
  let previous = ''
  for (const entry of value) {
    if (!Array.isArray(entry) || entry.length !== 2) return null
    const [day, tokens] = entry as unknown as readonly [unknown, unknown]
    if (!isDayKey(day) || !isCount(tokens)) return null
    /* The fold emits ascending keys; a body that does not is not one of ours. */
    if (previous !== '' && day <= previous) return null
    previous = day
    days.push([day, tokens])
  }
  return days
}

function readWorkspaces(value: unknown): readonly UsageWorkspace[] | null {
  if (!Array.isArray(value)) return null
  const workspaces: UsageWorkspace[] = []
  const seen = new Set<string>()
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) return null
    const { name, tokens } = entry as Record<string, unknown>
    if (typeof name !== 'string' || name === '' || name.length > 120) return null
    if (!isCount(tokens)) return null
    /* The host folds one row per folder; a repeated name is not its body. */
    if (seen.has(name)) return null
    seen.add(name)
    workspaces.push({ name, tokens })
  }
  return workspaces
}

function readTotals(value: unknown): UsageTotals | null {
  if (typeof value !== 'object' || value === null) return null
  const totals = value as Record<string, unknown>
  const { tokens, cacheTokens, outputTokens, prompts, sessions, activeDays, streak } = totals
  if (!isCount(tokens) || !isCount(cacheTokens) || !isCount(outputTokens)) return null
  if (!isCount(prompts) || !isCount(sessions) || !isCount(activeDays) || !isCount(streak)) return null
  /* New input is the remainder the card draws; a body that overdraws it is not ours. */
  if (cacheTokens + outputTokens > tokens) return null
  return { tokens, cacheTokens, outputTokens, prompts, sessions, activeDays, streak }
}

/**
 * Validate one route body. The route is same-origin but its payload is still
 * untrusted input: a shape this build does not understand is no data at all.
 *
 * @param value - parsed JSON body.
 * @returns the snapshot, or null when the body is not one this build reads.
 */
export function readUsageSnapshot(value: unknown): UsageSnapshot | null {
  if (typeof value !== 'object' || value === null) return null
  const body = value as Record<string, unknown>
  if (body['version'] !== USAGE_VERSION) return null
  const days = readDays(body['days'])
  const workspaces = readWorkspaces(body['workspaces'])
  const totals = readTotals(body['totals'])
  const pending = body['pending']
  const recovery = body['recovery'] ?? null
  const computedAt = body['computedAt']
  if (days === null || workspaces === null || totals === null || !isCount(pending)) return null
  if (recovery !== null && recovery !== 'revisionChanged' && recovery !== 'offsetOutOfRange') return null
  if (!isCount(computedAt)) return null
  return { version: USAGE_VERSION, days, workspaces, totals, pending, recovery, computedAt }
}

/** Draw only when the numbers a reader can see changed. */
export function sameUsageSnapshot(left: UsageSnapshot | null, right: UsageSnapshot | null): boolean {
  if (left === null || right === null) return left === right
  if (left.pending !== right.pending) return false
  if ((left.recovery ?? null) !== (right.recovery ?? null)) return false
  if (left.totals.tokens !== right.totals.tokens) return false
  if (left.totals.cacheTokens !== right.totals.cacheTokens) return false
  if (left.totals.outputTokens !== right.totals.outputTokens) return false
  if (left.totals.prompts !== right.totals.prompts) return false
  if (left.totals.sessions !== right.totals.sessions) return false
  if (left.totals.activeDays !== right.totals.activeDays) return false
  if (left.totals.streak !== right.totals.streak) return false
  if (left.days.length !== right.days.length) return false
  for (let index = 0; index < left.days.length; index += 1) {
    const a = left.days[index]
    const b = right.days[index]
    if (a === undefined || b === undefined || a[0] !== b[0] || a[1] !== b[1]) return false
  }
  if (left.workspaces.length !== right.workspaces.length) return false
  for (let index = 0; index < left.workspaces.length; index += 1) {
    const a = left.workspaces[index]
    const b = right.workspaces[index]
    if (a === undefined || b === undefined || a.name !== b.name || a.tokens !== b.tokens) return false
  }
  return true
}
