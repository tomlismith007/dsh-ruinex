/**
 * The running line: the host's blue running row, carried by the run's own row.
 *
 * `compat/tool-call-groups.ts` marks the trailing run's disclosure with
 * `data-dsc-running-line` while the turn is working through it, so the line is
 * already where the reader is looking — no host node is moved. This module adds
 * what a bare toggle cannot say for itself: the activity phrase (大肥鱼…), the
 * host's whale icon (cloned from the native row, which stays in the DOM, merely
 * hidden by CSS) and the elapsed clock (the native row's own text is still the
 * only time source, so reopening a turn already in progress shows the real
 * duration).
 *
 * The native row keeps its aria-live region; the phrase carries the same role,
 * so a screen reader hears the activity change without a second region.
 */
import type { Disposer } from '../../core/cleanup.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { hostSelectors } from '../../compat/host-dom.ts'
import { runningClock, runningPhrase, type RunningActivity } from './running-phrase.ts'
import { runningDuration } from '../../compat/running-status.ts'

const LINE = '[data-dsc-tool-group-toggle][data-dsc-running-line]'
/** Anything this module writes itself; its own mutations must not re-enter. */
const OWNED = '[data-dsc-running-clock], [data-dsc-running-icon], [data-dsc-running-phrase]'

interface Decoration {
  icon: Element | null
  phrase: HTMLElement
  clock: HTMLElement
}

export function mountRunningLine(document: Document, report: (error: unknown) => void): Disposer {
  const host = hostSelectors(document)
  const decorations = new Map<Element, Decoration>()
  let pending = false
  let released = false

  const language = (): 'zh' | 'en' => themeLanguageOf(document)
  const hostRow = (): Element | null => document.querySelector(host.chatViewRunning)

  const decorate = (line: Element) => {
    const row = hostRow()
    const chevron = line.querySelector('[data-dsc-tool-group-chevron]')
    let decoration = decorations.get(line)
    if (decoration === undefined) {
      const phrase = document.createElement('span')
      phrase.setAttribute('data-dsc-running-phrase', '')
      phrase.setAttribute('role', 'status')
      const clock = document.createElement('span')
      clock.setAttribute('data-dsc-running-clock', '')
      clock.setAttribute('aria-hidden', 'true')
      decoration = { icon: null, phrase, clock }
      decorations.set(line, decoration)
    }
    // The native row is hidden, so its aria-live region is out of the tree; the
    // phrase becomes the live region that reports the activity change.
    const activity = (line.getAttribute('data-dsc-running-line') ?? '') as RunningActivity
    const text = runningPhrase(activity, language())
    if (decoration.phrase.textContent !== text) decoration.phrase.textContent = text
    if (decoration.phrase.parentElement !== line) line.insertBefore(decoration.phrase, chevron)
    // The host row can render after the run's row; retry the icon on later sweeps.
    if (decoration.icon === null && row !== null) {
      const icon = row.querySelector(host.chatViewRunningIcon)
      if (icon !== null) {
        const clone = icon.cloneNode(true) as Element
        clone.setAttribute('data-dsc-running-icon', '')
        clone.setAttribute('aria-hidden', 'true')
        line.insertBefore(clone, line.firstChild)
        decoration.icon = clone
      }
    }
    if (decoration.clock.parentElement !== line) line.insertBefore(decoration.clock, chevron)
    const time = runningClock(runningDuration(row?.textContent ?? ''), language())
    if (decoration.clock.textContent !== time) decoration.clock.textContent = time
  }

  const detach = (line: Element, decoration: Decoration) => {
    decoration.icon?.remove()
    decoration.phrase.remove()
    decoration.clock.remove()
    decorations.delete(line)
  }

  const sweep = () => {
    for (const [line, decoration] of decorations) {
      if (!line.isConnected || !line.hasAttribute('data-dsc-running-line')) detach(line, decoration)
    }
    const lines = document.querySelectorAll(LINE)
    for (const line of lines) decorate(line)
    // The host row is hidden only while a line stands in for it: if grouping
    // ever fails, the native indicator comes back rather than vanishing.
    if (lines.length > 0) document.documentElement.setAttribute('data-dsc-running-active', '')
    else if (document.documentElement.hasAttribute('data-dsc-running-active')) {
      document.documentElement.removeAttribute('data-dsc-running-active')
    }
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

  const observer = new MutationObserver(records => {
    for (const record of records) {
      const node = record.target.nodeType === 1 ? record.target as Element : record.target.parentElement
      if (node?.closest(OWNED)) continue
      schedule()
      return
    }
  })
  observer.observe(document.body, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ['data-dsc-running-line', 'data-chat-running'],
  })
  // The native row ticks its own clock; this one only covers a hidden or late row.
  const ticker = setInterval(schedule, 1000)
  schedule()

  return () => {
    released = true
    observer.disconnect()
    clearInterval(ticker)
    for (const [line, decoration] of decorations) detach(line, decoration)
    document.documentElement.removeAttribute('data-dsc-running-active')
  }
}
