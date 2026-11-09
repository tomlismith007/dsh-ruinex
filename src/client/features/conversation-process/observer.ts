import type { Disposer } from '../../core/cleanup'

export type ObserverListener = (records: readonly MutationRecord[]) => void

export interface ProcessObserver {
  subscribe(listener: ObserverListener): Disposer
  dispose(): void
}

const ATTRIBUTES = ['aria-expanded', 'data-shimmer', 'data-group-expanded-mode', 'data-state', 'data-expanded']

/**
 * One transcript-level observer for both halves of the process feature.
 *
 * The group fold and the thinking rows read disjoint host attributes, but they
 * mount and unmount together. Two observers would each walk the same document
 * for the same reason; one observer with two subscribers keeps the feature's
 * scope to a single watch (NFR3). Each subscriber gets the records and applies
 * its own filter, so the summary nodes this feature writes cannot wake it again.
 */
export function createProcessObserver(
  document: Document,
  report: (error: unknown) => void,
): ProcessObserver | null {
  let released = false
  let pending = false
  let batch: MutationRecord[] = []
  const listeners = new Set<ObserverListener>()

  let observer: MutationObserver
  try {
    observer = new MutationObserver(records => {
      batch.push(...records)
      schedule()
    })
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ATTRIBUTES,
    })
  } catch (error) {
    report(error)
    return null
  }

  const run = () => {
    pending = false
    if (released) return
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
    if (pending || released) return
    pending = true
    queueMicrotask(run)
  }

  return {
    subscribe(listener) {
      if (released) return () => {}
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    dispose() {
      if (released) return
      released = true
      observer.disconnect()
      listeners.clear()
      batch = []
    },
  }
}
