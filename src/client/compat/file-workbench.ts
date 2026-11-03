import type { Disposer } from '../core/cleanup.ts'

/** Marks the right panel while a file tab, rather than the Files tree, is active. */
export const FILE_OPEN_ATTRIBUTE = 'data-dsc-file-open'

/** Marks the file tree row matching the active file tab. */
export const ACTIVE_FILE_ATTRIBUTE = 'data-dsc-active-file'

/** Marks the tree rows on the open file's own folder chain. */
export const ANCESTOR_FILE_ATTRIBUTE = 'data-dsc-file-ancestor'

/** The plugin-owned path inside the editor header. */
export const BREADCRUMB_ATTRIBUTE = 'data-dsc-breadcrumb'

/** Marks the tree dock whose width the plugin's own drag gesture owns. */
export const TREE_DOCK_ATTRIBUTE = 'data-dsc-tree-dock'

/** Carries the dragged dock width; the stylesheet applies it over the host's. */
export const TREE_WIDTH_PROPERTY = '--dsc-tree-width'

const PANEL_SELECTOR = '[data-sidebar-right-panel]'
const PATH_INPUT_SELECTOR = '[class*="editorPathInput"]'
const EXPLORER_ROW_SELECTOR = '[class*="explorerRow"]'
const EDITOR_HOST_SELECTOR = '[data-dsh-native-tab-host]'
const HEADER_SELECTOR = '[class*="editorHeader"]'
const TREE_RESIZE_SELECTOR = '[class*="editorTreeResize"]'
const TREE_DOCK_SELECTOR = '[class*="editorTreeDock"]'

/* The host's own contract range for the docked tree. */
const TREE_WIDTH_MIN = 160
const TREE_WIDTH_MAX = 480

/* One rail width per panel, kept here because the host's own persisted width
   is per tab and this gesture is the panel's: closing the tree and opening it
   again should return the rail the reader dragged, not the host's default. */
const rememberedWidths = new WeakMap<Element, number>()

function writeWidth(dock: HTMLElement, width: number): void {
  const rounded = Math.round(width)
  dock.setAttribute(TREE_DOCK_ATTRIBUTE, 'true')
  dock.style.setProperty(TREE_WIDTH_PROPERTY, `${rounded}px`)
  const panel = dock.closest(PANEL_SELECTOR)
  if (panel !== null) rememberedWidths.set(panel, rounded)
}

function breadcrumbParts(path: string, root: string): string[] {
  const relative = root !== '' && (path === root || path.startsWith(`${root}\\`) || path.startsWith(`${root}/`))
    ? path.slice(root.length).replace(/^[\\/]+/u, '')
    : path
  return relative.split(/[\\/]+/u).filter(Boolean)
}

function writeBreadcrumb(document: Document, bar: HTMLElement, path: string, root: string): void {
  const parts = breadcrumbParts(path, root)
  const signature = parts.join('/')
  if (bar.getAttribute('data-dsc-breadcrumb-path') === signature) return
  bar.setAttribute('data-dsc-breadcrumb-path', signature)
  const nodes: Node[] = []
  parts.forEach((part, index) => {
    if (index > 0) {
      const separator = document.createElement('span')
      separator.setAttribute('data-dsc-breadcrumb-sep', '')
      separator.textContent = '/'
      nodes.push(separator)
    }
    const segment = document.createElement('span')
    segment.setAttribute('data-dsc-breadcrumb-part', '')
    if (index === parts.length - 1) segment.setAttribute('data-dsc-breadcrumb-current', '')
    segment.textContent = part
    nodes.push(segment)
  })
  bar.replaceChildren(...nodes)
}

/**
 * Read the active tab's own content and mark the panel from it.
 *
 * Better Sidebar mounts a tree-only editor for the Files tab and a second
 * editor for every open file. The tab record and its content box share a
 * `data-dockkit-*` id, so the active tab can be followed without guessing from
 * icon classes. The path input's `title` is the host's absolute path, which is
 * also the file tree row's `title`; that pair gives the active row its marker.
 */
