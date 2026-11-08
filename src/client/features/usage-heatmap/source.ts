/**
 * The card's only data path: one poll of the host's usage route.
 *
 * The host folds the logs itself, so the browser asks for the snapshot on a
 * cadence rather than subscribing to events: fast while sessions are still
 * being folded, slow while nothing changes, and never while the card is off the
 * page or the document is hidden.
 */
import { readUsageSnapshot, sameUsageSnapshot, USAGE_PATH } from '../../../shared/usage.ts'
import type { UsageSnapshot } from '../../../shared/usage.ts'
import type { Disposer } from '../../core/cleanup.ts'

/** Poll cadence while the host still reports sessions waiting for a fold, ms. */
const PENDING_INTERVAL_MS = 1_500

/** Poll cadence once every session is folded, ms. */
const IDLE_INTERVAL_MS = 30_000

/** First retry after a failed request, ms. */
const RETRY_INTERVAL_MS = 1_500

/** Retry ceiling while the host stays unavailable, ms. */
const MAX_RETRY_INTERVAL_MS = 15_000

export interface UsageSourceOptions {
  /** Request implementation; the page's own `fetch` unless a test injects one. */
  readonly fetch?: (input: string, init: RequestInit) => Promise<Response>
  /** Document whose visibility pauses the polling. */
  readonly document?: Document
  /** Route this build reads; the host registers {@link USAGE_PATH}. */
  readonly path?: string
  /** Sink for a contained request failure. */
  readonly report?: (message: string, error: unknown) => void
}

export interface UsageSource {
  /** The most recent accepted snapshot, or null before the first answer. */
  current(): UsageSnapshot | null
  subscribe(listener: () => void): Disposer
  /** Start or stop polling; the card calls this when it enters or leaves the page. */
  setActive(active: boolean): void
  dispose(): void
}

/**
 * Create the poller.
 *
 * @param options - request implementation and the document to watch.
 * @returns the source the card subscribes to.
 */
export function createUsageSource(options: UsageSourceOptions = {}): UsageSource {
  const document = options.document
  const path = options.path ?? USAGE_PATH
  const request = options.fetch ?? (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null)
  const report = options.report ?? (() => {})
  const listeners = new Set<() => void>()

  let snapshot: UsageSnapshot | null = null
  let active = false
  let stopped = false
  let failure = false
  /** Consecutive failed requests, used for the retry backoff. */
  let retries = 0
  /** The last failure reported, so a host without the route is reported once. */
  let reported: string | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let controller: AbortController | null = null

  const clear = () => {
    if (timer === null) return
    clearTimeout(timer)
    timer = null
  }

  const notify = () => {
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch (error) {
        report('usage: listener failed', error)
      }
    }
  }

  const delay = () => {
    if (failure) {
      const step = Math.min(Math.max(retries - 1, 0), 4)
      return Math.min(RETRY_INTERVAL_MS * 2 ** step, MAX_RETRY_INTERVAL_MS)
    }
    if (snapshot !== null && snapshot.pending > 0) return PENDING_INTERVAL_MS
    return IDLE_INTERVAL_MS
  }

  const schedule = () => {
    if (stopped || !active || document?.hidden === true) return
    clear()
    timer = setTimeout(() => {
      timer = null
      void poll()
    }, delay())
  }

  async function poll(): Promise<void> {
    if (stopped || !active) return
    /* A hidden page keeps its last answer and makes no request; becoming
       visible polls again. */
    if (document?.hidden === true) return
    if (request === null) {
      schedule()
      return
    }
    controller?.abort()
    const abort = new AbortController()
    controller = abort
    try {
      const response = await request(path, {
        headers: { accept: 'application/json' },
        credentials: 'same-origin',
        signal: abort.signal,
      })
      if (!response.ok) throw new Error(`usage route answered ${response.status}`)
      const next = readUsageSnapshot(await response.json())
      if (next === null) throw new Error('usage route body is not a snapshot this build reads')
      failure = false
      retries = 0
      reported = null
      if (!sameUsageSnapshot(snapshot, next)) {
        snapshot = next
        notify()
      }
    } catch (error) {
      if (abort.signal.aborted || stopped) return
      failure = true
      retries += 1
      /* The card stays hidden either way; a host whose half is not mounted
         answers 404 on every poll, so the same failure is reported once. */
      const message = error instanceof Error ? error.message : String(error)
      if (message !== reported) {
        reported = message
        report('usage: snapshot request failed', error)
      }
      /* A mounted card does not outlive its source: the seat adapter sees the
         null snapshot and unmounts it. A retry may mount a fresh card. */
      if (snapshot !== null) {
        snapshot = null
        notify()
      }
    } finally {
      if (controller === abort) controller = null
      schedule()
    }
  }

  const onVisibility = () => {
    if (document?.hidden !== false) return
    clear()
    void poll()
  }

  document?.addEventListener('visibilitychange', onVisibility)

  return {
    current: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setActive(next) {
      if (stopped || active === next) return
      active = next
      if (!next) {
        clear()
        controller?.abort()
        controller = null
        return
      }
      void poll()
    },
    dispose() {
      if (stopped) return
      stopped = true
      clear()
      controller?.abort()
      controller = null
      listeners.clear()
      document?.removeEventListener('visibilitychange', onVisibility)
    },
  }
}
