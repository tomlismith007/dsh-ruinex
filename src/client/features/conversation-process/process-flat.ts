/**
 * Folded work steps: one counted line over the row, and the rows one click away.
 *
 * A settled turn leaves its work open (the host opens the newest process group,
 * and a reference plugin expands every group by default). This adapter takes the
 * other road: once the work has settled, it folds the group through the host's
 * own disclosure button, and the header it leaves behind carries the figures the
 * host's title does not — how many thoughts, notes, calls and records the group
 * holds. A run the host does not group keeps its body open and still gets those
 * figures in the header. Only while the turn is still running does the group stay
 * open with the host's live words; a settled round folds even when it ended
 * without an answer, because the counted header still names the work — and an
 * unanswered group left open made every right-panel drag re-lay-out its whole
 * body (ADR 0037).
 *
 * Nothing here owns host state. The fold is a click on the host's button, kept
 * out of the reader's caret and scroll position; the reader's own click on the
 * same button is remembered per phase, so the adapter never fights the reader
 * inside one running or settled stretch. Teardown clicks back only the
 * disclosures this adapter moved, and only while they still sit there.
 *
 * Observation is deliberately narrow: the feature's single observer forwards
 * attribute changes and structural insertions, and each subscriber re-reads only
 * what it owns. Streaming text nodes never reach the pass.
 */
import { CleanupScope } from '../../core/cleanup.ts'
import type { Disposer } from '../../core/cleanup.ts'
import { ANCHOR } from '../../compat/host-dom.ts'
import type { ProcessObserver } from './observer.ts'
import { processPhase, type ConversationPhase } from './phase.ts'
import {
  compactSentence,
  countProcessRows,
  isSilent,
  summarySentence,
  type ProcessRow,
} from './process-summary.ts'

/** Set on the group while its header carries the counted sentence. */
export const SUMMARY_ATTRIBUTE = 'data-dsc-process-summary'
/** Set on the host's own header words, which the sheet hides while the sentence shows. */
export const WORDS_ATTRIBUTE = 'data-dsc-process-words'
export const SUMMARY_WORDS_ATTRIBUTE = 'data-dsc-process-summary-words'
/** Set on the hidden copy the sentence is measured against. */
export const SUMMARY_FIT_ATTRIBUTE = 'data-dsc-process-summary-fit'
export const SUMMARY_CLASS = 'dsc-process-summary'

const GROUP = ANCHOR.stepProcessGroup
const HEADER = ANCHOR.stepProcessHeader
const CONTENT = ANCHOR.stepProcessContent
const ROW = ANCHOR.chatFlowItem
const EXPANDED_MODE = 'data-group-expanded-mode'
const TURN_ATTRIBUTE = 'data-chat-turn'
const ANSWER_ROW = '[data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"])'

interface ReaderChoice {
  readonly phase: ConversationPhase
  readonly open: boolean
}

interface PressAttempt {
  readonly phase: ConversationPhase
  readonly open: boolean
}

/** The phase a group is in, read only from the host's own shimmer mark. */
export function phaseOf(button: Element): ConversationPhase {
  return processPhase(button.querySelector(ANCHOR.shimmer) !== null)
}

/** Whether the host itself asked for this group to stay expanded. */
export function expandedModeOf(group: Element): boolean {
  return group.hasAttribute(EXPANDED_MODE)
}

/** The host's own disclosure button for a group, when it renders one. */
export function headerOf(group: Element): HTMLButtonElement | null {
  return group.querySelector<HTMLButtonElement>(HEADER)
}

function turnOf(element: Element): string | null {
  return element.getAttribute(TURN_ATTRIBUTE)
    ?? element.closest(`[${TURN_ATTRIBUTE}]`)?.getAttribute(TURN_ATTRIBUTE)
    ?? null
}

/**
 * Whether the round this group belongs to has an answer row.
 *
 * Only a row outside every process group can be the round's answer: the note
 * inside the group is an assistant step too. Rows are compared by document
 * order rather than by a host marker, so a transcript that carries no turn key
 * still scopes the answer to what follows the group.
 */
export function answerFor(group: Element): boolean {
  const turn = turnOf(group)
  for (const row of group.ownerDocument.querySelectorAll(ANSWER_ROW)) {
    if (!row.isConnected || row.closest(GROUP) !== null) continue
    if (turn !== null) {
      if (turnOf(row) === turn) return true
      continue
    }
    // Bit 4 is DOCUMENT_POSITION_FOLLOWING: the row must follow the group.
    if ((group.compareDocumentPosition(row) & 4) === 0) continue
    return true
  }
  return false
}

