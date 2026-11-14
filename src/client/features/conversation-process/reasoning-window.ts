/**
 * A running thought stops reflowing the transcript while it streams.
 *
 * Every line a thought grows re-lays the rows under it, and the reader's
 * scroll position moves with them. The reference caps the running body at
 * 400px and keeps its newest lines in view, so the transcript holds still while
 * the model keeps writing.
 *
 * This adapter writes two attributes and one custom property on the host's own
 * disclosure body, and takes them back when the row settles, when the reader
 * closes it, or when the host already scrolls that body itself. The cap is only
 * applied once the body is measurably taller than the window: without layout
 * information the body is left exactly as the host drew it.
 */
import { CleanupScope } from '../../core/cleanup.ts'
import type { Disposer } from '../../core/cleanup.ts'
import { ANCHOR } from '../../compat/host-dom.ts'
import type { ProcessObserver } from './observer.ts'
import {
  THINK_ROW_EXPANDED,
} from './reasoning-fold.ts'
import { THINK_STATE_ATTRIBUTE, thoughtPhase } from './phase.ts'

export const REASON_WINDOW = 'data-dsc-reason-window'
export const REASON_TEXT = 'data-dsc-reason-text'
export const REASON_CAPPED = 'data-dsc-reason-capped'

const ROW = ANCHOR.thinkRow
/** The rendered thought text: the box the window clips is its nearest laid-out
 *  ancestor inside the row. The host emits no wrapper attribute for that box. */
const TEXT = '[data-markdown-variant]'
const LIMIT = 400

/** The nearest ancestor of the text that is laid out as a box; the row itself
 *  is never the window, so a bare text child leaves the row untouched. */
function windowOf(view: Window, row: Element, text: Element): HTMLElement | null {
  let node: HTMLElement | null = text.parentElement
  while (node !== null && node !== row) {
    if (view.getComputedStyle(node).display !== 'contents') return node
    node = node.parentElement
  }
  return null
}

interface Applied {
  readonly row: Element
}

function scrollsItself(view: Window, body: Element): boolean {
  const overflow = view.getComputedStyle(body).overflowY
  return overflow === 'auto' || overflow === 'scroll'
}

export function mountReasoningWindow(
  document: Document,
  report: (error: unknown) => void,
  observer: ProcessObserver,
): Disposer {
  const view = document.defaultView
  if (view === null) return () => {}
  const media = view.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null
  const applied = new Map<HTMLElement, Applied>()
  const lifecycle = new CleanupScope(report)
  const control = new AbortController()
  lifecycle.add(() => control.abort())
  let pending = false

  const clear = (body: HTMLElement): void => {
    const entry = applied.get(body)
    if (entry === undefined) return
    applied.delete(body)
    body.removeAttribute(REASON_TEXT)
    body.style.removeProperty('--dsc-reason-window')
    entry.row.removeAttribute(REASON_WINDOW)
    entry.row.removeAttribute(REASON_CAPPED)
  }

  const clearRow = (row: Element): void => {
    for (const body of [...applied.keys()]) {
      if (applied.get(body)?.row === row) clear(body)
    }
  }

  const apply = (row: Element, body: HTMLElement): void => {
    const content = body.scrollHeight
    // No layout (or nothing to cap): hand the body back untouched.
    if (content <= LIMIT) {
      clear(body)
      return
    }
    const height = LIMIT
    if (!applied.has(body)) applied.set(body, { row })
    if (!row.hasAttribute(REASON_WINDOW)) row.setAttribute(REASON_WINDOW, '')
    if (!body.hasAttribute(REASON_TEXT)) body.setAttribute(REASON_TEXT, '')
    if (body.style.getPropertyValue('--dsc-reason-window') !== `${height}px`) {
      body.style.setProperty('--dsc-reason-window', `${height}px`)
    }
    if (content > height) {
      if (!row.hasAttribute(REASON_CAPPED)) row.setAttribute(REASON_CAPPED, '')
    } else if (row.hasAttribute(REASON_CAPPED)) row.removeAttribute(REASON_CAPPED)
    const top = content - height
    if (body.scrollTop !== top) body.scrollTop = top
  }

  const sync = (row: Element): void => {
    const running = thoughtPhase(row.getAttribute(THINK_STATE_ATTRIBUTE)) === 'running'
    const expanded = row.hasAttribute(THINK_ROW_EXPANDED)
    const text = row.querySelector<HTMLElement>(TEXT)
    const body = text === null ? null : windowOf(view, row, text)
    if (!running || !expanded || media?.matches === true || body === null || !body.isConnected || scrollsItself(view, body)) {
      clearRow(row)
      return
    }
    apply(row, body)
  }

  const run = (): void => {
    pending = false
    if (control.signal.aborted) return
    // Rows the transcript dropped stop being candidates for a window.
    for (const [body, entry] of [...applied]) {
      if (!body.isConnected || !entry.row.isConnected) clear(body)
    }
    for (const row of document.querySelectorAll(ROW)) {
      try {
        sync(row)
      } catch (error) {
        report(error)
      }
    }
  }

  const schedule = (): void => {
    if (pending || control.signal.aborted) return
    pending = true
    queueMicrotask(run)
  }

  const interesting = (records: readonly MutationRecord[]): boolean => records.some(record => {
    if (record.type === 'attributes') {
      const target = record.target
      return target instanceof Element && target.closest(ROW) !== null
    }
    if (record.type === 'characterData') {
      return (record.target.parentElement?.closest(ROW) ?? null) !== null
    }
    const target = record.target instanceof Element ? record.target : record.target.parentElement
    if (target !== null && target.closest(ROW) !== null) return true
    for (const node of record.addedNodes) {
      if (!(node instanceof Element)) continue
      if (node.matches(ROW) || node.closest(ROW) !== null || node.querySelector(ROW) !== null) return true
    }
    return false
  })

  lifecycle.add(observer.subscribe(records => {
    if (interesting(records)) schedule()
  }))
  const onMotionChange = (): void => schedule()
  media?.addEventListener?.('change', onMotionChange)
  lifecycle.add(() => media?.removeEventListener?.('change', onMotionChange))
  lifecycle.add(() => {
    for (const body of [...applied.keys()]) clear(body)
  })
  run()

  return () => lifecycle.dispose()
}
