import type { Disposer } from '../../core/cleanup.ts'
import { frameScheduler } from '../../compat/frame.ts'
import { createSurfaceObserver } from '../../compat/surface-observer.ts'

const CARD = '[data-composer-card]'
const SIDEBAR_CHAT = '[data-sidebar-chat]'
const SCROLL = '[class*="_scroll"]'
const ROW = '[class*="_row"]'
const TOOLS = '[class*="_tools"]'
const TRAILING = '[class*="_trailing"]'
const DOCK = '[data-composer-dock]'
const ATTACHMENTS_SLOT = '[data-slot="conversation.input.attachments"]'
const RAIL = '[class*="_rail"]'
const ATTACHMENT_CONTENT = 'img, button, [class*="_imageItem"], [class*="_thumbnail"], [class*="_item"], [class*="_card"], [class*="_file"]'

const COMPOSER_ROOT_ATTR = 'data-dsc-composer-root'
const HAS_ATTACHMENTS_ATTR = 'data-dsc-has-attachments'
const ATTACHMENT_RAIL_ATTR = 'data-dsc-attachment-rail'
const DOCK_CONTEXT_ATTR = 'data-dsc-dock-context'
const DOCK_ITEM_ATTR = 'data-dsc-dock-item'
const DOCK_OVERFLOW_ATTR = 'data-dsc-dock-overflow'
const DOCK_EMPTY_ATTR = 'data-dsc-dock-empty'

interface LayoutNodes {
  readonly root: HTMLElement | null
  readonly card: HTMLElement | null
  readonly attachmentRail: HTMLElement | null
  readonly row: HTMLElement | null
  readonly tools: HTMLElement | null
  readonly trailing: HTMLElement | null
  readonly dock: HTMLElement | null
  readonly context: HTMLElement | null
}

function isDisplayContents(element: HTMLElement, view: Window): boolean {
  if (element.style.display === 'contents') return true
  return view.getComputedStyle(element).display === 'contents'
}

function isIgnoredNode(element: HTMLElement): boolean {
  if (element.hidden) return true
  const tag = element.tagName
  return tag === 'INPUT' || tag === 'STYLE' || tag === 'SCRIPT'
}

function hasAttachmentContent(element: HTMLElement): boolean {
  if (isIgnoredNode(element)) return false
  if (element.querySelector(ATTACHMENT_CONTENT) !== null) return true
  for (const child of Array.from(element.children) as HTMLElement[]) {
    if (!isIgnoredNode(child)) return true
  }
  return (element.textContent ?? '').trim().length > 0
}

function firstGridBoxInside(container: HTMLElement, view: Window): HTMLElement | null {
  for (const child of Array.from(container.children) as HTMLElement[]) {
    if (isIgnoredNode(child)) continue
    if (isDisplayContents(child, view)) {
      const nested = firstGridBoxInside(child, view)
      if (nested !== null) return nested
      continue
    }
    if (hasAttachmentContent(child)) return child
  }
  return null
}

function promoteToCardGridItem(card: HTMLElement, candidate: HTMLElement, view: Window): HTMLElement {
  let current: HTMLElement = candidate
  while (current.parentElement !== null && current.parentElement !== card) {
    const parent = current.parentElement
    if (isDisplayContents(parent, view)) {
      current = parent
      continue
    }
    if (parent.querySelector(`${SCROLL}, ${ROW}`) !== null) break
    current = parent
  }
  return isDisplayContents(current, view) ? candidate : current
}

function findAttachmentRail(card: HTMLElement | null, view: Window): HTMLElement | null {
  if (card === null) return null
  const slot = card.querySelector<HTMLElement>(ATTACHMENTS_SLOT)
  if (slot !== null) {
    const candidate = isDisplayContents(slot, view)
      ? firstGridBoxInside(slot, view)
      : (hasAttachmentContent(slot) ? slot : null)
    if (candidate !== null) return promoteToCardGridItem(card, candidate, view)
  }

  for (const child of Array.from(card.children) as HTMLElement[]) {
    if (child.matches(`${SCROLL}, ${ROW}`)) break
    if (child.matches(RAIL) && hasAttachmentContent(child)) return child
  }
  return null
}

function findPrimaryCard(document: Document): HTMLElement | null {
  const cards = Array.from(document.querySelectorAll<HTMLElement>(CARD))
  for (const card of cards) {
    if (card.closest(SIDEBAR_CHAT) === null) return card
  }
  return cards[0] ?? null
}

function contextOwner(dock: HTMLElement | null): HTMLElement | null {
  if (dock === null) return null
  for (const child of Array.from(dock.children) as HTMLElement[]) {
    if (child.matches('[data-slot="conversation.input.context"], [data-dsc-context-host]')) return child
    if (child.querySelector('.dsc-context-ring, button[class*="_trigger"]') !== null) return child
  }
  return null
}