export function syncFileWorkbench(document: Document): void {
  for (const row of document.querySelectorAll(`[${ACTIVE_FILE_ATTRIBUTE}], [${ANCESTOR_FILE_ATTRIBUTE}]`)) {
    row.removeAttribute(ACTIVE_FILE_ATTRIBUTE)
    row.removeAttribute(ANCESTOR_FILE_ATTRIBUTE)
  }

  for (const panel of document.querySelectorAll<HTMLElement>(PANEL_SELECTOR)) {
    const activeTab = panel.querySelector<HTMLElement>('[data-dockkit-tab][aria-selected="true"]')
    const tabId = activeTab?.getAttribute('data-dockkit-tab')
    const content = tabId === undefined || tabId === null
      ? null
      : [...panel.querySelectorAll<HTMLElement>('[data-dockkit-content]')]
        .find(node => node.getAttribute('data-dockkit-content') === tabId) ?? null
    const input = content?.querySelector<HTMLInputElement>(PATH_INPUT_SELECTOR) ?? null
    const path = (input?.getAttribute('title') ?? input?.value ?? '').trim()

    if (path === '') {
      panel.removeAttribute(FILE_OPEN_ATTRIBUTE)
      for (const bar of panel.querySelectorAll(`[${BREADCRUMB_ATTRIBUTE}]`)) bar.remove()
      continue
    }

    panel.setAttribute(FILE_OPEN_ATTRIBUTE, 'true')
    const rows = [...panel.querySelectorAll<HTMLElement>(EXPLORER_ROW_SELECTOR)]
    const row = rows.find(candidate => candidate.getAttribute('title') === path)
    row?.setAttribute(ACTIVE_FILE_ATTRIBUTE, 'true')

    /* The open file's own folder chain stays legible while the rest of the tree
       recedes: a collapsed branch simply has no row to mark. */
    const separator = path.includes('\\') ? '\\' : '/'
    for (const candidate of rows) {
      const title = candidate.getAttribute('title')
      if (title === null || title === '' || title === path) continue
      const prefix = title.endsWith(separator) ? title : `${title}${separator}`
      if (path.startsWith(prefix)) candidate.setAttribute(ANCESTOR_FILE_ATTRIBUTE, 'true')
    }

    const editorHost = content?.querySelector<HTMLElement>(EDITOR_HOST_SELECTOR) ?? null
    if (editorHost === null) continue

    /* A reopened dock starts at the host's own default width; the rail the
       reader dragged is the panel's, so it is re-applied here. */
    const dock = editorHost.querySelector<HTMLElement>(TREE_DOCK_SELECTOR)
    if (dock !== null && !dock.hasAttribute(TREE_DOCK_ATTRIBUTE)) {
      const remembered = rememberedWidths.get(panel)
      if (remembered !== undefined) writeWidth(dock, remembered)
    }
    /* The path takes the header's own first seat rather than a bar above it: one
       row identifies the document, and the header's actions stay in place. */
    const header = editorHost.querySelector<HTMLElement>(HEADER_SELECTOR) ?? editorHost
    let bar = header.querySelector<HTMLElement>(`[${BREADCRUMB_ATTRIBUTE}]`)
    if (bar === null) {
      bar = document.createElement('div')
      bar.setAttribute(BREADCRUMB_ATTRIBUTE, '')
      bar.addEventListener('click', () => {
        const field = header.querySelector<HTMLInputElement>(PATH_INPUT_SELECTOR)
        if (field === null) return
        field.focus()
        field.select()
      })
      header.insertBefore(bar, header.firstChild)
    }
    bar.setAttribute('title', path)
    const root = panel.querySelector<HTMLElement>(EXPLORER_ROW_SELECTOR)?.getAttribute('title') ?? ''
    writeBreadcrumb(document, bar, path, root)
  }
}

