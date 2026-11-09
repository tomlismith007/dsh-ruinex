import type { FileActionsPort } from '../../contracts/file-actions.ts'
import type { Disposer } from '../../core/cleanup.ts'
import { copyText } from '../../compat/clipboard.ts'
import { fileName, nativePath } from './file-paths.ts'
import { filesMenuLabels } from './files-menu-labels.ts'
import { filesPathOf, filesRootOf, filesRowOf } from './files-row.ts'
import { paneLanguage } from './pane-labels.ts'
import { relativeFilePath } from './relative-file-path.ts'

/**
 * The Files tree's row menu.
 *
 * The host gives a tree row exactly one action — open it — and nothing for the
 * path behind it. A right click on a row offers what the row cannot say: the
 * path in the three forms a person actually pastes somewhere, plus the two
 * actions the host does expose (reveal in the file explorer, open in the
 * default app) through {@link FileActionsPort}.
 *
 * The menu hangs off `document.body` and is placed by hand at the pointer,
 * because the tree clips its own overflow and a popover anchored inside it
 * would be cut off. One listener set serves every tree, and the disposer takes
 * the listeners, the menu, the submenu and the toast back.
 */

/** The menu's marker; its rows carry `data-dsc-files-menu-item`. */
export const MENU_ATTRIBUTE = 'data-dsc-files-menu'

/** The short confirmation shown after a copy or a failed host call. */
export const TOAST_ATTRIBUTE = 'data-dsc-files-toast'

const SUBMENU_ATTRIBUTE = 'data-dsc-files-submenu'
const ITEM_ATTRIBUTE = 'data-dsc-files-menu-item'
const SEPARATOR_ATTRIBUTE = 'data-dsc-files-menu-separator'
const TOAST_MS = 1400

type MenuAction = 'copy' | 'absolute' | 'relative' | 'name' | 'reveal' | 'open'

