import { CleanupScope } from '../core/cleanup.ts'
import type { Disposer } from '../core/cleanup.ts'

export type SurfaceObserverListener = (records: readonly MutationRecord[]) => void

export interface SurfaceObserver {
  subscribe(listener: SurfaceObserverListener): Disposer
  dispose(): void
}

interface SharedObserver {
  readonly observer: SurfaceObserver
  leases: number
}

const shared = new WeakMap<Document, SharedObserver>()

/**
 * Host state attributes consumed by subscribers of the shared document stream.
 * Filtering in the browser observer avoids allocating MutationRecords or waking
 * subscribers on per-frame `style`, `class`, or plugin-owned `data-dsc-*` writes.
 */
const OBSERVED_ATTRIBUTES: readonly string[] = [
  'data-windows-titlebar',
  'data-fullscreen',
  'data-sidebar-collapsed',
  'data-sidebar-drawer',
  'data-dsc-sidebar-rail',
  'data-animating',
  'data-phase',
  'data-conversation-session',
  'data-streaming',
  'data-chat-running',
  'data-chat-turn',
  'data-state',
  'data-cordis-status',
  'aria-expanded',
  'aria-disabled',
  'hidden',
]

function create(document: Document, report: (error: unknown) => void): SurfaceObserver | null {
  const view = document.defaultView as (Window & typeof globalThis) | null
  const Observer = view?.MutationObserver ?? globalThis.MutationObserver
  if (typeof Observer !== 'function') return null

  const scope = new CleanupScope(report)
  const abort = new AbortController()
  const listeners = new Set<SurfaceObserverListener>()
  let pending = false
  let batch: MutationRecord[] = []
  let observer: MutationObserver

  const run = () => {
    pending = false
    if (abort.signal.aborted) return
    const records = batch
    batch = []
    for (const listener of [...listeners]) {
      try {
        listener(records)
      } catch (error) {
        report(error)
      }
    }
  }

  const schedule = () => {
    if (pending || abort.signal.aborted) return
    pending = true
    queueMicrotask(run)
  }

  try {
    observer = new Observer(records => {
      if (abort.signal.aborted) return
      batch.push(...records)
      schedule()
    })
    scope.add(() => observer.disconnect())
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...OBSERVED_ATTRIBUTES],
    })
  } catch (error) {
    report(error)
    scope.dispose()
    return null
  }

  return {
    subscribe(listener) {
      if (abort.signal.aborted) return () => {}
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    dispose() {
      abort.abort()
      listeners.clear()
      batch = []
      scope.dispose()
    },
  }
}

/**
 * Lease the one mutation stream for a document. Consumers filter the records
 * they need; the first lease constructs the observer and the last drops it.
 */
export function createSurfaceObserver(
  document: Document,
  report: (error: unknown) => void,
): SurfaceObserver | null {
  let entry = shared.get(document)
  if (entry === undefined) {
    const observer = create(document, report)
    if (observer === null) return null
    entry = { observer, leases: 0 }
    shared.set(document, entry)
  }

  const held = entry
  held.leases += 1
  const scope = new CleanupScope(report)
  const abort = new AbortController()
  scope.add(() => {
    held.leases -= 1
    if (held.leases > 0) return
    held.observer.dispose()
    shared.delete(document)
  })
  scope.add(() => abort.abort())

  return {
    subscribe(listener) {
      if (abort.signal.aborted) return () => {}
      return held.observer.subscribe(records => {
        try {
          listener(records)
        } catch (error) {
          report(error)
        }
      })
    },
    dispose() {
      scope.dispose()
    },
  }
}
