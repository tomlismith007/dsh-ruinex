/**
 * The host half of the token heatmap: fold every stored session log into local
 * days and serve one snapshot on an authenticated exact route. The fold caches
 * one value per session and continues from the events it already consumed, so a
 * poll costs the new events only.
 */
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { PACKAGE_NAME } from '../../shared/constants.ts'
import { USAGE_PATH, USAGE_VERSION } from '../../shared/usage.ts'
import type { UsageSnapshot } from '../../shared/usage.ts'
import { cacheBody, readCache, writeCache } from './cache.ts'
import type { CachedSession } from './cache.ts'
import { EMPTY_SESSION_USAGE, foldEvents } from './fold.ts'
import type { UsageEvent } from './fold.ts'
import { buildSnapshot } from './snapshot.ts'
import type { SnapshotSession } from './snapshot.ts'

/** Sessions folded at once; a cold log parses on the host's thread pool. */
const FOLD_CONCURRENCY = 3

/** How long a failed fold stays out of the queue, ms. */
const RETRY_COOLDOWN_MS = 60_000

/** The listing row this service reads: a header, a revision and a size. */
interface StoredSession {
  readonly header?: { readonly id?: unknown; readonly cwd?: unknown }
  readonly revision?: unknown
  readonly sizeBytes?: unknown
}

/** One open read handle of `@deepseek-ai/dsh-session-persistence` (structural: the package is not installed here). */
interface SessionHandle {
  readonly inheritedEventCount?: unknown
  read(offset?: number, length?: number): Promise<{ readonly events?: readonly unknown[] }>
  close(): Promise<void>
}

/** The persistence service face this service needs. */
interface SessionPersistence {
  list(options?: { readonly signal?: AbortSignal }): Promise<readonly StoredSession[]>
  open(id: string, access: 'read'): Promise<SessionHandle>
}

/** The authenticated exact-route registry of `@deepseek-ai/dsh-client-connection`. */
interface RouteRegistry {
  register(route: {
    readonly path: string
    readonly methods: readonly string[]
    readonly requestBody: 'buffered' | 'streaming'
    readonly fetch: (request: Request) => Promise<Response>
  }): unknown
}

/** The Cordis context surface this module touches. */
interface HostContext {
  get(name: string): unknown
  inject(names: readonly string[], run: (context: HostContext) => void): unknown
  effect(run: () => unknown, label?: string): unknown
}

/** Sink for contained failures; the card never fails loudly. */
type Warn = (message: string, error?: unknown) => void

interface Candidate {
  readonly id: string
  readonly revision: string
  readonly size: number | null
  readonly workspace: string
}

function revisionOf(row: StoredSession): string {
  return typeof row.revision === 'string' ? row.revision : String(row.revision ?? '')
}

function sizeOf(row: StoredSession): number | null {
  return typeof row.sizeBytes === 'number' && Number.isFinite(row.sizeBytes) ? row.sizeBytes : null
}

/**
 * The workspace a session belongs to, as the card names it: the last folder of
 * the header's `cwd`. The header is the only place the folder survives; the
 * stored session's own id is opaque.
 */
function workspaceOf(row: StoredSession): string {
  const cwd = row.header?.cwd
  if (typeof cwd !== 'string') return ''
  const trimmed = cwd.replace(/[\\/]+$/, '')
  const cut = Math.max(trimmed.lastIndexOf('\\'), trimmed.lastIndexOf('/'))
  return (cut >= 0 ? trimmed.slice(cut + 1) : trimmed).trim()
}

/** The first `count` events the handle already handed this pass. */
function inheritedCount(handle: SessionHandle): number {
  const count = handle.inheritedEventCount
  return typeof count === 'number' && Number.isSafeInteger(count) && count > 0 ? count : 0
}

/**
 * Cross-session state: one folded value per stored session, plus the progress
 * counter the card uses to decide how fast to poll.
 */
class UsageAggregator {
  private readonly persistence: SessionPersistence
  private readonly warn: Warn
  private readonly cachePath: string | null
  private readonly values = new Map<string, CachedSession>()
  private readonly failures = new Map<string, number>()
  private snapshot: UsageSnapshot
  private pass: Promise<UsageSnapshot> | null = null
  private disposed = false
  private hydrated = false
  private published = false
  private lastCacheBody: string | null = null
  private cacheWarned = false

  constructor(persistence: SessionPersistence, warn: Warn, cachePath: string | null = null) {
    this.persistence = persistence
    this.warn = warn
    this.cachePath = cachePath
    this.snapshot = buildSnapshot([], { now: Date.now(), pending: 0 })

    const cached = readCache(cachePath)
    if (cached !== null) {
      for (const [id, value] of cached) this.values.set(id, value)
      this.hydrated = true
      this.snapshot = buildSnapshot(this.sessions(), { now: Date.now(), pending: 0 })
    }
  }

