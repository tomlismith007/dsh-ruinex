/**
 * A small on-disk cache of the per-session folds. The first request after a
 * restart used to decode every stored log before it could answer; this cache
 * lets the host answer from the last run and refold only the sessions whose
 * revision changed.
 *
 * The file is an implementation detail: a missing, stale or malformed cache is
 * ignored, and the next successful pass rewrites it.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { isDayKey, USAGE_VERSION } from '../../shared/usage.ts'
import type { SessionUsage } from './fold.ts'

/** One session's folded state, as it survives a host restart. */
export interface CachedSession {
  readonly revision: string
  /** Bytes in the log when {@link consumed} was cut; absent in older caches. */
  readonly size: number | null
  readonly consumed: number
  readonly usage: SessionUsage
  readonly workspace: string
}

interface CacheFile {
  readonly version: number
  readonly sessions: Record<string, CachedSession>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function readUsage(value: unknown): SessionUsage | null {
  if (!isRecord(value)) return null
  const { prompts, tokens, cacheTokens, outputTokens } = value
  if (!isCount(prompts) || !isCount(tokens) || !isCount(cacheTokens) || !isCount(outputTokens)) {
    return null
  }
  if (cacheTokens + outputTokens > tokens) return null
  if (!isRecord(value.days)) return null

  const days: Record<string, { tokens: number; prompts: number }> = {}
  for (const [day, entry] of Object.entries(value.days)) {
    if (!isDayKey(day) || !isRecord(entry)) return null
    if (!isCount(entry.tokens) || !isCount(entry.prompts)) return null
    days[day] = { tokens: entry.tokens, prompts: entry.prompts }
  }
  return { prompts, tokens, cacheTokens, outputTokens, days }
}

function readSession(value: unknown): CachedSession | null {
  if (!isRecord(value)) return null
  const { revision, consumed, workspace } = value
  if (typeof revision !== 'string' || !isCount(consumed) || typeof workspace !== 'string') return null
  const size = value.size
  if (size !== undefined && size !== null && !isCount(size)) return null
  const usage = readUsage(value.usage)
  if (usage === null) return null
  return { revision, size: typeof size === 'number' ? size : null, consumed, usage, workspace }
}

/**
 * Read the last run's folds.
 *
 * @param path - cache file, or `null` to disable the cache.
 * @returns the folded sessions, or `null` when there is nothing usable.
 */
export function readCache(path: string | null): Map<string, CachedSession> | null {
  if (path === null) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
  if (!isRecord(parsed) || parsed.version !== USAGE_VERSION || !isRecord(parsed.sessions)) return null

  const values = new Map<string, CachedSession>()
  for (const [id, value] of Object.entries(parsed.sessions)) {
    if (id === '') return null
    const session = readSession(value)
    if (session === null) return null
    values.set(id, session)
  }
  return values.size > 0 ? values : null
}

/** Serialize a pass so an unchanged pass does not touch the disk. */
export function cacheBody(values: Iterable<readonly [string, CachedSession]>): string {
  const sessions: Record<string, CachedSession> = {}
  for (const [id, value] of values) sessions[id] = value
  const body: CacheFile = { version: USAGE_VERSION, sessions }
  return JSON.stringify(body)
}

/**
 * Write the cache through a temporary file, so a crash cannot leave half a
 * JSON document behind.
 *
 * @returns whether the write completed.
 */
export function writeCache(path: string | null, body: string): boolean {
  if (path === null) return false
  try {
    mkdirSync(dirname(path), { recursive: true })
    const temporary = `${path}.${process.pid}.tmp`
    writeFileSync(temporary, body)
    renameSync(temporary, path)
    return true
  } catch {
    return false
  }
}
