/**
 * The running line: the host's own running row, with the fish named on it.
 *
 * The host already renders one row while a turn works — its whale, its words,
 * its live region and its clock. This adapter writes the line marker on that
 * row and the phrase and clock on the row's own inline content strip, instead
 * of building a row of its own. `running-line.css` hides the host's words in
 * the strip and paints the phrase and clock from those attributes, so no host
 * node is moved, cloned or replaced, and React keeps owning every child it
 * rendered.
 *
 * The clock text is the host row's own (`3分42秒`, `1m 20s`); reading it keeps a
 * reopened turn showing the real elapsed time.
 */
import type { Disposer } from '../../core/cleanup.ts'
import { CleanupScope } from '../../core/cleanup.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { hostSelectors } from '../../compat/host-dom.ts'
import { createSurfaceObserver } from '../../compat/surface-observer.ts'
import { runningClock, runningPhrase, type RunningActivity } from './running-phrase.ts'

/** The host's elapsed-time words, e.g. `3分42秒` or `1m 20s`. */
function runningDuration(label: string): string {
  return label.match(/(?:\d+\s*(?:hours?|minutes?|seconds?|[hms]|小时|分钟|分|秒)\s*)+/iu)?.[0]?.trim() ?? ''
}

/** The host's own marker on the row it renders while a turn works. */
const ROW = '[data-chat-running]'
/** A streaming answer is the one activity the transcript itself publishes. */
const STREAMING = '[data-streaming]'
const TURN = 'data-chat-turn'

interface Written {
  readonly content: Element
  activity: RunningActivity
  phrase: string
  clock: string
}

function turnOf(element: Element): string | null {
  const own = element.getAttribute(TURN)
  if (own !== null) return own
  const nested = element.closest(`[${TURN}]`)?.getAttribute(TURN)
  if (nested !== undefined && nested !== null) return nested
  for (let sibling = element.previousElementSibling; sibling !== null; sibling = sibling.previousElementSibling) {
    const direct = sibling.getAttribute(TURN)
    if (direct !== null) return direct
    const descendant = sibling.querySelector(`[${TURN}]`)?.getAttribute(TURN)
    if (descendant !== undefined && descendant !== null) return descendant
  }
  return null
}

function streaming(element: Element): boolean {
  return element.isConnected && element.getAttribute('data-streaming') !== 'false'
}

/**
 * Read activity from this row's turn only. A row without a turn anchor has no
 * safe way to attribute a stream elsewhere, so it rests and keeps host words.
 */
function activityOf(row: Element): RunningActivity | null {
  if ([...row.querySelectorAll(STREAMING)].some(streaming)) return 'reply'
  const turn = turnOf(row)
  const scope = row.parentElement
  if (turn === null || scope === null) return null
  for (const marker of scope.querySelectorAll(STREAMING)) {
    if (streaming(marker) && turnOf(marker) === turn) return 'reply'
  }
  return 'thinking'
}

export function mountRunningLine(document: Document, report: (error: unknown) => void): Disposer {
  const written = new Map<Element, Written>()
  const host = hostSelectors(document)
  let pending = false
  const lifecycle = new CleanupScope(report)
  const control = new AbortController()
  lifecycle.add(() => control.abort())

  const language = (): 'zh' | 'en' => themeLanguageOf(document)

  const decorate = (row: Element) => {
    const content = row.querySelector(host.chatViewRunningContent)
    // Without the host's strip there is nowhere to put the line; leave the
    // host's own words untouched rather than dropping them for nothing.
    if (content === null) {
      restore(row)
      return
    }
    const activity = activityOf(row)
    if (activity === null) {
      restore(row)
      return
    }
    const phrase = runningPhrase(activity, language())
    const clock = runningClock(runningDuration(row.textContent ?? ''), language())
    const current = written.get(row)
    if (
      current !== undefined &&
      current.content === content &&
      current.activity === activity &&
      current.phrase === phrase &&
      current.clock === clock
    ) return
    if (current !== undefined && current.content !== content) restore(row)
    row.setAttribute('data-dsc-running-line', activity)
    content.setAttribute('data-dsc-running-phrase', phrase)
    content.setAttribute('data-dsc-running-clock', clock)
    written.set(row, { content, activity, phrase, clock })
  }

  const restore = (row: Element) => {
    const current = written.get(row)
    if (current === undefined) return
    written.delete(row)
    current.content.removeAttribute('data-dsc-running-phrase')
    current.content.removeAttribute('data-dsc-running-clock')
    row.removeAttribute('data-dsc-running-line')
  }

  const sweep = () => {
    for (const row of [...written.keys()]) {
      if (!row.isConnected || !row.hasAttribute('data-chat-running')) restore(row)
    }
    const rows = document.querySelectorAll(ROW)
    for (const row of rows) decorate(row)
    // The sheet only hides the host's words while the line is written; without
    // one the host's text comes back rather than vanishing.
    if (written.size > 0) document.documentElement.setAttribute('data-dsc-running-active', '')
    else document.documentElement.removeAttribute('data-dsc-running-active')
  }

  const schedule = () => {
    if (pending || control.signal.aborted) return
    pending = true
    queueMicrotask(() => {
      pending = false
      if (control.signal.aborted) return
      try {
        sweep()
      } catch (error) {
        report(error)
      }
    })
  }

  const observer = createSurfaceObserver(document, report)
  if (observer === null) return () => {}
  lifecycle.add(() => observer.dispose())
  lifecycle.add(observer.subscribe(records => {
    const relevant = records.some(record => {
      if (record.type === 'attributes') {
        return record.attributeName === 'data-streaming'
          || (record.target instanceof Element && record.target.closest(ROW) !== null)
      }
      const target = record.target instanceof Element ? record.target : record.target.parentElement
      if (target !== null && target.closest(ROW) !== null) return true
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (!(node instanceof Element)) continue
        if (node.matches(`${ROW}, ${STREAMING}`) || node.closest(ROW) !== null
          || node.querySelector(`${ROW}, ${STREAMING}`) !== null) return true
      }
      return false
    })
    if (relevant) schedule()
  }))
  // The host row ticks its own clock; the ticker only covers a row whose text
  // changed without a character mutation the observer could see.
  const ticker = setInterval(schedule, 1000)
  lifecycle.add(() => clearInterval(ticker))
  schedule()

  lifecycle.add(() => {
    for (const row of [...written.keys()]) restore(row)
    document.documentElement.removeAttribute('data-dsc-running-active')
  })
  return () => lifecycle.dispose()
}