function collectStatItems(
  container: HTMLElement,
  context: HTMLElement | null,
  view: Window,
  out: HTMLElement[],
): void {
  for (const child of Array.from(container.children) as HTMLElement[]) {
    if (child === context || isIgnoredNode(child)) continue
    if (isDisplayContents(child, view)) {
      collectStatItems(child, context, view, out)
      continue
    }
    out.push(child)
  }
}

function findNodes(document: Document, view: Window): LayoutNodes {
  const card = findPrimaryCard(document)
  const root = card?.parentElement ?? null
  const row = card?.querySelector<HTMLElement>(`:scope > ${ROW}`) ?? null
  const dock = root?.querySelector<HTMLElement>(DOCK) ?? document.querySelector<HTMLElement>(DOCK)
  return {
    root,
    card,
    attachmentRail: findAttachmentRail(card, view),
    row,
    tools: row?.querySelector<HTMLElement>(TOOLS) ?? null,
    trailing: row?.querySelector<HTMLElement>(TRAILING) ?? null,
    dock,
    context: contextOwner(dock),
  }
}

function px(value: number): string {
  return `${Math.round(value * 10) / 10}px`
}

function setPropIfChanged(el: HTMLElement, prop: string, value: string): void {
  if (el.style.getPropertyValue(prop) !== value) el.style.setProperty(prop, value)
}

function removePropIfPresent(el: HTMLElement, prop: string): void {
  if (el.style.getPropertyValue(prop) !== '') el.style.removeProperty(prop)
}

/**
 * Reserve the composer row's seats from measured boxes and stamp lightweight
 * attribute anchors so `composer.ts` stays out of Blink's universal/:has()
 * selector bucket, merges any host attachment rail wrapper seamlessly, and
 * locks the telemetry dock to the card's exact horizontal bounds.
 *
 * Scopes its MutationObserver to the composer root rather than `document.body`.
 */
