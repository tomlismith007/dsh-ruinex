import type { Disposer } from './cleanup.ts'

export interface PersistentMountOptions {
  /** Hide the host's native children while the theme element is mounted. */
  readonly hideNative?: boolean
  /** Preferred neighbor: keep the theme element directly after this node. */
  readonly after?: () => Element | null
}

interface MountRegistry {
  readonly entries: Set<() => void>
  readonly view: Window | null
  observer: MutationObserver | null
}

const registries = new WeakMap<Document, MountRegistry>()

function flush(registry: MountRegistry) {
  for (const ensure of [...registry.entries]) {
    try {
      ensure()
    } catch {
      // A host re-render must not tear down the remaining mounts.
    }
  }
}

function registryFor(document: Document): MountRegistry {
  const existing = registries.get(document)
  if (existing !== undefined) return existing
  const registry: MountRegistry = { entries: new Set(), view: document.defaultView, observer: null }
  registries.set(document, registry)
  return registry
}

function connect(document: Document, registry: MountRegistry) {
  if (registry.observer !== null) return
  const view = registry.view as (Window & typeof globalThis) | null
  const Observer = view?.MutationObserver
  if (Observer === undefined || document.body === null) return
  const observer = new Observer(() => flush(registry))
  registry.observer = observer
  observer.observe(document.body, { childList: true, subtree: true })
}

function disconnect(document: Document, registry: MountRegistry) {
  if (registry.entries.size > 0) return
  registry.observer?.disconnect()
  registry.observer = null
  registries.delete(document)
}

/**
 * Keep a theme-owned element in a host slot across host re-renders. All mounts
 * for one document share a single observer; it disconnects after the last mount.
 */
export function persistMount(
  _region: HTMLElement | null,
  resolveHost: () => HTMLElement | null,
  element: HTMLElement,
  options: PersistentMountOptions = {},
): Disposer {
  const document = element.ownerDocument
  const registry = registryFor(document)
  const hidden = new Map<HTMLElement, boolean>()

  const ensure = () => {
    const host = resolveHost()
    if (host === null) return
    if (options.hideNative === true) {
      for (const child of host.children) {
        if (child === element) continue
        const native = child as HTMLElement
        if (!hidden.has(native)) hidden.set(native, native.hidden === true)
        native.hidden = true
      }
    }
    const after = options.after?.() ?? null
    if (after !== null && after.isConnected) {
      if (element.previousElementSibling !== after) after.after(element)
      return
    }
    if (element.parentElement !== host) host.append(element)
  }

  registry.entries.add(ensure)
  connect(document, registry)
  ensure()

  let released = false
  return () => {
    if (released) return
    released = true
    registry.entries.delete(ensure)
    element.remove()
    for (const [native, wasHidden] of hidden) native.hidden = wasHidden
    hidden.clear()
    disconnect(document, registry)
  }
}
