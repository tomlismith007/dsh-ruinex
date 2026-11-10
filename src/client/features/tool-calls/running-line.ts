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
import { themeLanguageOf } from '../../core/locale.ts'
import { hostSelectors } from '../../compat/host-dom.ts'
import { runningClock, runningPhrase, type RunningActivity } from './running-phrase.ts'

/** The host's elapsed-time words, e.g. `3分42秒` or `1m 20s`. */
function runningDuration(label: string): string {
  return label.match(/(?:\d+\s*(?:hours?|minutes?|seconds?|[hms]|小时|分钟|分|秒)\s*)+/iu)?.[0]?.trim() ?? ''
}

/** The host's own marker on the row it renders while a turn works. */
const ROW = '[data-chat-running]'
/** A streaming answer is the one activity the transcript itself publishes. */
const STREAMING = '[data-streaming]'

interface Written {
  readonly content: Element
  activity: RunningActivity
  phrase: string
  clock: string
}

export function mountRunningLine(document: Document, report: (error: unknown) => void): Disposer {
  const written = new Map<Element, Written>()
  const host = hostSelectors(document)
  let pending = false
  let released = false

  const language = (): 'zh' | 'en' => themeLanguageOf(document)

  const decorate = (row: Element) => {
    const content = row.querySelector(host.chatViewRunningContent)
    // Without the host's strip there is nowhere to put the line; leave the
    // host's own words untouched rather than dropping them for nothing.
    if (content === null) {
      restore(row)
      return
    }
    const activity: RunningActivity = document.querySelector(STREAMING) === null ? 'thinking' : 'reply'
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
    if (pending || released) return
    pending = true
    queueMicrotask(() => {
      pending = false
      if (released) return
      try {
        sweep()
      } catch (error) {
        report(error)
      }
    })
  }

  const observer = new MutationObserver(() => {
    schedule()
  })
  observer.observe(document.body, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ['data-chat-running', 'data-streaming'],
  })
  // The host row ticks its own clock; the ticker only covers a row whose text
  // changed without a character mutation the observer could see.
  const ticker = setInterval(schedule, 1000)
  schedule()

  return () => {
    released = true
    observer.disconnect()
    clearInterval(ticker)
    for (const row of [...written.keys()]) restore(row)
    document.documentElement.removeAttribute('data-dsc-running-active')
  }
}
