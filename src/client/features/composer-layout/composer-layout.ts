import type { Disposer } from '../../core/cleanup.ts'
import { frameScheduler } from '../../compat/frame.ts'
import { createSurfaceObserver } from '../../compat/surface-observer.ts'

const CARD = '[data-composer-card]'
const ROW = '[class*="_row"]'
const TOOLS = '[class*="_tools"]'
const TRAILING = '[class*="_trailing"]'
const DOCK = '[data-composer-dock]'
const FRAME = '[data-slot="root"] > div'

const COMPOSER_ROOT_ATTR = 'data-dsc-composer-root'
const DOCK_CONTEXT_ATTR = 'data-dsc-dock-context'
const DOCK_ITEM_ATTR = 'data-dsc-dock-item'
const ANIMATION_SETTLE_SAFETY_MS = 420

interface LayoutNodes {
  readonly root: HTMLElement | null
  readonly card: HTMLElement | null
  readonly row: HTMLElement | null
  readonly tools: HTMLElement | null
  readonly trailing: HTMLElement | null
  readonly dock: HTMLElement | null
  readonly context: HTMLElement | null
}

function contextOwner(dock: HTMLElement | null): HTMLElement | null {
  if (dock === null) return null
  for (const child of Array.from(dock.children) as HTMLElement[]) {
    if (child.matches('[data-slot="conversation.input.context"], [data-dsc-context-host]')) return child
    if (child.querySelector('.dsc-context-ring, button[class*="_trigger"]') !== null) return child
  }
  return null
}

