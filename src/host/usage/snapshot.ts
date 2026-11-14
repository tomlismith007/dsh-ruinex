/**
 * The snapshot the route serves: per-session values merged into local-day
 * buckets, windowed for the card, plus whole-history totals and the current
 * streak.
 */
import { localDayKey, shiftDayKey, USAGE_VERSION, usageWindowStart } from '../../shared/usage.ts'
import type { UsageDay, UsageRecoveryReason, UsageSnapshot, UsageWorkspace } from '../../shared/usage.ts'
import type { SessionUsage } from './fold.ts'

/** A folded session plus the folder it belongs to; an unknown folder is empty. */
export interface SnapshotSession extends SessionUsage {
  readonly workspace: string
}

export interface SnapshotOptions {
  /** Instant the snapshot describes; the window and the streak end here. */
  readonly now: number
  /** Sessions still waiting for a fold; the card polls faster while non-zero. */
  readonly pending: number
  /** A cached offset that this pass had to discard. */
  readonly recovery?: UsageRecoveryReason | null
}

/** Consecutive active days ending today, or yesterday while today is still quiet. */
function streakOf(active: ReadonlySet<string>, today: string): number {
  let cursor = today
  if (!active.has(cursor)) {
    cursor = shiftDayKey(cursor, -1)
    if (!active.has(cursor)) return 0
  }
  let count = 0
  while (active.has(cursor)) {
    count += 1
    cursor = shiftDayKey(cursor, -1)
  }
  return count
}

/**
 * Merge the folded sessions into the wire snapshot.
 *
 * @param sessions - one value per stored session.
 * @param options - the instant and the remaining fold work.
 * @returns the snapshot the card renders.
 */
export function buildSnapshot(sessions: Iterable<SnapshotSession>, options: SnapshotOptions): UsageSnapshot {
  const today = localDayKey(options.now)
  const start = usageWindowStart(today)
  const tokensByDay = new Map<string, number>()
  const tokensByWorkspace = new Map<string, number>()
  const active = new Set<string>()
  let tokens = 0
  let cacheTokens = 0
  let outputTokens = 0
  let prompts = 0
  let counted = 0

  for (const session of sessions) {
    if (session.tokens > 0 || session.prompts > 0) counted += 1
    tokens += session.tokens
    cacheTokens += session.cacheTokens
    outputTokens += session.outputTokens
    prompts += session.prompts
    /* An empty folder name is the default workspace; it stays in the totals so
       the card's "other" slice still accounts for it, but it gets no row. */
    if (session.workspace !== '' && session.tokens > 0) {
      tokensByWorkspace.set(session.workspace, (tokensByWorkspace.get(session.workspace) ?? 0) + session.tokens)
    }
    for (const [day, value] of Object.entries(session.days)) {
      if (value.tokens > 0) tokensByDay.set(day, (tokensByDay.get(day) ?? 0) + value.tokens)
      if (value.tokens > 0 || value.prompts > 0) active.add(day)
    }
  }

  const days: UsageDay[] = []
  for (const [day, count] of [...tokensByDay.entries()].sort(([left], [right]) => (left < right ? -1 : 1))) {
    if (day < start || day > today) continue
    days.push([day, count])
  }

  const workspaces: UsageWorkspace[] = [...tokensByWorkspace.entries()]
    .sort(([leftName, leftTokens], [rightName, rightTokens]) => {
      if (leftTokens !== rightTokens) return rightTokens - leftTokens
      return leftName < rightName ? -1 : leftName > rightName ? 1 : 0
    })
    .map(([name, workspaceTokens]) => ({ name, tokens: workspaceTokens }))

  return {
    version: USAGE_VERSION,
    days,
    workspaces,
    totals: {
      tokens,
      cacheTokens,
      outputTokens,
      prompts,
      sessions: counted,
      activeDays: active.size,
      streak: streakOf(active, today),
    },
    pending: options.pending,
    recovery: options.recovery ?? null,
    computedAt: options.now,
  }
}