/** The rows the counted sentence tallies: hidden rows and empty slots are not work. */
export function rowsOf(group: Element): ProcessRow[] {
  const content = group.querySelector(CONTENT)
  if (content === null) return []
  return [...content.children]
    .filter(row => row.matches(ROW) && !row.hasAttribute('hidden'))
    .map(row => ({
      kind: row.getAttribute('data-chat-flow-kind'),
      part: row.getAttribute('data-chat-group-part'),
    }))
}

/** The header's own wording: direct children of the button that are not the icon. */
export function wordingOf(button: Element): HTMLElement[] {
  return [...button.children].filter(
    child => child.getAttribute('aria-hidden') !== 'true'
      && child.getAttribute(SUMMARY_WORDS_ATTRIBUTE) === null,
  ) as HTMLElement[]
}

/** Whether the full sentence still fits the room the host's wording had. */
export function fitsFull(fullWidth: number, available: number): boolean {
  return available <= 0 || fullWidth <= available
}

/**
 * Click a host disclosure to a state, and nothing else.
 *
 * A disabled button is the host saying the fold is not available; a button
 * already in the target state needs no click. The host focuses the disclosure
 * it toggles, so the caret and the scroll position are handed back afterwards.
 */
export function pressDisclosure(button: HTMLButtonElement, open: boolean): void {
  if (button.disabled) return
  if (open === (button.getAttribute('aria-expanded') === 'true')) return
  const document = button.ownerDocument
  const focused = document.activeElement
  button.click()
  if (document.activeElement === button) {
    button.blur()
    if (focused !== null && focused.isConnected && 'focus' in focused) {
      (focused as HTMLElement).focus({ preventScroll: true })
    }
  }
}

function summarySpan(group: Element): HTMLElement | null {
  return group.querySelector<HTMLElement>(`[${SUMMARY_WORDS_ATTRIBUTE}]`)
}