  /** The most recent snapshot; an empty one before the first pass. */
  get current(): UsageSnapshot {
    return this.snapshot
  }

  /**
   * Bring the snapshot up to date. Passes are serialized, so several polling
   * browsers share one fold.
   *
   * @returns the snapshot as of this pass.
   */
  refresh(): Promise<UsageSnapshot> {
    if (this.disposed) return Promise.resolve(this.snapshot)
    if (this.pass !== null) return Promise.resolve(this.snapshot)
    const run = this.collect().finally(() => {
      if (this.pass === run) this.pass = null
    })
    this.pass = run
    /* A hydrated snapshot is complete as of the cache, so it is not pending.
       A cold start has nothing to publish yet: mark it busy until the first
       pass publishes. Only this start writes the marker; later polls read the
       current snapshot. */
    if (this.hydrated || this.published) return Promise.resolve(this.snapshot)
    this.snapshot = { ...this.snapshot, pending: 1 }
    return Promise.resolve(this.snapshot)
  }

  private sessions(): SnapshotSession[] {
    return [...this.values.values()].map(value => ({ ...value.usage, workspace: value.workspace }))
  }

  /** Stop folding; in-flight reads settle but no longer publish. */
  dispose(): void {
    this.disposed = true
    this.values.clear()
    this.failures.clear()
  }

  private async collect(): Promise<UsageSnapshot> {
    let rows: readonly StoredSession[]
    try {
      rows = await this.persistence.list()
    } catch (error) {
      this.warn('session listing failed; the card keeps the last snapshot', error)
      return this.publish(0)
    }
    if (this.disposed) return this.snapshot

    /* A session that left the listing left the library: drop its numbers. A
       session that merely failed this pass keeps its last value. */
    const listed = new Set<string>()
    const candidates: Candidate[] = []
    for (const row of rows) {
      const id = row.header?.id
      if (typeof id !== 'string' || id === '') continue
      listed.add(id)
      const revision = revisionOf(row)
      const known = this.values.get(id)
      if (known !== undefined && known.revision === revision) continue
      candidates.push({ id, revision, size: sizeOf(row), workspace: workspaceOf(row) })
    }
    for (const id of [...this.values.keys()]) if (!listed.has(id)) this.values.delete(id)
    for (const id of [...this.failures.keys()]) if (!listed.has(id)) this.failures.delete(id)

    const queue: Candidate[] = []
    for (const candidate of candidates) {
      const failedAt = this.failures.get(candidate.id)
      if (failedAt !== undefined && Date.now() - failedAt < RETRY_COOLDOWN_MS) continue
      queue.push(candidate)
    }

    let remaining = queue.length
    const lanes = Math.min(FOLD_CONCURRENCY, queue.length)
    /* Each lane takes a stride of the queue, so a session folds once per pass. */
    const work = async (lane: number) => {
      for (let index = lane; index < queue.length; index += lanes) {
        const candidate = queue[index]
        if (candidate === undefined) continue
        if (this.disposed) return
        await this.fold(candidate)
        remaining -= 1
      }
    }
    await Promise.all(Array.from({ length: lanes }, (_, lane) => work(lane)))
    return this.publish(remaining)
  }

  /** Fold one session from the events this service has not consumed yet. */
  private async fold(candidate: Candidate): Promise<void> {
    const known = this.values.get(candidate.id)
    let handle: SessionHandle | null = null
    try {
      handle = await this.persistence.open(candidate.id, 'read')
      if (this.disposed) return
      const seed = inheritedCount(handle)
      let consumed = Math.max(known?.consumed ?? 0, seed)
      let usage = known?.usage ?? EMPTY_SESSION_USAGE
      let events = toEvents((await handle.read(consumed)).events)
      /* A log that was rewritten can sit behind the cached offset: refold it. */
      if (events.length === 0 && known !== undefined && consumed > seed) {
        consumed = seed
        usage = EMPTY_SESSION_USAGE
        events = toEvents((await handle.read(seed)).events)
      }
      if (events.length === 0) {
        this.values.set(candidate.id, {
          revision: candidate.revision,
          consumed,
          usage,
          workspace: candidate.workspace,
        })
        this.failures.delete(candidate.id)
        return
      }
      const next = foldEvents(usage, events)
      this.values.set(candidate.id, {
        revision: candidate.revision,
        consumed: consumed + events.length,
        usage: next,
        workspace: candidate.workspace,
      })
      this.failures.delete(candidate.id)
    } catch (error) {
      this.failures.set(candidate.id, Date.now())
      this.warn(`fold failed for session ${candidate.id}`, error)
    } finally {
      if (handle !== null) {
        try {
          await handle.close()
        } catch {
          /* A read handle that fails to close frees itself with its backend. */
        }
      }
    }
  }