function findNodes(document: Document): LayoutNodes {
  const card = document.querySelector<HTMLElement>(CARD)
  const root = card?.parentElement ?? null
  const row = card?.querySelector<HTMLElement>(`:scope > ${ROW}`) ?? null
  const dock = root?.querySelector<HTMLElement>(DOCK) ?? document.querySelector<HTMLElement>(DOCK)
  return {
    root,
    card,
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

/**
 * Reserve the composer row's seats from measured boxes and stamp lightweight
 * attribute anchors so `composer.ts` stays out of Blink's universal/:has()
 * selector bucket.
 *
 * Scopes its MutationObserver to the composer root rather than `document.body`,
 * and suspends geometry passes while the host AppFrame animates its grid tracks
 * (`data-animating`), settling once on `transitionend` / removal so sidebar and
 * right-panel toggles never incur per-frame forced synchronous layouts.
 */
export function mountComposerLayout(document: Document): Disposer {
  const view = document.defaultView
  if (view === null) return () => {}

  let stopped = false
  let resize: ResizeObserver | null = null
  const watched = new Set<Element>()
  let nodes: LayoutNodes = findNodes(document)
  let stampedRoot: HTMLElement | null = null
  const stampedDockItems = new Set<HTMLElement>()
  let stampedDockContext: HTMLElement | null = null
  let observedRoot: HTMLElement | null = null
  let animatingFrame: HTMLElement | null = null
  let animationTimer: ReturnType<typeof setTimeout> | null = null
  let pendingAfterAnimation = false

  const frameOf = (): HTMLElement | null => document.querySelector<HTMLElement>(FRAME)
  const isAnimating = (frame: HTMLElement | null = frameOf()): boolean => frame?.hasAttribute('data-animating') === true

  const clearAnchors = () => {
    if (stampedRoot !== null) {
      stampedRoot.removeAttribute(COMPOSER_ROOT_ATTR)
      stampedRoot.removeAttribute('data-dsc-layout-ready')
      stampedRoot.removeAttribute('data-dsc-context-seat')
      stampedRoot.style.removeProperty('--dsc-stats-left')
      stampedRoot.style.removeProperty('--dsc-dock-right')
      stampedRoot = null
    }
    if (stampedDockContext !== null) {
      stampedDockContext.removeAttribute(DOCK_CONTEXT_ATTR)
      stampedDockContext = null
    }
    for (const item of stampedDockItems) item.removeAttribute(DOCK_ITEM_ATTR)
    stampedDockItems.clear()
  }

  const syncAnchors = (next: LayoutNodes) => {
    if (stampedRoot !== null && stampedRoot !== next.root) {
      stampedRoot.removeAttribute(COMPOSER_ROOT_ATTR)
      stampedRoot.removeAttribute('data-dsc-layout-ready')
      stampedRoot.removeAttribute('data-dsc-context-seat')
      stampedRoot.style.removeProperty('--dsc-stats-left')
      stampedRoot.style.removeProperty('--dsc-dock-right')
    }
    stampedRoot = next.root
    if (stampedRoot !== null && !stampedRoot.hasAttribute(COMPOSER_ROOT_ATTR)) {
      stampedRoot.setAttribute(COMPOSER_ROOT_ATTR, '')
    }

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
    const boxes = [next.card, next.row, next.tools, next.trailing, next.dock].filter(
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

  const clearAnimationFreeze = () => {
    if (animationTimer !== null) {
      clearTimeout(animationTimer)
      animationTimer = null
    }
    if (animatingFrame !== null) {
      animatingFrame.removeEventListener('transitionend', onFrameTransitionEnd)
      animatingFrame = null
    }
  }

  const endAnimationFreeze = () => {
    clearAnimationFreeze()
    if (stopped) return
    if (pendingAfterAnimation) {
      pendingAfterAnimation = false
      frames.schedule()
    }
  }

  const onFrameTransitionEnd = (event: Event) => {
    const transition = event as TransitionEvent
    if (transition.target !== animatingFrame) return
    if (transition.propertyName && transition.propertyName !== 'grid-template-columns') return
    endAnimationFreeze()
  }

  const beginAnimationFreeze = (frame: HTMLElement) => {
    pendingAfterAnimation = true
    frames.cancel()
    if (animatingFrame === frame) return
    clearAnimationFreeze()
    animatingFrame = frame
    frame.addEventListener('transitionend', onFrameTransitionEnd)
    animationTimer = setTimeout(endAnimationFreeze, ANIMATION_SETTLE_SAFETY_MS)
  }

  const measure = () => {
    if (stopped) return
    const frame = frameOf()
    if (isAnimating(frame) && frame !== null) {
      beginAnimationFreeze(frame)
      return
    }
    nodes = findNodes(document)
    const { root, card, row, tools, trailing, context } = nodes
    syncAnchors(nodes)
    syncResizeObservers(nodes)
    syncLocalObserver(root)
    if (root === null || card === null || row === null || trailing === null) return

    const hasContext = context !== null
    const ready = root.hasAttribute('data-dsc-layout-ready')
    const contextSeat = root.hasAttribute('data-dsc-context-seat')
    if (!ready) root.setAttribute('data-dsc-layout-ready', 'true')
    if (contextSeat !== hasContext) root.toggleAttribute('data-dsc-context-seat', hasContext)

    const cardBox = card.getBoundingClientRect()
    const toolsBox = tools?.getBoundingClientRect()
    const trailingBox = trailing.getBoundingClientRect()
    const rowStyle = view.getComputedStyle(row)
    const gap = Number.parseFloat(rowStyle.columnGap) || 6
    const statsLeft = Math.max(4, (toolsBox?.right ?? cardBox.left) - cardBox.left + gap)
    const dockRight = Math.max(4, cardBox.right - trailingBox.left + gap)

    const left = px(statsLeft)
    const right = px(dockRight)
    if (root.style.getPropertyValue('--dsc-stats-left') !== left) {
      root.style.setProperty('--dsc-stats-left', left)
    }
    if (root.style.getPropertyValue('--dsc-dock-right') !== right) {
      root.style.setProperty('--dsc-dock-right', right)
    }
  }

  const frames = frameScheduler(measure, view, 0)
  const schedule = () => {
    if (stopped) return
    const frame = frameOf()
    if (isAnimating(frame) && frame !== null) {
      beginAnimationFreeze(frame)
      return
    }
    frames.schedule()
  }

  // Use the shared SurfaceObserver only for track animation changes and
  // composer mount/remount detection (when no local root is attached yet).
  const surface = createSurfaceObserver(document, () => {})
  const unsubscribeSurface = surface?.subscribe(records => {
    let animationChanged = false
    let composerChanged = false
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.attributeName === 'data-animating') animationChanged = true
        continue
      }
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
    if (animationChanged) {
      const frame = frameOf()
      if (isAnimating(frame) && frame !== null) {
        beginAnimationFreeze(frame)
      } else {
        endAnimationFreeze()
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
    clearAnimationFreeze()
    pendingAfterAnimation = false
    frames.cancel()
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
