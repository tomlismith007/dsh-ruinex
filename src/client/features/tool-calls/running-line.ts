/**
 * The running line: the host's own running row, with the fish named on it.
 *
 * The host already renders one row while a turn works — its whale, its words,
 * its live region and its clock. This adapter writes the line marker on that
 * row and the phrase and clock on the row's own inline content strip, instead
 * of building a row of its own. `running-line.css` hides the host's words in
 * the strip and paints the phrase and clock from those attributes, so no host
 * node is moved, cloned or replaced, and React keeps owning every child it
 * rendered (ADR 0023).
 *
 * What it says: the host chat target publishes the open turn's newest activity
 * (reasoning, reply, the running call), so a started call names its file or its
 * own description. A host without that target keeps the DOM reading — thinking
 * while the answer is open, writing once reply text streams. A word stands for
 * at least a second (`line-state.ts`) so the line does not flicker, and a turn
 * that has sat open with nothing to say for ten seconds says 暂未响应.
 *
 * The clock text is the host row's own (`3分42秒`, `1m 20s`); reading it keeps a
 * reopened turn showing the real elapsed time.
 */
import type { Disposer } from '../../core/cleanup.ts'
import { CleanupScope } from '../../core/cleanup.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { hostSelectors } from '../../compat/host-dom.ts'
import { createSurfaceObserver } from '../../compat/surface-observer.ts'
import { EMPTY_RUNNING_READING, type RunningLinePort, type RunningLineReading } from '../../contracts/running-line.ts'
import {
  activityWords,
  copyOf,
  OVERTIME_KEY,
  type ActivityWords,
  type ThemeLanguage,
} from './activity.ts'
import { WAIT_OVERTIME_MS, wordForPass, type PassReading, type RowWords } from './line-state.ts'
import { runningClock, runningPhrase } from './running-phrase.ts'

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
  activity: string
  phrase: string
  clock: string
  waiting: string
  words: RowWords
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
function activityOf(row: Element): 'thinking' | 'reply' | null {
  if ([...row.querySelectorAll(STREAMING)].some(streaming)) return 'reply'
  const turn = turnOf(row)
  const scope = row.parentElement
  if (turn === null || scope === null) return null
  for (const marker of scope.querySelectorAll(STREAMING)) {
    if (streaming(marker) && turnOf(marker) === turn) return 'reply'
  }
  return 'thinking'
}

/**
 * Whether the host's reading is about this row's turn. The reading names the
 * turn as a number and the row as the host spells it (`7`, `turn-7`); an
 * anchorless row takes the reading, because the target already names the
 * conversation and there is nothing in the DOM to contradict it.
 */
function readingFor(row: Element, reading: RunningLineReading): RunningLineReading | null {
  if (reading.turn === null) return null
  const turn = turnOf(row)
  if (turn === null) return reading
  const numeric = Number.parseInt(turn.replace(/\D+/gu, ''), 10)
  return Number.isFinite(numeric) && numeric === reading.turn ? reading : null
}

/** The activity name the stylesheet and the tests read off the row. */
function activityName(words: ActivityWords | null, reading: RunningLineReading): string {
  if (words?.aboutCall !== undefined) return 'tools'
  if (reading.newestKind === 'reasoning') return 'thinking'
  if (reading.newestKind === null) return 'thinking'
  if (reading.newestKind === 'tool-call') return 'tools'
  return 'reply'
}

/**
 * What this pass would like to say. The call's own detail is `detail`, the
 * model's own clause is `own`, and a plain state is `word`; the fallback names
 * the fish when the host publishes nothing.
 */
function passOf(words: ActivityWords | null, fallback: string, language: ThemeLanguage): PassReading {
  if (words === null) return { word: fallback, own: false, detail: null, onCall: false, host: fallback }
  if (words.key === null) {
    return { word: words.text ?? fallback, own: true, detail: null, onCall: false, host: fallback }
  }
  const word = copyOf(words.key, language, words.params)
  if (words.aboutCall === 'detail') return { word: null, own: false, detail: word, onCall: false, host: fallback }
  if (words.aboutCall === 'generic') return { word, own: false, detail: null, onCall: true, host: fallback }
  return { word, own: false, detail: null, onCall: false, host: fallback }
}

