/**
 * A running tool row opens itself, until the reader takes over for that phase.
 *
 * The host owns every tool row (ADR 0023: the transcript draws its own rows and
 * the theme only decorates them). While a call runs the row's body is where the
 * command it is really executing sits, so this adapter presses the host's own
 * disclosure while the row reports a running phase, and presses it again when
 * the phase settles. `reasoning-fold.ts` does exactly this for thinking rows;
 * this is the same bargain for tool rows, through the same host hooks.
 *
 * The phases are the host's own: `data-state` runs `preparing` → `running` on
 * the row, and a client-side call reports `data-cordis-status="client-pending"`.
 * A reader click or keypress inside the row wins for the rest of that phase,
 * and a phase change starts a fresh stretch, so the next call may open again.
 *
 * Nothing is pressed while the reader is composing: the composer sits under the
 * transcript, and flipping disclosure under the cursor mid-word steals the
 * scroll position.
 */
import { CleanupScope } from '../../core/cleanup.ts'
import type { Disposer } from '../../core/cleanup.ts'
import { ANCHOR } from '../../compat/host-dom.ts'
import { createSurfaceObserver } from '../../compat/surface-observer.ts'

export const TOOL_ROW_EXPANDED = 'aria-expanded'
/** The host's own disclosure control inside a row. */
export const TOOL_ROW_CONTROL = ':is([data-disclosure-row], [data-sample="bash"])[aria-expanded]'

const ROW = ANCHOR.toolFlow

/** The phase a row reports about the call it holds. */
export type ToolPhase = 'preparing' | 'running' | 'pending' | 'settled'

interface Moved {
  readonly from: boolean
  to: boolean
  /** A reader pressed the row after this adapter did; leave it alone on teardown. */
  readerChanged: boolean
}

/**
 * Read the phase off the row. `null` means the row publishes nothing this
 * adapter understands, and it must stay alone.
 */
export function toolPhaseOf(row: Element): ToolPhase | null {
  const state = row.getAttribute('data-state')
  const cordis = row.getAttribute('data-cordis-status')
  if (state === 'running' || cordis === 'running') return 'running'
  if (state === 'preparing') return 'preparing'
  if (cordis === 'client-pending') return 'pending'
  if (state !== null || cordis !== null) return 'settled'
  return null
}

function phaseWantsOpen(phase: ToolPhase): boolean {
  return phase !== 'settled'
}

function expandedOf(row: Element): boolean {
  return row.querySelector(TOOL_ROW_CONTROL)?.getAttribute(TOOL_ROW_EXPANDED) === 'true'
}

function controlOf(row: Element): HTMLElement | null {
  if (row.closest('[data-variant="think"]') !== null || row.hasAttribute('hidden')) return null
  const control = row.querySelector<HTMLElement>(TOOL_ROW_CONTROL)
  if (control === null) return null
  if (control.hasAttribute('hidden') || control.getAttribute('aria-disabled') === 'true') return null
  // A disabled host button rejects the click; do not count it as a press.
  if ((control as { disabled?: boolean }).disabled === true) return null
  return control
}

export function mountToolRowOpen(document: Document, report: (error: unknown) => void): Disposer {
  const lifecycle = new CleanupScope(report)
  const control = new AbortController()
  lifecycle.add(() => control.abort())
  let pending = false
  let pressing = false
  let composing = false
  const touchedIn = new WeakMap<Element, ToolPhase>()
  const attemptedIn = new WeakMap<Element, ToolPhase>()
  const moved = new Map<Element, Moved>()

  const press = (element: HTMLElement): void => {
    const active = document.activeElement
    pressing = true
    try {
      element.click()
    } finally {
      pressing = false
    }
    // The host may focus its disclosure as part of the click. Put the reader
    // back where they were, but only while that node is still on the page.
    if (document.activeElement === element) {
      element.blur()
      if (active instanceof HTMLElement && active.isConnected) {
        active.focus({ preventScroll: true })
      }
    }
  }

  const phaseToPress = (row: Element, phase: ToolPhase): boolean => {
    // The reader's own choice wins for the rest of this phase.
    if (touchedIn.get(row) === phase) return false
    if (expandedOf(row) === phaseWantsOpen(phase)) return false
    // One press per phase: a host that does not move must not be clicked on
    // every pass, or the two sides trade places.
    if (attemptedIn.get(row) === phase) return false
    return true
  }

  const syncRow = (row: Element): void => {
    if (!row.isConnected) return
    const phase = toolPhaseOf(row)
    if (phase === null) return
    // A changed phase starts a fresh stretch: old reader intent and old failed
    // attempts do not apply to the new one.
    if (touchedIn.get(row) !== undefined && touchedIn.get(row) !== phase) touchedIn.delete(row)
    if (attemptedIn.get(row) !== undefined && attemptedIn.get(row) !== phase) attemptedIn.delete(row)

    if (!phaseToPress(row, phase)) return
    if (composing) return
    const element = controlOf(row)
    if (element === null) return

    attemptedIn.set(row, phase)
    const from = expandedOf(row)
    press(element)
    const to = expandedOf(row)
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
    const disclosure = target.closest(TOOL_ROW_CONTROL)
    if (disclosure === null) return
    const row = disclosure.closest(ROW)
    if (row === null) return
    if (controlOf(row) !== disclosure) return
    if (event.type === 'keydown') {
      const key = (event as KeyboardEvent).key
      if (key !== 'Enter' && key !== ' ' && key !== 'Spacebar') return
    }
    const phase = toolPhaseOf(row)
    if (phase === null) return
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
      return target.closest(ROW) !== null || target.matches(ROW)
    }
    const target = record.target instanceof Element ? record.target : record.target.parentElement
    if (target !== null && (target.closest(ROW) !== null || target.matches(ROW))) return true
    for (const node of record.addedNodes) {
      if (!(node instanceof Element)) continue
      if (node.matches(ROW) || node.closest(ROW) !== null || node.querySelector(ROW) !== null) return true
    }
    return false
  })

  const observer = createSurfaceObserver(document, report)
  if (observer === null) return () => {}
  lifecycle.add(() => observer.dispose())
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
      if (expandedOf(row) !== entry.to) continue
      const element = controlOf(row)
      if (element === null) continue
      try {
        press(element)
      } catch (error) {
        report(error)
      }
    }
    moved.clear()
  })
  return () => lifecycle.dispose()
}
