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
import { CleanupScope } from '../../core/cleanup.ts'
import type { Disposer } from '../../core/cleanup.ts'
import { ANCHOR } from '../../compat/host-dom.ts'
import type { ProcessObserver } from './observer.ts'
import {
  phaseWantsOpen,
  THINK_STATE_ATTRIBUTE,
  thoughtPhase,
  type ConversationPhase,
} from './phase.ts'

export const THINK_ROW_EXPANDED = 'data-expanded'

const ROW = ANCHOR.thinkRow
const CONTROL = ANCHOR.thinkRowControl

interface Moved {
  readonly from: boolean
  to: boolean
  /** A reader pressed the row after this adapter did; leave it alone on teardown. */
  readerChanged: boolean
}

function controlOf(row: Element): HTMLElement | null {
  const control = row.querySelector<HTMLElement>(CONTROL)
  if (control === null) return null
  // A disabled host button rejects the click; do not count it as a press.
  if ((control as { disabled?: boolean }).disabled === true) return null
  return control
}

export function mountReasoningFold(
  document: Document,
  report: (error: unknown) => void,
  observer: ProcessObserver,
): Disposer {
  const lifecycle = new CleanupScope(report)
  const control = new AbortController()
  lifecycle.add(() => control.abort())
  let pending = false
  let pressing = false
  let composing = false
  const touchedIn = new WeakMap<Element, ConversationPhase>()
  const attemptedIn = new WeakMap<Element, ConversationPhase>()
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

  const phaseToPress = (row: Element): ConversationPhase | null => {
    if (!row.isConnected) return null
    const phase = thoughtPhase(row.getAttribute(THINK_STATE_ATTRIBUTE))
    if (phase === 'unknown') return null
    // The reader's own choice wins for the rest of this phase.
    if (touchedIn.get(row) === phase) return null
    if (row.hasAttribute(THINK_ROW_EXPANDED) === phaseWantsOpen(phase)) return null
    // One press per phase: a host that does not move must not be clicked on
    // every pass, or the two sides trade places.
    if (attemptedIn.get(row) === phase) return null
    return phase
  }

  const syncRow = (row: Element): void => {
    const phase = thoughtPhase(row.getAttribute(THINK_STATE_ATTRIBUTE))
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
    if (control.signal.aborted) return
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
    if (pending || control.signal.aborted) return
    pending = true
    queueMicrotask(run)
  }

  const rememberReader = (event: Event): void => {
    if (control.signal.aborted || pressing) return
    const target = event.target
    if (!(target instanceof Element)) return
    const disclosure = target.closest(CONTROL)
    if (disclosure === null) return
    const row = disclosure.closest(ROW)
    if (row === null) return
    if (controlOf(row) !== disclosure) return
    if (event.type === 'keydown') {
      const key = (event as KeyboardEvent).key
      if (key !== 'Enter' && key !== ' ' && key !== 'Spacebar') return
    }
    const phase = thoughtPhase(row.getAttribute(THINK_STATE_ATTRIBUTE))
    if (phase === 'unknown') return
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

  lifecycle.add(observer.subscribe(records => {
    if (interesting(records)) schedule()
  }))
  document.addEventListener('click', rememberReader, true)
  document.addEventListener('keydown', rememberReader, true)
  document.addEventListener('compositionstart', onCompositionStart, true)
  document.addEventListener('compositionend', onCompositionEnd, true)
  lifecycle.add(() => document.removeEventListener('click', rememberReader, true))
  lifecycle.add(() => document.removeEventListener('keydown', rememberReader, true))
  lifecycle.add(() => document.removeEventListener('compositionstart', onCompositionStart, true))
  lifecycle.add(() => document.removeEventListener('compositionend', onCompositionEnd, true))
  run()

  lifecycle.add(() => {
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
  })
  return () => lifecycle.dispose()
}