export function mountRunningLine(
  document: Document,
  report: (error: unknown) => void,
  reading: RunningLinePort | null = null,
): Disposer {
  const written = new Map<Element, Written>()
  const host = hostSelectors(document)
  let pending = false
  const lifecycle = new CleanupScope(report)
  const control = new AbortController()
  lifecycle.add(() => control.abort())

  const language = (): ThemeLanguage => themeLanguageOf(document)

  const overtimeOf = (readingNow: RunningLineReading): boolean => {
    if (readingNow.turn === null || readingNow.startTime === null) return false
    if (readingNow.call !== null || readingNow.newestKind !== null) return false
    return Date.now() - readingNow.startTime >= WAIT_OVERTIME_MS
  }

  const decorate = (row: Element) => {
    const content = row.querySelector(host.chatViewRunningContent)
    // Without the host's strip there is nowhere to put the line; leave the
    // host's own words untouched rather than dropping them for nothing.
    if (content === null) {
      restore(row)
      return
    }
    const now = Date.now()
    const readingNow = reading?.read() ?? EMPTY_RUNNING_READING
    const precise = readingFor(row, readingNow)
    const dom = activityOf(row)
    if (precise === null && dom === null) {
      restore(row)
      return
    }

    const lang = language()
    const words = precise === null ? null : activityWords(precise)
    const fallback = runningPhrase(dom ?? 'thinking', lang)
    const pass = passOf(words, fallback, lang)
    const current = written.get(row)
    // The DOM reading is the host's own authoritative signal (the answer is
    // streaming or it is not), so it lands at once. Only the chat target's
    // per-call wording flickers enough to need the one-second lock.
    const state: RowWords = precise === null
      ? { standing: { word: pass.host, until: 0 } }
      : wordForPass(pass, current?.words, now)
    const phrase = state.standing.word
    const clock = runningClock(runningDuration(row.textContent ?? ''), lang)
    const waiting = precise !== null && overtimeOf(precise) ? copyOf(OVERTIME_KEY, lang) : ''
    const activity = precise === null ? dom ?? 'thinking' : activityName(words, precise)

    if (current === undefined) return write(row, content, { content, activity, phrase, clock, waiting, words: state })
    if (current.content !== content) {
      restore(row)
      return write(row, content, { content, activity, phrase, clock, waiting, words: state })
    }
    if (current.activity === activity && current.phrase === phrase
      && current.clock === clock && current.waiting === waiting) return
    write(row, content, { content, activity, phrase, clock, waiting, words: state })
  }

  const write = (row: Element, content: Element, next: Written) => {
    row.setAttribute('data-dsc-running-line', next.activity)
    content.setAttribute('data-dsc-running-phrase', next.phrase)
    content.setAttribute('data-dsc-running-clock', next.clock)
    if (next.waiting !== '') row.setAttribute('data-dsc-running-waiting', next.waiting)
    else row.removeAttribute('data-dsc-running-waiting')
    written.set(row, next)
  }

  const restore = (row: Element) => {
    const current = written.get(row)
    if (current === undefined) return
    written.delete(row)
    current.content.removeAttribute('data-dsc-running-phrase')
    current.content.removeAttribute('data-dsc-running-clock')
    row.removeAttribute('data-dsc-running-line')
    row.removeAttribute('data-dsc-running-waiting')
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
  // The host's chat target publishes a state change per announcement; the
  // ticker covers the row's own clock and the ten-second wait word.
  lifecycle.add(reading?.subscribe(schedule) ?? (() => {}))
  const ticker = setInterval(schedule, 1000)
  lifecycle.add(() => clearInterval(ticker))
  schedule()

  lifecycle.add(() => {
    for (const row of [...written.keys()]) restore(row)
    document.documentElement.removeAttribute('data-dsc-running-active')
  })
  return () => lifecycle.dispose()
}
