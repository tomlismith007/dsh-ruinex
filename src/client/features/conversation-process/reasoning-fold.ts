/**
 * Thinking rows follow the model, until the reader takes over for that phase.
 *
 * ui-chat publishes the phase on the row (`running` while the model reasons,
 * `ok` once it stops) and the disclosure state on `data-expanded`. The reference
 * plugin opens the row while it runs and closes it when it settles; this adapter
 * does the same through the host's own disclosure, so the host keeps ownership
 * of the markup, the height cap and the scroll.
 *
 * A reader click or keypress in a row is remembered for that phase. A phase
 * change starts a fresh stretch: the old choice and the failed press are
 * forgotten, and the next running stretch may open the same node again.
 */
import type { Disposer } from '../../core/cleanup.ts'
import { ANCHOR } from '../../compat/host-dom.ts'
import type { ProcessObserver } from './observer.ts'

export const THINK_ROW_STATE = 'data-state'
export const THINK_ROW_EXPANDED = 'data-expanded'
export const THINK_ROW_RUNNING = 'running'

const ROW = ANCHOR.thinkRow
const CONTROL = ANCHOR.thinkRowControl

interface Moved {
  readonly from: boolean
  to: boolean
  /** A reader pressed the row after this adapter did; leave it alone on teardown. */
  readerChanged: boolean
}

function stateOf(row: Element): string {
  return row.getAttribute(THINK_ROW_STATE) ?? ''
}

function controlOf(row: Element): HTMLElement | null {
  const control = row.querySelector<HTMLElement>(CONTROL)
  if (control === null) return null
  // A disabled host button rejects the click; do not count it as a press.
  if ((control as { disabled?: boolean }).disabled === true) return null
  return control
}

function wantsOpen(phase: string): boolean {
  return phase === THINK_ROW_RUNNING
}

function known(phase: string): boolean {
  return phase !== ''
}

export function mountReasoningFold(
  document: Document,
  report: (error: unknown) => void,
  observer: ProcessObserver,
): Disposer {
  let released = false
  let pending = false
  let pressing = false
  let composing = false
  const touchedIn = new WeakMap<Element, string>()
  const attemptedIn = new WeakMap<Element, string>()
  const moved = new Map<Element, Moved>()

  const press = (control: HTMLElement): void => {
    const active = document.activeElement
    pressing = true
    try {
      control.click()
    } finally {
      pressing = false
    }
    // The host may focus its disclosure as part of the click. Put the reader
    // back where they were, but only while that node is still on the page.
    if (document.activeElement === control) {
      control.blur()
      if (active instanceof HTMLElement && active.isConnected) {
        active.focus({ preventScroll: true })
      }
    }
  }

  const phaseToPress = (row: Element): string | null => {
    if (!row.isConnected) return null
    const phase = stateOf(row)
    if (!known(phase)) return null
    // The reader's own choice wins for the rest of this phase.
    if (touchedIn.get(row) === phase) return null
    if (row.hasAttribute(THINK_ROW_EXPANDED) === wantsOpen(phase)) return null
    // One press per phase: a host that does not move must not be clicked on
    // every pass, or the two sides trade places.
    if (attemptedIn.get(row) === phase) return null
    return phase
  }

  const syncRow = (row: Element): void => {
    const phase = stateOf(row)
    // A changed phase starts a fresh stretch: old reader intent and old failed
    // attempts do not apply to the new one.
    if (touchedIn.get(row) !== undefined && touchedIn.get(row) !== phase) touchedIn.delete(row)
    if (attemptedIn.get(row) !== undefined && attemptedIn.get(row) !== phase) attemptedIn.delete(row)

    if (phaseToPress(row) === null) return
    if (composing) return
    const control = controlOf(row)
    if (control === null) return

    attemptedIn.set(row, phase)
    const from = row.hasAttribute(THINK_ROW_EXPANDED)
    press(control)
    const to = row.hasAttribute(THINK_ROW_EXPANDED)
    if (to === from) return
    const entry = moved.get(row)
    if (entry === undefined) {
      moved.set(row, { from, to, readerChanged: false })
      return
    }
    entry.to = to
    // Opened while running, closed when settled: the net effect is zero, and
    // teardown has nothing to restore.
    if (entry.to === entry.from) moved.delete(row)
  }

  const run = (): void => {
    pending = false
    if (released) return
    for (const row of document.querySelectorAll(ROW)) {
      try {
        syncRow(row)
      } catch (error) {
        // One broken row must not stop the rest of the transcript.
        report(error)
      }
    }
  }

  const schedule = (): void => {
    if (pending || released) return
    pending = true
    queueMicrotask(run)
  }

  const rememberReader = (event: Event): void => {
    if (released || pressing) return
    const target = event.target
    if (!(target instanceof Element)) return
    const row = target.closest(ROW)
    if (row === null) return
    const phase = stateOf(row)
    if (!known(phase)) return
    touchedIn.set(row, phase)
    const entry = moved.get(row)
    if (entry !== undefined) entry.readerChanged = true
  }

  const onCompositionStart = (): void => {
    composing = true
  }

  const onCompositionEnd = (): void => {
    composing = false
    schedule()
  }

  const interesting = (records: readonly MutationRecord[]): boolean => records.some(record => {
    if (record.type === 'attributes') {
      const target = record.target
      if (!(target instanceof Element)) return false
      return target.closest(ROW) !== null
    }
    for (const node of record.addedNodes) {
      if (!(node instanceof Element)) continue
      if (node.matches(ROW) || node.closest(ROW) !== null || node.querySelector(ROW) !== null) return true
    }
    return false
  })

  const unsubscribe = observer.subscribe(records => {
    if (interesting(records)) schedule()
  })
  document.addEventListener('click', rememberReader, true)
  document.addEventListener('keydown', rememberReader, true)
  document.addEventListener('compositionstart', onCompositionStart, true)
  document.addEventListener('compositionend', onCompositionEnd, true)
  run()

  return () => {
    if (released) return
    released = true
    unsubscribe()
    document.removeEventListener('click', rememberReader, true)
    document.removeEventListener('keydown', rememberReader, true)
    document.removeEventListener('compositionstart', onCompositionStart, true)
    document.removeEventListener('compositionend', onCompositionEnd, true)
    // Restore only rows that still sit in the state this adapter left them in;
    // a later reader change wins over the restore.
    for (const [row, entry] of [...moved].reverse()) {
      if (entry.readerChanged) continue
      if (!row.isConnected) continue
      if (row.hasAttribute(THINK_ROW_EXPANDED) !== entry.to) continue
      const control = controlOf(row)
      if (control === null) continue
      try {
        press(control)
      } catch (error) {
        report(error)
      }
    }
    moved.clear()
  }
}