export function mountComposerLayout(document: Document): Disposer {
  const view = document.defaultView
  if (view === null) return () => {}

  let stopped = false
  let resize: ResizeObserver | null = null
  const watched = new Set<Element>()
  let nodes: LayoutNodes = findNodes(document, view)
  let stampedRoot: HTMLElement | null = null
  let stampedCard: HTMLElement | null = null
  let stampedRail: HTMLElement | null = null
  let stampedDock: HTMLElement | null = null
  const stampedDockItems = new Set<HTMLElement>()
  const overflowedItems = new Set<HTMLElement>()
  const statWidths = new WeakMap<HTMLElement, number>()
  let stampedDockContext: HTMLElement | null = null
  let observedRoot: HTMLElement | null = null

  const clearRootState = (root: HTMLElement) => {
    root.removeAttribute(COMPOSER_ROOT_ATTR)
    root.removeAttribute('data-dsc-layout-ready')
    root.removeAttribute('data-dsc-context-seat')
    root.style.removeProperty('--dsc-dock-left')
    root.style.removeProperty('--dsc-dock-width')
    root.style.removeProperty('--dsc-dock-transform')
    root.style.removeProperty('--dsc-stats-left')
    root.style.removeProperty('--dsc-dock-right')
  }

  const clearAnchors = () => {
    if (stampedRoot !== null) {
      clearRootState(stampedRoot)
      stampedRoot = null
    }
    if (stampedCard !== null) {
      stampedCard.removeAttribute(HAS_ATTACHMENTS_ATTR)
      stampedCard = null
    }
    if (stampedRail !== null) {
      stampedRail.removeAttribute(ATTACHMENT_RAIL_ATTR)
      stampedRail = null
    }
    if (stampedDock !== null) {
      stampedDock.removeAttribute(DOCK_EMPTY_ATTR)
      stampedDock = null
    }
    if (stampedDockContext !== null) {
      stampedDockContext.removeAttribute(DOCK_CONTEXT_ATTR)
      stampedDockContext = null
    }
    for (const item of stampedDockItems) item.removeAttribute(DOCK_ITEM_ATTR)
    stampedDockItems.clear()
    for (const item of overflowedItems) item.removeAttribute(DOCK_OVERFLOW_ATTR)
    overflowedItems.clear()
  }

  const syncAnchors = (next: LayoutNodes) => {
    if (stampedRoot !== null && stampedRoot !== next.root) {
      clearRootState(stampedRoot)
    }
    stampedRoot = next.root
    if (stampedRoot !== null && !stampedRoot.hasAttribute(COMPOSER_ROOT_ATTR)) {
      stampedRoot.setAttribute(COMPOSER_ROOT_ATTR, '')
    }

    const hasAttachments = next.card !== null && next.attachmentRail !== null
    if (stampedCard !== null && (stampedCard !== next.card || !hasAttachments)) {
      stampedCard.removeAttribute(HAS_ATTACHMENTS_ATTR)
      stampedCard = null
    }
    if (hasAttachments && next.card !== null) {
      stampedCard = next.card
      if (!stampedCard.hasAttribute(HAS_ATTACHMENTS_ATTR)) {
        stampedCard.setAttribute(HAS_ATTACHMENTS_ATTR, 'true')
      }
    }

    if (stampedRail !== null && stampedRail !== next.attachmentRail) {
      stampedRail.removeAttribute(ATTACHMENT_RAIL_ATTR)
    }
    stampedRail = next.attachmentRail
    if (stampedRail !== null && !stampedRail.hasAttribute(ATTACHMENT_RAIL_ATTR)) {
      stampedRail.setAttribute(ATTACHMENT_RAIL_ATTR, 'true')
    }

    if (stampedDock !== null && stampedDock !== next.dock) {
      stampedDock.removeAttribute(DOCK_EMPTY_ATTR)
    }
    stampedDock = next.dock

    if (stampedDockContext !== null && stampedDockContext !== next.context) {
      stampedDockContext.removeAttribute(DOCK_CONTEXT_ATTR)
    }
    stampedDockContext = next.context
    if (stampedDockContext !== null && !stampedDockContext.hasAttribute(DOCK_CONTEXT_ATTR)) {
      stampedDockContext.setAttribute(DOCK_CONTEXT_ATTR, '')
    }

    const nextItems = new Set<HTMLElement>()
    if (next.dock !== null) {
      for (const child of Array.from(next.dock.children) as HTMLElement[]) {
        if (child === next.context) continue
        nextItems.add(child)
      }
    }
    for (const prev of stampedDockItems) {
      if (nextItems.has(prev)) continue
      prev.removeAttribute(DOCK_ITEM_ATTR)
      stampedDockItems.delete(prev)
    }
    for (const item of nextItems) {
      if (!item.hasAttribute(DOCK_ITEM_ATTR)) item.setAttribute(DOCK_ITEM_ATTR, '')
      stampedDockItems.add(item)
    }
  }

  const syncResizeObservers = (next: LayoutNodes) => {
    if (resize === null) return
    const boxes = [next.root, next.card, next.row, next.tools, next.trailing, next.dock].filter(
      (node): node is HTMLElement => node !== null,
    )
    for (const node of watched) {
      if (boxes.some(box => box === node)) continue
      resize.unobserve(node)
      watched.delete(node)
    }
    for (const node of boxes) {
      if (watched.has(node)) continue
      resize.observe(node)
      watched.add(node)
    }
  }

  const Observer = view.MutationObserver
  const localObserver = Observer === undefined
    ? null
    : new Observer(records => {
        if (records.length > 0) schedule()
      })

  const syncLocalObserver = (root: HTMLElement | null) => {
    if (localObserver === null || root === observedRoot) return
    localObserver.disconnect()
    observedRoot = root
    if (root !== null) {
      localObserver.observe(root, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['class', 'data-model-compact'],
      })
    }
  }

  const syncDockOverflow = (
    dock: HTMLElement | null,
    context: HTMLElement | null,
    cardWidth: number,
    rawStatsLeft: number,
    rawDockRight: number,
  ) => {
    const activeItems: HTMLElement[] = []
    if (dock !== null) collectStatItems(dock, context, view, activeItems)
    const activeSet = new Set(activeItems)
    for (const prev of [...overflowedItems]) {
      if (!activeSet.has(prev)) {
        prev.removeAttribute(DOCK_OVERFLOW_ATTR)
        overflowedItems.delete(prev)
      }
    }
    if (dock === null) return

    const lane = cardWidth - rawStatsLeft - rawDockRight
    const dockGap = Number.parseFloat(view.getComputedStyle(dock).columnGap) || 10
    let used = 0
    let visibleCount = 0
    let overflowed = false

    for (const item of activeItems) {
      if (!item.hasAttribute(DOCK_OVERFLOW_ATTR)) {
        const w = item.getBoundingClientRect().width
        if (w > 0) statWidths.set(item, Math.ceil(w))
      }
      const w = statWidths.get(item) ?? 0
      const fits = !overflowed && (
        cardWidth <= 0
          ? true
          : w === 0
            ? lane > 0
            : (visibleCount === 0 ? w : used + dockGap + w) <= lane
      )
      if (fits) {
        if (w > 0) used = visibleCount === 0 ? w : used + dockGap + w
        visibleCount += 1
        if (item.hasAttribute(DOCK_OVERFLOW_ATTR)) {
          item.removeAttribute(DOCK_OVERFLOW_ATTR)
          overflowedItems.delete(item)
        }
      } else {
        overflowed = true
        if (!item.hasAttribute(DOCK_OVERFLOW_ATTR)) {
          item.setAttribute(DOCK_OVERFLOW_ATTR, 'true')
        }
        overflowedItems.add(item)
      }
    }

    const empty = cardWidth > 0 && (lane <= 0 || (activeItems.length > 0 && visibleCount === 0))
    if (dock.hasAttribute(DOCK_EMPTY_ATTR) !== empty) {
      dock.toggleAttribute(DOCK_EMPTY_ATTR, empty)
    }
  }

  const measure = () => {
    if (stopped) return
    nodes = findNodes(document, view)
    const { root, card, row, tools, trailing, dock, context } = nodes
    syncAnchors(nodes)
    syncResizeObservers(nodes)
    syncLocalObserver(root)
    if (root === null || card === null || row === null || trailing === null) return

    const hasContext = context !== null
    const ready = root.hasAttribute('data-dsc-layout-ready')
    const contextSeat = root.hasAttribute('data-dsc-context-seat')
    if (!ready) root.setAttribute('data-dsc-layout-ready', 'true')
    if (contextSeat !== hasContext) root.toggleAttribute('data-dsc-context-seat', hasContext)

    const rootBox = root.getBoundingClientRect()
    const cardBox = card.getBoundingClientRect()
    const toolsBox = tools?.getBoundingClientRect()
    const trailingBox = trailing.getBoundingClientRect()
    const rowStyle = view.getComputedStyle(row)
    const gap = Number.parseFloat(rowStyle.columnGap) || 6

    const hasCardBox = cardBox.width > 0
    if (hasCardBox && rootBox.width > 0) {
      setPropIfChanged(root, '--dsc-dock-left', px(cardBox.left - rootBox.left))
      setPropIfChanged(root, '--dsc-dock-width', px(cardBox.width))
      setPropIfChanged(root, '--dsc-dock-transform', 'none')
    } else if (hasCardBox) {
      removePropIfPresent(root, '--dsc-dock-left')
      setPropIfChanged(root, '--dsc-dock-width', px(cardBox.width))
      removePropIfPresent(root, '--dsc-dock-transform')
    } else {
      removePropIfPresent(root, '--dsc-dock-left')
      removePropIfPresent(root, '--dsc-dock-width')
      removePropIfPresent(root, '--dsc-dock-transform')
    }

    const rawStatsLeft = Math.max(4, (toolsBox?.right ?? cardBox.left) - cardBox.left + gap)
    const rawDockRight = Math.max(4, cardBox.right - trailingBox.left + gap)
    const statsLeft = hasCardBox ? Math.min(rawStatsLeft, cardBox.width) : rawStatsLeft
    const dockRight = hasCardBox ? Math.min(rawDockRight, Math.max(0, cardBox.width - statsLeft)) : rawDockRight

    setPropIfChanged(root, '--dsc-stats-left', px(statsLeft))
    setPropIfChanged(root, '--dsc-dock-right', px(dockRight))

    syncDockOverflow(dock, context, cardBox.width, rawStatsLeft, rawDockRight)
  }

  const frames = frameScheduler(measure, view, 0)
  const schedule = () => {
    if (stopped) return
    frames.schedule()
  }

  const fonts = (document as Document & {
    fonts?: {
      addEventListener?: (type: string, listener: () => void) => void
      removeEventListener?: (type: string, listener: () => void) => void
    }
  }).fonts
  fonts?.addEventListener?.('loadingdone', schedule)

  // Use the shared SurfaceObserver only for composer mount/remount detection
  // (when no local root is attached yet).
  const surface = createSurfaceObserver(document, () => {})
  const unsubscribeSurface = surface?.subscribe(records => {
    let composerChanged = false
    for (const record of records) {
      if (record.type !== 'childList') continue
      if (observedRoot === null || !observedRoot.isConnected) {
        composerChanged = true
        continue
      }
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue
        if (node.matches(CARD) || node.querySelector(CARD) !== null) {
          composerChanged = true
          break
        }
      }
    }
    if (composerChanged) schedule()
  })

  const Resize = view.ResizeObserver
  if (Resize !== undefined) resize = new Resize(() => schedule())
  syncAnchors(nodes)
  syncResizeObservers(nodes)
  syncLocalObserver(nodes.root)
  measure()

  return () => {
    if (stopped) return
    stopped = true
    frames.cancel()
    fonts?.removeEventListener?.('loadingdone', schedule)
    unsubscribeSurface?.()
    surface?.dispose()
    localObserver?.disconnect()
    observedRoot = null
    resize?.disconnect()
    resize = null
    watched.clear()
    clearAnchors()
  }
}