export function mountProcessFlat(
  document: Document,
  report: (error: unknown) => void,
  observer: ProcessObserver,
): Disposer {
  const lifecycle = new CleanupScope(report)
  const control = new AbortController()
  lifecycle.add(() => control.abort())
  let reentrant = false
  const choices = new WeakMap<Element, ReaderChoice>()
  const phases = new WeakMap<Element, ConversationPhase>()
  const attempts = new WeakMap<Element, PressAttempt>()
  const moved: { button: HTMLButtonElement; from: boolean }[] = []

  const move = (button: HTMLButtonElement, from: boolean) => {
    if (moved.some(entry => entry.button === button)) return
    moved.push({ button, from })
  }

  const press = (button: HTMLButtonElement, open: boolean) => {
    reentrant = true
    try {
      pressDisclosure(button, open)
    } finally {
      reentrant = false
    }
  }

  const clearSummary = (group: Element) => {
    if (!group.hasAttribute(SUMMARY_ATTRIBUTE)) return
    group.removeAttribute(SUMMARY_ATTRIBUTE)
    summarySpan(group)?.remove()
    for (const words of group.querySelectorAll(`[${WORDS_ATTRIBUTE}]`)) {
      words.removeAttribute(WORDS_ATTRIBUTE)
    }
  }

  const writeSummary = (group: Element, button: HTMLButtonElement) => {
    const counts = countProcessRows(rowsOf(group))
    if (isSilent(counts)) {
      clearSummary(group)
      return
    }
    const full = summarySentence(counts)
    let span = summarySpan(group)
    if (span === null) {
      for (const words of wordingOf(button)) words.setAttribute(WORDS_ATTRIBUTE, '')
      span = document.createElement('span')
      span.className = SUMMARY_CLASS
      span.setAttribute(SUMMARY_WORDS_ATTRIBUTE, '')
      span.textContent = full
      button.append(span)
    } else if (span.textContent !== full) {
      span.textContent = full
    }
    if (!group.hasAttribute(SUMMARY_ATTRIBUTE)) group.setAttribute(SUMMARY_ATTRIBUTE, '')
    // Measure against the room the host's own words had. A document without a
    // browsing context lays nothing out; the full sentence stays.
    const label = wordingOf(button)[0]?.parentElement ?? null
    const labelWidth = label?.clientWidth ?? 0
    const available = labelWidth > 0 ? labelWidth : button.clientWidth
    if (available <= 0) return
    const measure = document.createElement('span')
    measure.className = `${SUMMARY_CLASS}-measure`
    measure.setAttribute(SUMMARY_FIT_ATTRIBUTE, '')
    measure.setAttribute('aria-hidden', 'true')
    measure.textContent = full
    button.append(measure)
    try {
      if (fitsFull(measure.getBoundingClientRect().width, available)) return
      span.textContent = compactSentence(counts)
    } finally {
      measure.remove()
    }
  }

  const passGroup = (group: Element) => {
    if (!group.isConnected) return
    const button = headerOf(group)
    if (button === null) return
    // The host does not fold an ungrouped run; its body stays open. The header
    // still gets the figures: the host's own sentence names kinds, never amounts.
    if (expandedModeOf(group)) {
      writeSummary(group, button)
      return
    }
    const phase = phaseOf(button)
    // Choices belong to one stretch of the turn: when the phase changes the
    // adapter decides again, and a press that once failed may be retried.
    if (phases.get(group) !== phase) {
      phases.set(group, phase)
      choices.delete(group)
      attempts.delete(group)
    }
    const open = button.getAttribute('aria-expanded') === 'true'
    const choice = choices.get(group)
    const desired = choice !== undefined
      ? choice.open
      : phase === 'running'
    if (open !== desired) {
      const tried = attempts.get(group)
      // One press per state and phase: if the host does not move, pressing
      // again on every pass only makes the two sides trade places.
      if (tried === undefined || tried.phase !== phase || tried.open !== desired) {
        move(button, open)
        attempts.set(group, { phase, open: desired })
        press(button, desired)
      }
    } else {
      attempts.delete(group)
    }
    // The counted sentence belongs to the settled group, whether the reader has
    // it open or closed: opening the rows must not swap the header's wording.
    // A running group keeps the host's own words, which carry the live activity.
    if (phase === 'running') clearSummary(group)
    else writeSummary(group, button)
  }

  const structural = (record: MutationRecord): boolean => {
    for (const node of record.addedNodes) {
      if (node.nodeType !== 1) continue
      const element = node as Element
      if (typeof element.matches !== 'function') continue
      // The counted sentence is this adapter's own output. Treating it as
      // transcript structure would schedule another pass for every write.
      if (element.matches(`.${SUMMARY_CLASS}, .${SUMMARY_CLASS}-measure, [${SUMMARY_WORDS_ATTRIBUTE}], [${SUMMARY_FIT_ATTRIBUTE}]`)) continue
      if (element.closest(`.${SUMMARY_CLASS}, .${SUMMARY_CLASS}-measure, [${SUMMARY_WORDS_ATTRIBUTE}], [${SUMMARY_FIT_ATTRIBUTE}]`) !== null) continue
      if (element.matches(`${ROW}, ${GROUP}`)) return true
      if (element.closest(HEADER) !== null) return true
      if (element.querySelector(GROUP) !== null) return true
      if (element.querySelector(ROW) !== null && element.closest(CONTENT) === null) return true
    }
    return false
  }

  const interesting = (records: readonly MutationRecord[]): boolean => records.some(record => (
    record.type === 'attributes'
      ? (record.target as Element).closest?.(GROUP) !== null
      : structural(record)
  ))

  const run = () => {
    if (control.signal.aborted) return
    for (const group of document.querySelectorAll(GROUP)) {
      try {
        passGroup(group)
      } catch (error) {
        report(error)
      }
    }
  }

  const onReaderClick = (event: Event) => {
    if (control.signal.aborted) return
    if (reentrant) return
    const target = event.target as Element | null
    if (target === null || typeof target.closest !== 'function') return
    const button = target.closest(HEADER)
    if (button === null) return
    const group = button.closest(GROUP)
    if (group === null || expandedModeOf(group)) return
    choices.set(group, {
      phase: phaseOf(button),
      // Capture runs before the host's handler, so the open state is still the old one.
      open: button.getAttribute('aria-expanded') !== 'true',
    })
  }

  lifecycle.add(observer.subscribe(records => {
    if (interesting(records)) run()
  }))
  document.addEventListener('click', onReaderClick, true)
  lifecycle.add(() => document.removeEventListener('click', onReaderClick, true))
  run()

  lifecycle.add(() => {
    // Put each moved disclosure back where it was, but only while it still sits
    // where this adapter left it; a later reader click wins over the restore.
    for (const entry of [...moved].reverse()) {
      if (!entry.button.isConnected || entry.button.disabled) continue
      if ((entry.button.getAttribute('aria-expanded') === 'true') === entry.from) continue
      try {
        press(entry.button, entry.from)
      } catch (error) {
        report(error)
      }
    }
    moved.length = 0
    for (const group of document.querySelectorAll(GROUP)) {
      group.removeAttribute(SUMMARY_ATTRIBUTE)
      summarySpan(group)?.remove()
      for (const words of group.querySelectorAll('[' + WORDS_ATTRIBUTE + ']')) {
        words.removeAttribute(WORDS_ATTRIBUTE)
      }
    }
  })
  return () => lifecycle.dispose()
}
