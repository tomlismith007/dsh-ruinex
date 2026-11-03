import type { Disposer } from '../core/cleanup.ts'

const CARD = '[data-composer-card]'
const ROW = '[class*="_row"]'
const TOOLS = '[class*="_tools"]'
const TRAILING = '[class*="_trailing"]'
const DOCK = '[data-composer-dock]'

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
 * Reserve the composer row's seats from measured boxes.
 *
 * The host owns the row and the dock as siblings, so neither can lay the other
 * out. These values give the dock a measured left/right inset and reserve the
 * context meter's seat after the model/effort pair. Every write is guarded so
 * the observer cannot feed itself.
 */
export function mountComposerLayout(document: Document): Disposer {
  const view = document.defaultView
  if (view === null) return () => {}

  let stopped = false
  let frame: number | null = null
  let resize: ResizeObserver | null = null
  const watched = new Set<Element>()
  let nodes: LayoutNodes = findNodes(document)

  const schedule = () => {
    if (stopped || frame !== null) return
    if (typeof view.requestAnimationFrame === 'function') {
      frame = view.requestAnimationFrame(run)
    } else {
      frame = view.setTimeout(run, 0) as unknown as number
    }
  }

  const cancel = () => {
    if (frame === null) return
    if (typeof view.cancelAnimationFrame === 'function') view.cancelAnimationFrame(frame)
    else view.clearTimeout(frame)
    frame = null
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

  const measure = () => {
    if (stopped) return
    nodes = findNodes(document)
    const { root, card, row, tools, trailing, context } = nodes
    syncResizeObservers(nodes)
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

  function run() {
    frame = null
    measure()
  }

  const Observer = view.MutationObserver
  const observer = Observer === undefined
    ? null
    : new Observer(records => {
        if (records.length > 0) schedule()
      })
  observer?.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['class', 'data-model-compact'],
  })

  const Resize = view.ResizeObserver
  if (Resize !== undefined) resize = new Resize(() => schedule())
  syncResizeObservers(nodes)
  measure()

  return () => {
    if (stopped) return
    stopped = true
    cancel()
    observer?.disconnect()
    resize?.disconnect()
    resize = null
    watched.clear()
    const root = nodes.root
    if (root !== null) {
      root.removeAttribute('data-dsc-layout-ready')
      root.removeAttribute('data-dsc-context-seat')
      root.style.removeProperty('--dsc-stats-left')
      root.style.removeProperty('--dsc-dock-right')
    }
  }
}