  private publish(pending: number): UsageSnapshot {
    if (this.disposed) return this.snapshot
    const now = Date.now()
    this.snapshot = buildSnapshot(this.sessions(), { now, pending })
    this.published = true
    this.saveCache()
    return this.snapshot
  }

  private saveCache(): void {
    if (this.cachePath === null) return
    const body = cacheBody(this.values)
    if (body === this.lastCacheBody) return
    this.lastCacheBody = body
    if (!writeCache(this.cachePath, body) && !this.cacheWarned) {
      this.cacheWarned = true
      this.warn('usage cache write failed; the next start will refold')
    }
  }
}

/** Keep only the events the fold can read. */
function toEvents(events: readonly unknown[] | undefined): readonly UsageEvent[] {
  if (events === undefined) return []
  const usable: UsageEvent[] = []
  for (const event of events) {
    if (typeof event !== 'object' || event === null) continue
    const { seq, time, type } = event as { seq?: unknown; time?: unknown; type?: unknown }
    if (typeof seq !== 'number' || typeof time !== 'number' || typeof type !== 'string') continue
    usable.push(event as UsageEvent)
  }
  return usable
}

/** Expand a leading `~` against the OS home, as the host's path rules do. */
function expandHome(value: string, home: string): string {
  if (value === '~') return home
  if (value.startsWith('~/') || value.startsWith('~\\')) return join(home, value.slice(2))
  return value
}

/**
 * Where the fold cache lives.
 *
 * The harness home resolves as `$DSH_HOME`, then `~/.dsh` — the precedence
 * `@deepseek-ai/dsh-home-paths` applies. It must not require the variable: the
 * Desktop host spawns its Node child with the Electron environment and never
 * exports `DSH_HOME` (only the shell tool injects it, for model commands), so
 * requiring it would leave the cache disabled in exactly the deployment that
 * pays the cold fold after every restart.
 *
 * @param env - environment to read; tests pass a literal.
 * @param home - OS home directory.
 * @returns the absolute cache file path.
 */
export function resolveUsageCachePath(
  env: Readonly<Record<string, string | undefined>> = process.env,
  home: string = homedir(),
): string {
  const configured = env.DSH_HOME
  const root =
    typeof configured === 'string' && configured.trim().length > 0
      ? resolve(expandHome(configured.trim(), home))
      : join(home, '.dsh')
  return join(root, 'cache', 'dsh-deepclaude', `usage-v${USAGE_VERSION}.json`)
}

export interface UsageMountOptions {
  /** Override the cache file; `null` disables it. */
  readonly cachePath?: string | null
}

/**
 * Mount the route once the persistence backend and the connection carrier
 * exist. Either may be absent in a deployment, and then the card simply never
 * learns a number.
 *
 * @param ctx - the host plugin context.
 * @param options - test seam for the fold cache.
 */
export function mountUsage(ctx: HostContext, options: UsageMountOptions = {}): void {
  ctx.inject(['sessionPersistence', 'connection'], injected => {
    const persistence = injected.get('sessionPersistence') as SessionPersistence | undefined
    const routes = (injected.get('connection') as { fetch?: RouteRegistry } | undefined)?.fetch
    if (persistence === undefined || routes === undefined) return

    const warn: Warn = (message, error) => {
      try {
        console.warn(`${PACKAGE_NAME}: usage: ${message}`, error)
      } catch {
        /* Logging must never throw. */
      }
    }
    const cachePath = options.cachePath === undefined ? resolveUsageCachePath() : options.cachePath
    const aggregator = new UsageAggregator(persistence, warn, cachePath)

    ctx.effect(() => {
      const release = routes.register({
        path: USAGE_PATH,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: async () => {
          const snapshot = await aggregator.refresh()
          return new Response(JSON.stringify(snapshot), {
            headers: {
              'content-type': 'application/json; charset=utf-8',
              'cache-control': 'no-store',
            },
          })
        },
      })
      return () => {
        if (typeof release === 'function') void (release as () => unknown)()
      }
    }, 'usage: snapshot route')

    ctx.effect(() => () => aggregator.dispose(), 'usage: aggregation')
  })
}

/** The wire version this build serves; the card refuses anything else. */
export const USAGE_SERVED_VERSION = USAGE_VERSION