export function mountFilesMenu(
  document: Document,
  actions: FileActionsPort | undefined,
  report: (error: unknown) => void,
): Disposer {
  let menu: HTMLElement | null = null
  let submenu: HTMLElement | null = null
  let trigger: HTMLElement | null = null
  let row: HTMLElement | null = null
  let toast: HTMLElement | null = null
  let toastTimer: ReturnType<typeof setTimeout> | undefined

  /** Fixed placement at a point, clamped into the viewport and flipped up when the room below runs out. */
  const place = (element: HTMLElement, x: number, y: number) => {
    element.style.left = `${Math.round(x)}px`
    element.style.top = `${Math.round(y)}px`
    const size = element.getBoundingClientRect()
    const right = document.defaultView?.innerWidth ?? 0
    const bottom = document.defaultView?.innerHeight ?? 0
    if (right > 0 && x + size.width > right - 8) {
      element.style.left = `${Math.max(8, Math.round(right - size.width - 8))}px`
    }
    if (bottom > 0 && y + size.height > bottom - 8) {
      element.style.top = `${Math.max(8, Math.round(y - size.height))}px`
    }
  }

  const notify = (text: string, anchor: HTMLElement) => {
    toast?.remove()
    if (toastTimer !== undefined) clearTimeout(toastTimer)
    const element = document.createElement('div')
    element.setAttribute(TOAST_ATTRIBUTE, '')
    element.setAttribute('role', 'status')
    element.textContent = text
    document.body.append(element)
    const box = anchor.getBoundingClientRect()
    place(element, box.left, box.bottom + 6)
    toast = element
    toastTimer = setTimeout(() => {
      toast?.remove()
      toast = null
      toastTimer = undefined
    }, TOAST_MS)
  }

  const closeSubmenu = () => {
    submenu?.remove()
    submenu = null
    trigger?.setAttribute('aria-expanded', 'false')
  }

  const close = (restore = false) => {
    const target = row
    row = null
    closeSubmenu()
    menu?.remove()
    menu = null
    trigger = null
    if (restore && target !== null) target.querySelector('button')?.focus()
  }

  /* The row is read before the menu goes away: closing removes the menu, not
     the row, but a host re-render may take the row with it. */
  const run = async (kind: MenuAction) => {
    const target = row
    close()
    if (target === null) return
    const path = filesPathOf(target)
    if (path === '') return
    const labels = filesMenuLabels(paneLanguage(document))
    try {
      if (kind === 'reveal' || kind === 'open') {
        if (actions === undefined) return
        const outcome = kind === 'reveal' ? await actions.reveal(path) : await actions.open(path)
        if (outcome !== 'ok') notify(kind === 'reveal' ? labels.revealFailed : labels.openFailed, target)
        return
      }
      const text =
        kind === 'absolute'
          ? nativePath(path)
          : kind === 'relative'
            ? relativeFilePath(path, filesRootOf(target))
            : fileName(path)
      try {
        await copyText(document, text)
        notify(
          kind === 'absolute' ? labels.copiedAbsolute : kind === 'relative' ? labels.copiedRelative : labels.copiedName,
          target,
        )
      } catch {
        notify(labels.copyFailed, target)
      }
    } catch (error) {
      report(error)
    }
  }

  const item = (kind: MenuAction, text: string): HTMLButtonElement => {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('role', 'menuitem')
    button.setAttribute(ITEM_ATTRIBUTE, kind)
    button.textContent = text
    button.addEventListener('click', event => {
      event.preventDefault()
      try {
        void run(kind).catch(error => report(error))
      } catch (error) {
        report(error)
      }
    })
    return button
  }

  /* A host row folds the copy submenu away: only one branch is ever open. */
  const hostItem = (kind: MenuAction, text: string): HTMLButtonElement => {
    const button = item(kind, text)
    button.addEventListener('pointerenter', () => {
      try {
        closeSubmenu()
      } catch (error) {
        report(error)
      }
    })
    return button
  }

  const itemsOf = (element: HTMLElement): HTMLButtonElement[] => [
    ...element.querySelectorAll<HTMLButtonElement>(`button[${ITEM_ATTRIBUTE}]`),
  ]

  const moveIn = (element: HTMLElement, step: number) => {
    const items = itemsOf(element)
    if (items.length === 0) return
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    items[(index + step + items.length) % items.length]?.focus()
  }

  /* The submenu is a sibling on `body`, not a child of the menu: the menu
     scrolls and would clip it on a short viewport. */
  const openSubmenu = (focus: boolean) => {
    if (trigger === null) return
    closeSubmenu()
    const labels = filesMenuLabels(paneLanguage(document))
    const element = document.createElement('div')
    element.setAttribute(SUBMENU_ATTRIBUTE, '')
    element.setAttribute('role', 'menu')
    element.setAttribute('aria-label', labels.copy)
    element.append(item('absolute', labels.absolute), item('relative', labels.relative), item('name', labels.name))
    document.body.append(element)
    const box = trigger.getBoundingClientRect()
    const size = element.getBoundingClientRect()
    const right = document.defaultView?.innerWidth ?? 0
    const x = right > 0 && box.right + 4 + size.width > right - 8 ? box.left - size.width - 4 : box.right + 4
    place(element, x, box.top)
    trigger.setAttribute('aria-expanded', 'true')
    submenu = element
    if (focus) itemsOf(element)[0]?.focus()
  }

  const open = (target: HTMLElement, x: number, y: number) => {
    close()
    row = target
    const labels = filesMenuLabels(paneLanguage(document))
    const element = document.createElement('div')
    element.setAttribute(MENU_ATTRIBUTE, '')
    element.setAttribute('role', 'menu')
    element.setAttribute('aria-label', labels.menu)

    const copy = document.createElement('button')
    copy.type = 'button'
    copy.setAttribute('role', 'menuitem')
    copy.setAttribute('aria-haspopup', 'menu')
    copy.setAttribute('aria-expanded', 'false')
    copy.setAttribute(ITEM_ATTRIBUTE, 'copy')
    const caption = document.createElement('span')
    caption.textContent = labels.copy
    const caret = document.createElement('span')
    caret.setAttribute('data-dsc-files-menu-caret', '')
    caret.setAttribute('aria-hidden', 'true')
    caret.textContent = '›'
    copy.append(caption, caret)
    copy.addEventListener('pointerenter', () => {
      try {
        openSubmenu(false)
      } catch (error) {
        report(error)
      }
    })
    element.append(copy)
    trigger = copy

    if (actions !== undefined && actions.available()) {
      const separator = document.createElement('div')
      separator.setAttribute('role', 'separator')
      separator.setAttribute(SEPARATOR_ATTRIBUTE, '')
      element.append(separator, hostItem('reveal', labels.reveal))
      if (target.getAttribute('data-files-entry') === 'file') element.append(hostItem('open', labels.open))
    }

    document.body.append(element)
    place(element, x, y)
    menu = element
    itemsOf(element)[0]?.focus()
  }

  const onContext = (event: Event) => {
    try {
      const target = filesRowOf(event.target)
      if (target === null) {
        if (menu !== null) close()
        return
      }
      event.preventDefault()
      const mouse = event as MouseEvent
      const box = target.getBoundingClientRect()
      /* A keyboard request (Shift+F10) carries no pointer position; anchor on the row. */
      const keyboard = mouse.clientX === 0 && mouse.clientY === 0
      open(target, keyboard ? box.left + 12 : mouse.clientX, keyboard ? box.top + 12 : mouse.clientY)
    } catch (error) {
      report(error)
    }
  }

  const onDown = (event: Event) => {
    try {
      if (menu === null) return
      const target = event.target as Node | null
      if (target !== null && (menu.contains(target) || submenu?.contains(target) === true)) return
      close()
    } catch (error) {
      report(error)
    }
  }

  const onKey = (event: Event) => {
    if (menu === null) return
    const key = (event as KeyboardEvent).key
    try {
      if (key === 'Escape') {
        event.preventDefault()
        if (submenu !== null) {
          closeSubmenu()
          trigger?.focus()
          return
        }
        close(true)
        return
      }
      if (key === 'Tab') {
        close(true)
        return
      }
      if (submenu !== null && (key === 'ArrowDown' || key === 'ArrowUp')) {
        event.preventDefault()
        moveIn(submenu, key === 'ArrowDown' ? 1 : -1)
        return
      }
      if (key === 'ArrowLeft' && submenu !== null) {
        event.preventDefault()
        closeSubmenu()
        trigger?.focus()
        return
      }
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        event.preventDefault()
        moveIn(menu, key === 'ArrowDown' ? 1 : -1)
        return
      }
      if (key === 'Home' || key === 'End') {
        event.preventDefault()
        const items = itemsOf(menu)
        items[key === 'Home' ? 0 : items.length - 1]?.focus()
        return
      }
      if ((key === 'ArrowRight' || key === 'Enter') && document.activeElement === trigger) {
        event.preventDefault()
        openSubmenu(true)
      }
    } catch (error) {
      report(error)
    }
  }

  /* The placement is fixed, so anything that moves the row or scrolls the tree retires the menu. */
  const onMove = () => {
    try {
      if (menu !== null) close()
    } catch (error) {
      report(error)
    }
  }

  document.addEventListener('contextmenu', onContext)
  document.addEventListener('pointerdown', onDown, true)
  document.addEventListener('keydown', onKey, true)
  document.addEventListener('scroll', onMove, true)
  document.defaultView?.addEventListener('resize', onMove)

  return () => {
    close()
    toast?.remove()
    toast = null
    if (toastTimer !== undefined) {
      clearTimeout(toastTimer)
      toastTimer = undefined
    }
    document.removeEventListener('contextmenu', onContext)
    document.removeEventListener('pointerdown', onDown, true)
    document.removeEventListener('keydown', onKey, true)
    document.removeEventListener('scroll', onMove, true)
    document.defaultView?.removeEventListener('resize', onMove)
  }
}
