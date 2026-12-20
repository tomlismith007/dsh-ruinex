import { themeLanguageOf } from '../../core/locale.ts'

const MENU_OPEN_ATTR = 'data-dsc-windows-menu-open'
const MENU_COLLAPSED_ATTR = 'data-dsc-windows-menu-collapsed'
const TOGGLE_ATTR = 'data-dsc-windows-menu-toggle'
const LOGO_ROW_SELECTOR = '[data-slot="sidebar"] [class*="_logoRow"]'
const FRAME_SELECTOR = '[data-slot="root"] > div'
const MENU_SELECTOR = '[data-windows-menu]'

const LABELS = {
  zh: {
    open: '应用与编辑菜单 (Alt)',
    close: '收起菜单 (Esc)',
  },
  en: {
    open: 'App & Edit menu (Alt)',
    close: 'Close menu (Esc)',
  },
} as const

export interface WindowsMenuRevealController {
  /** Ensure the hover menu toggle sits in _logoRow without reading layout. */
  sync(): void
  /** Close any revealed Windows menu immediately (e.g. on sidebar toggle). */
  close(): void
  /** Remove all listeners, DOM attributes, and the injected trigger button. */
  dispose(): void
}

function createTriggerButton(doc: Document, onClick: (event: MouseEvent) => void): HTMLButtonElement {
  const button = doc.createElement('button')
  button.type = 'button'
  button.className = 'dsc-windows-menu-toggle'
  button.setAttribute(TOGGLE_ATTR, 'true')
  button.setAttribute('aria-expanded', 'false')

  const ns = 'http://www.w3.org/2000/svg'
  const buildIcon = (paths: readonly string[], className: string) => {
    const svg = doc.createElementNS(ns, 'svg')
    svg.setAttribute('class', className)
    svg.setAttribute('width', '15')
    svg.setAttribute('height', '15')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('fill', 'none')
    svg.setAttribute('stroke', 'currentColor')
    svg.setAttribute('stroke-width', '1.7')
    svg.setAttribute('stroke-linecap', 'round')
    svg.setAttribute('aria-hidden', 'true')
    svg.setAttribute('focusable', 'false')
    for (const d of paths) {
      const path = doc.createElementNS(ns, 'path')
      path.setAttribute('d', d)
      svg.append(path)
    }
    return svg
  }

  button.append(
    buildIcon(['M4 7h16', 'M4 12h16', 'M4 17h16'], 'dsc-menu-icon-bars'),
    buildIcon(['M6 6l12 12', 'M18 6l-12 12'], 'dsc-menu-icon-close'),
  )
  button.addEventListener('click', onClick)
  return button
}

/**
 * Mode 1 on-demand reveal controller for Windows `[data-windows-menu]`.
 *
 * At rest the native "应用 / 编辑" bar stays hidden so the sidebar brand sits at
 * the top edge beside the collapse toggle. Users can reveal it in place either
 * by tapping Alt alone (ignoring Alt+Tab / Alt+Arrow chords) or by clicking the
 * quiet hover trigger inside `_logoRow`. Pressing Escape, clicking outside,
 * choosing a menu item, or collapsing the sidebar smoothly restores the brand.
 */
