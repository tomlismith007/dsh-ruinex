import { ROW_ATTRIBUTE } from './files-pane.ts'

/**
 * The three reads the Files tree's row affordances share: which row an event
 * landed on, the absolute path that row carries, and the workspace root it sits
 * under.
 *
 * The host already writes all three as attributes on the tree itself
 * (`data-files-entry`, `data-files-path` on every row, `data-files-root` on the
 * tree), so nothing here parses a path out of the DOM's text.
 */

/** The row under `target`, or null outside the tree or on a filtered row. */
export function filesRowOf(target: EventTarget | null): HTMLElement | null {
  const element = target as Element | null
  if (typeof element?.closest !== 'function') return null
  const row = element.closest('[data-files-entry]') as HTMLElement | null
  if (row === null || row.closest('[data-files-body]') === null) return null
  return row.hasAttribute(ROW_ATTRIBUTE) ? null : row
}

/** The absolute path a row carries, or '' when the host wrote none. */
export function filesPathOf(row: HTMLElement): string {
  return row.getAttribute('data-files-path') ?? ''
}

/** The workspace root a row belongs to, or '' when the tree has no root. */
export function filesRootOf(row: HTMLElement): string {
  return row.closest('[data-files-root]')?.getAttribute('data-files-root') ?? ''
}
