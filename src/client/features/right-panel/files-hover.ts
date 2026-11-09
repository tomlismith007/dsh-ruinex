import type { Disposer } from '../../core/cleanup.ts'
import { fileName, parentDirectory } from './file-paths.ts'
import { filesPathOf, filesRootOf, filesRowOf } from './files-row.ts'
import { relativeFilePath } from './relative-file-path.ts'

/**
 * The Files tree's row tooltip.
 *
 * A row truncates its name at the pane's width and never says where the file
 * sits, so a long name and a same-named file in another directory look alike.
 * Resting on a row for {@link DELAY_MS} shows both: the whole name, and the
 * directory above it relative to the workspace.
 *
 * The node hangs off `document.body` rather than the pane, because the tree
 * scrolls and clips its own overflow — a tooltip inside it would be cut off on
 * the last visible row. It is `pointer-events: none`, so it never becomes the
 * element under the pointer and never fights the row's own hover.
 *
 * One listener set serves every tree in the document (the pane, a floated tab,
 * a second panel), and the disposer takes the listeners and the node back.
 */

/** The tooltip's marker; its two lines carry `data-dsc-files-hover-line`. */
export const HOVER_ATTRIBUTE = 'data-dsc-files-hover'

/** How long a pointer rests on a row before its path is worth showing. */
const DELAY_MS = 400

export function mountFilesHover(document: Document, report: (error: unknown) => void): Disposer {
  let timer: ReturnType<typeof setTimeout> | undefined
  let row: HTMLElement | null = null
  let tip: HTMLElement | null = null

  const hide = () => {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
    row = null
    tip?.remove()
    tip = null
  }

  const line = (kind: 'name' | 'path', text: string): HTMLElement => {
    const element = document.createElement('div')
    element.setAttribute('data-dsc-files-hover-line', kind)
    element.textContent = text
    return element
  }

  /** The line above the file: relative to the workspace, or the workspace's own name at its root. */
  const where = (target: HTMLElement, path: string): string => {
    const root = filesRootOf(target)
    const parent = parentDirectory(path)
    if (root === '') return parent
    const relative = relativeFilePath(parent, root)
    return relative === '.' || relative === '' ? fileName(root) : relative
  }

  /* Fixed placement under the row, clamped into the viewport and flipped above
     the row when the room below runs out. */
  const place = (target: HTMLElement, element: HTMLElement) => {
    const box = target.getBoundingClientRect()
    element.style.left = `${Math.round(box.left)}px`
    element.style.top = `${Math.round(box.bottom + 4)}px`
    const size = element.getBoundingClientRect()
    const right = document.defaultView?.innerWidth ?? 0
    const bottom = document.defaultView?.innerHeight ?? 0
    if (right > 0 && box.left + size.width > right - 8) {
      element.style.left = `${Math.max(8, Math.round(right - size.width - 8))}px`
    }
    if (bottom > 0 && box.bottom + 4 + size.height > bottom - 8) {
      element.style.top = `${Math.max(8, Math.round(box.top - size.height - 4))}px`
    }
  }

  const show = (target: HTMLElement) => {
    const path = filesPathOf(target)
    if (path === '') return
    tip?.remove()
    const element = document.createElement('div')
    element.setAttribute(HOVER_ATTRIBUTE, '')
    element.setAttribute('role', 'tooltip')
    element.append(line('name', fileName(path)))
    const parent = where(target, path)
    if (parent !== '') element.append(line('path', parent))
    document.body.append(element)
    place(target, element)
    tip = element
  }

  const onOver = (event: Event) => {
    try {
      const next = filesRowOf(event.target)
      if (next === null) {
        if (row !== null) hide()
        return
      }
      if (next === row) return
      hide()
      row = next
      timer = setTimeout(() => {
        timer = undefined
        if (row !== next || !next.isConnected) return
        show(next)
      }, DELAY_MS)
    } catch (error) {
      report(error)
    }
  }

  const onOut = (event: Event) => {
    try {
      if (row === null) return
      const related = (event as MouseEvent).relatedTarget as Node | null
      if (related !== null && row.contains(related)) return
      hide()
    } catch (error) {
      report(error)
    }
  }

  /* Anything that moves the row or takes the pointer elsewhere retires the
     tooltip: the placement is fixed, so a scrolled tree would leave it behind. */
  const onAway = () => {
    try {
      hide()
    } catch (error) {
      report(error)
    }
  }

  const onKey = (event: Event) => {
    try {
      if ((event as KeyboardEvent).key === 'Escape') hide()
    } catch (error) {
      report(error)
    }
  }

  document.addEventListener('pointerover', onOver)
  document.addEventListener('pointerout', onOut)
  document.addEventListener('pointerdown', onAway, true)
  document.addEventListener('contextmenu', onAway, true)
  document.addEventListener('keydown', onKey, true)
  document.addEventListener('scroll', onAway, true)
  document.defaultView?.addEventListener('resize', onAway)

  return () => {
    hide()
    document.removeEventListener('pointerover', onOver)
    document.removeEventListener('pointerout', onOut)
    document.removeEventListener('pointerdown', onAway, true)
    document.removeEventListener('contextmenu', onAway, true)
    document.removeEventListener('keydown', onKey, true)
    document.removeEventListener('scroll', onAway, true)
    document.defaultView?.removeEventListener('resize', onAway)
  }
}