export function createWindowsMenuRevealController(
  doc: Document,
): WindowsMenuRevealController {
  const view = doc.defaultView
  let open = false
  let altArmed = false
  let disposed = false
  let button: HTMLButtonElement | null = null
  let dismissTimer: ReturnType<typeof setTimeout> | null = null

  const isEligible = (): boolean => (
    doc.documentElement.hasAttribute('data-windows-titlebar')
    && !doc.documentElement.hasAttribute('data-fullscreen')
  )

  const isSidebarCollapsed = (): boolean => (
    doc.querySelector<HTMLElement>(FRAME_SELECTOR)?.getAttribute('data-sidebar-collapsed') === 'true'
  )

  const updateButtonMeta = () => {
    if (button === null) return
    const copy = LABELS[themeLanguageOf(doc)]
    const label = open ? copy.close : copy.open
    button.setAttribute('aria-label', label)
    button.setAttribute('title', label)
    button.setAttribute('aria-expanded', String(open))
  }

  const clearDismissTimer = () => {
    if (dismissTimer !== null) {
      clearTimeout(dismissTimer)
      dismissTimer = null
    }
  }

  const setOpen = (next: boolean) => {
    if (disposed) return
    const allowed = next && isEligible()
    if (open === allowed) {
      if (!allowed) {
        doc.documentElement.removeAttribute(MENU_OPEN_ATTR)
        doc.documentElement.removeAttribute(MENU_COLLAPSED_ATTR)
      }
      updateButtonMeta()
      return
    }
    open = allowed
    if (open) {
      doc.documentElement.setAttribute(MENU_OPEN_ATTR, 'true')
      if (isSidebarCollapsed()) {
        doc.documentElement.setAttribute(MENU_COLLAPSED_ATTR, 'true')
      } else {
        doc.documentElement.removeAttribute(MENU_COLLAPSED_ATTR)
      }
    } else {
      clearDismissTimer()
      doc.documentElement.removeAttribute(MENU_OPEN_ATTR)
      doc.documentElement.removeAttribute(MENU_COLLAPSED_ATTR)
    }
    updateButtonMeta()
  }

  const onButtonClick = (event: MouseEvent) => {
    event.stopPropagation()
    setOpen(!open)
  }

  const pathContains = (event: Event, target: Element | null): boolean => {
    if (target === null) return false
    const path = typeof event.composedPath === 'function' ? event.composedPath() : []
    if (path.length > 0) return path.includes(target)
    return event.target instanceof Node && target.contains(event.target)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (disposed) return
    if (event.key === 'Alt' && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      if (!event.repeat) altArmed = true
      return
    }
    altArmed = false
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
    }
  }

  const onKeyUp = (event: KeyboardEvent) => {
    if (disposed) return
    if (event.key === 'Alt' && altArmed) {
      altArmed = false
      if (!isEligible()) return
      event.preventDefault()
      setOpen(!open)
    }
  }

  const onBlur = () => {
    altArmed = false
  }

  const onPointerDown = (event: Event) => {
    if (disposed || !open) return
    const menu = doc.querySelector<HTMLElement>(MENU_SELECTOR)
    if (pathContains(event, menu) || pathContains(event, button)) return
    setOpen(false)
  }

  const onClick = (event: Event) => {
    if (disposed || !open) return
    const menu = doc.querySelector<HTMLElement>(MENU_SELECTOR)
    if (!pathContains(event, menu)) return
    const path = typeof event.composedPath === 'function' ? event.composedPath() : []
    const pickedItem = path.some(
      node => node instanceof Element && node.matches('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]'),
    )
    if (pickedItem) {
      clearDismissTimer()
      dismissTimer = setTimeout(() => {
        dismissTimer = null
        setOpen(false)
      }, 0)
    }
  }

  view?.addEventListener('keydown', onKeyDown, true)
  view?.addEventListener('keyup', onKeyUp, true)
  view?.addEventListener('blur', onBlur)
  doc.addEventListener('pointerdown', onPointerDown, true)
  doc.addEventListener('click', onClick, true)

  const removeButton = () => {
    if (button !== null) {
      button.removeEventListener('click', onButtonClick)
      button.remove()
      button = null
    }
  }

  const sync = () => {
    if (disposed) return
    if (!isEligible()) {
      setOpen(false)
      removeButton()
      return
    }
    if (open) {
      if (isSidebarCollapsed()) {
        doc.documentElement.setAttribute(MENU_COLLAPSED_ATTR, 'true')
      } else {
        doc.documentElement.removeAttribute(MENU_COLLAPSED_ATTR)
      }
    }
    const logoRow = doc.querySelector<HTMLElement>(LOGO_ROW_SELECTOR)
    if (logoRow === null) {
      removeButton()
      return
    }
    if (button !== null && button.parentElement === logoRow) {
      updateButtonMeta()
      return
    }
    removeButton()
    button = createTriggerButton(doc, onButtonClick)
    updateButtonMeta()
    logoRow.append(button)
  }

  const close = () => {
    setOpen(false)
  }

  const dispose = () => {
    if (disposed) return
    disposed = true
    altArmed = false
    clearDismissTimer()
    view?.removeEventListener('keydown', onKeyDown, true)
    view?.removeEventListener('keyup', onKeyUp, true)
    view?.removeEventListener('blur', onBlur)
    doc.removeEventListener('pointerdown', onPointerDown, true)
    doc.removeEventListener('click', onClick, true)
    removeButton()
    doc.documentElement.removeAttribute(MENU_OPEN_ATTR)
    doc.documentElement.removeAttribute(MENU_COLLAPSED_ATTR)
  }

  sync()

  return { sync, close, dispose }
}