/** Observe tab changes and path edits; one scoped observer for the whole document. */
export function mountFileWorkbench(document: Document, report: (error: unknown) => void): Disposer {
  let scheduled = false
  let disposed = false

  const sync = () => {
    scheduled = false
    if (disposed) return
    try {
      syncFileWorkbench(document)
    } catch (error) {
      report(error)
    }
  }
  const schedule = () => {
    if (scheduled || disposed) return
    scheduled = true
    queueMicrotask(sync)
  }
  const onInput = () => schedule()

  /* The tree docks on the LEFT here, but the host's gesture assumes the right:
     it computes `startWidth + (startX - clientX)`, so on a left dock the seam
     runs away from the pointer instead of following it. The pointerdown is
     taken in the capture phase — before React's root listener, so the host's
     drag never starts — and the width is written as a custom property that the
     stylesheet applies with `!important`, because the host re-applies its own
     inline width on every render. */
  let drag: { dock: HTMLElement; handle: HTMLElement; pointerId: number; startX: number; startWidth: number; width: number; limit: number } | null = null

  /* Half the pane is the ceiling: the document keeps a readable measure even
     when the rail is dragged to its end. The host's own 480px bound still
     caps a wide pane. */
  const limitOf = (dock: HTMLElement): number => {
    const available = dock.parentElement?.clientWidth ?? 0
    return available <= 0 ? TREE_WIDTH_MAX : Math.max(TREE_WIDTH_MIN, Math.min(TREE_WIDTH_MAX, Math.round(available * 0.5)))
  }

  const onPointerDown = (event: PointerEvent): void => {
    const handle = (event.target as Element | null)?.closest?.(TREE_RESIZE_SELECTOR) ?? null
    const dock = handle?.closest<HTMLElement>(TREE_DOCK_SELECTOR) ?? null
    if (handle === null || dock === null) return
    event.preventDefault()
    event.stopPropagation()
    const startWidth = dock.getBoundingClientRect().width
    drag = { dock, handle: handle as HTMLElement, pointerId: event.pointerId, startX: event.clientX, startWidth, width: startWidth, limit: limitOf(dock) }
    ;(handle as HTMLElement).setPointerCapture?.(event.pointerId)
    writeWidth(dock, startWidth)
  }

  const onPointerMove = (event: PointerEvent): void => {
    if (drag === null || event.pointerId !== drag.pointerId) return
    const width = Math.max(TREE_WIDTH_MIN, Math.min(drag.limit, drag.startWidth + (event.clientX - drag.startX)))
    drag.width = width
    writeWidth(drag.dock, width)
  }

  const onPointerUp = (event: PointerEvent): void => {
    if (drag === null || event.pointerId !== drag.pointerId) return
    const { dock, handle, pointerId, width } = drag
    drag = null
    if (handle.hasPointerCapture?.(pointerId) === true) handle.releasePointerCapture(pointerId)
    /* The released width is the gesture's own last value, clamped again in case
       the pane narrowed while the pointer was down. */
    writeWidth(dock, Math.max(TREE_WIDTH_MIN, Math.min(limitOf(dock), width)))
  }

  const view = document.defaultView

  const Observer = document.defaultView?.MutationObserver
  const observer = Observer === undefined ? null : new Observer(schedule)
  observer?.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-selected', 'data-dockkit-content', 'data-dockkit-tab', 'hidden'],
  })
  document.addEventListener('input', onInput, true)
  document.addEventListener('pointerdown', onPointerDown, true)
  view?.addEventListener('pointermove', onPointerMove, true)
  view?.addEventListener('pointerup', onPointerUp, true)
  view?.addEventListener('pointercancel', onPointerUp, true)
  sync()

  return () => {
    if (disposed) return
    disposed = true
    observer?.disconnect()
    document.removeEventListener('input', onInput, true)
    document.removeEventListener('pointerdown', onPointerDown, true)
    view?.removeEventListener('pointermove', onPointerMove, true)
    view?.removeEventListener('pointerup', onPointerUp, true)
    view?.removeEventListener('pointercancel', onPointerUp, true)
    drag = null
    for (const node of document.querySelectorAll(`[${FILE_OPEN_ATTRIBUTE}], [${ACTIVE_FILE_ATTRIBUTE}], [${ANCESTOR_FILE_ATTRIBUTE}]`)) {
      node.removeAttribute(FILE_OPEN_ATTRIBUTE)
      node.removeAttribute(ACTIVE_FILE_ATTRIBUTE)
      node.removeAttribute(ANCESTOR_FILE_ATTRIBUTE)
    }
    for (const bar of document.querySelectorAll(`[${BREADCRUMB_ATTRIBUTE}]`)) bar.remove()
  }
}
