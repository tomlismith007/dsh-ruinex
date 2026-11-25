/**
 * Which transcript rows the stylesheet may skip, and when.
 *
 * A row arriving is laid out at its real size by the frame that follows, and
 * `contain-intrinsic-size: auto` remembers that height; the mark goes on the
 * frame after, and only then may the row be skipped, standing at the height it
 * really has. Marking a row before that layout would stand it at the fallback
 * height, and the scrollbar would move as the reader reached it.
 *
 * A change of the column's width rewraps every row, so every mark comes off,
 * every row is laid out once at the new width, and the marks go back. A width
 * that is still moving — a sidebar opening or closing, a divider dragged, a
 * window resized — is not the layout the rows will be laid out at, so the relay
 * waits for the width to stand still: the moving column costs the transcript one
 * relay at the end instead of a full layout of every row on every report.
 *
 * A row the host mounts again — the same messages on a session switch — carries
 * the height it had last time before its first layout of that mount
 * (`row-heights.ts`), so it is skipped from the first frame instead of being
 * laid out only to be skipped afterwards. A height holds only for the layout it
 * was taken at, so a width change drops every one of them.
 *
 * Rows the host measures, hides or is still writing stay unmarked: a user row and
 * the round's answer row, a row under `hidden` (a folded group's body), and a row
 * whose text is still streaming. Marking those would either stand them at a stale
 * height or crop something the host depends on.
 *
 * This is a port of `dsh-claude-style`'s row-skip policy, adapted to this repo's
 * observer and frame helpers. The reference's dynamic marks are what keep a
 * moving column cheap; a static `content-visibility` rule applied to every row
 * from the start was measured not to help an expanded work-step group.
 */
import type { Disposer } from '../../core/cleanup.ts'
import { frameScheduler } from '../../compat/frame.ts'
import { createSurfaceObserver } from '../../compat/surface-observer.ts'
import { ANCHOR } from '../../compat/host-dom.ts'
import { createRowHeightCache, rowHeightKey } from './row-heights.ts'

/** The mark a row carries once it has been laid out at its real size. */
export const ROW_SKIP_ATTRIBUTE = 'data-dsc-row-skip'

/** The inline length the mark stands at: `auto` remembers the row's real height. */
export const ROW_SKIP_LENGTH_PROPERTY = 'contain-intrinsic-size'

/** How long the column's width stands still before every row is relayed. */
export const WIDTH_SETTLE_MS = 140

/** A row whose body is still growing keeps no measured height. */
const STREAMING_SELECTOR = '[data-streaming]:not([data-streaming="false"])'
const HIDDEN_SELECTOR = '[hidden]'
/** A floating bubble inside a row is clipped by skipped paint containment. */
const TOOLTIP_SELECTOR = '[role="tooltip"]'
const PROCESS_MEMBER_ATTRIBUTE = 'data-turn-process-member'
const PROCESS_HIDDEN_ATTRIBUTE = 'data-turn-process-hidden'
const ANSWER_KIND = 'assistant-step'
const USER_KIND = 'user'

const ROW_SELECTOR = ANCHOR.chatFlowItem

interface Mark {
  /** The inline length the row carried before the mark, restored on release. */
  readonly previousLength: string
}

/**
 * Keep the transcript's rows skippable only where the host has finished laying
 * them out at the current column width.
 *
 * @param document - renderer document carrying the Conversation page.
 * @param report - sink for observer failures; the transcript stays usable.
 * @returns disposer that removes every mark, observer and timer.
 */
export function mountRowSkip(document: Document, report: (error: unknown) => void): Disposer {
  const view = document.defaultView
  if (view === null) return () => {}
  const ElementType = view.Element
  const rows = () => [...document.querySelectorAll<HTMLElement>(ROW_SELECTOR)]
  const heights = createRowHeightCache()
  const marks = new Map<HTMLElement, Mark>()
  let waiting = new Set<HTMLElement>()
  let scroller: HTMLElement | null = null
  let stopWidth: Disposer | null = null
  let settleTimer: number | null = null
  let width = 0
  let phase: 'idle' | 'first' | 'second' = 'idle'
  let stopped = false

  const isStreaming = (row: Element): boolean => row.closest(STREAMING_SELECTOR) !== null
    || row.querySelector(STREAMING_SELECTOR) !== null

  const isRendered = (row: HTMLElement): boolean => {
    if (!row.isConnected) return false
    if (row.matches(HIDDEN_SELECTOR) || row.closest(HIDDEN_SELECTOR) !== null) return false
    const check = (row as HTMLElement & { checkVisibility?: () => boolean }).checkVisibility
    if (typeof check !== 'function') return true
    try {
      return check.call(row)
    } catch {
      return true
    }
  }

  /** A row the host measures, hides, or is still writing must keep its real layout. */
  const isEligible = (row: HTMLElement): boolean => {
    if (!row.isConnected) return false
    const kind = row.getAttribute('data-chat-flow-kind') ?? ''
    if (kind === USER_KIND) return false
    if (kind === ANSWER_KIND && !row.hasAttribute(PROCESS_MEMBER_ATTRIBUTE)) return false
    if (row.hasAttribute(PROCESS_HIDDEN_ATTRIBUTE)) return false
    if (row.matches(HIDDEN_SELECTOR) || row.closest(HIDDEN_SELECTOR) !== null) return false
    if (isStreaming(row)) return false
    if (row.querySelector(TOOLTIP_SELECTOR) !== null) return false
    return true
  }

  const mark = (row: HTMLElement, height: number): void => {
    if (marks.has(row)) return
    const length = `${Math.max(1, Math.round(height * 10) / 10)}px`
    const previousLength = row.style.getPropertyValue(ROW_SKIP_LENGTH_PROPERTY)
    marks.set(row, { previousLength })
    row.style.setProperty(ROW_SKIP_LENGTH_PROPERTY, `auto ${length}`)
    // The size must be readable in the frame the mark lands; the stylesheet's
    // marker rule then skips the row's contents.
    row.setAttribute(ROW_SKIP_ATTRIBUTE, '')
  }

  const unmark = (row: HTMLElement): void => {
    const held = marks.get(row)
    if (held === undefined) return
    marks.delete(row)
    row.removeAttribute(ROW_SKIP_ATTRIBUTE)
    if (held.previousLength === '') row.style.removeProperty(ROW_SKIP_LENGTH_PROPERTY)
    else row.style.setProperty(ROW_SKIP_LENGTH_PROPERTY, held.previousLength)
  }

  const applyCached = (row: HTMLElement): boolean => {
    if (marks.has(row) || !isEligible(row) || !isRendered(row)) return false
    const key = rowHeightKey(row)
    if (key === null) return false
    const height = heights.get(key)
    if (height === undefined) return false
    mark(row, height)
    return true
  }

  /**
   * Mark rows two frames on: the first frame's layout is the one that lays them
   * out unmarked; the read comes after it, and the marks land in the next frame.
   */
  const frames = frameScheduler(() => {
    if (stopped) return
    if (phase === 'first') {
      phase = 'second'
      frames.schedule()
      return
    }
    phase = 'idle'
    const queued = waiting
    waiting = new Set()
    const measured: { row: HTMLElement; height: number }[] = []
    for (const row of queued) {
      if (!isEligible(row) || !isRendered(row)) continue
      const height = row.getBoundingClientRect().height
      if (!Number.isFinite(height) || height <= 0.5) continue
      measured.push({ row, height })
    }
    // Every read is done before any mark is written, so the pass costs one
    // layout rather than one per row.
    for (const { row, height } of measured) {
      mark(row, height)
      const key = rowHeightKey(row)
      if (key !== null) heights.set(key, height)
    }
    // Rows that arrived during the two frames wait for the next round.
    if (waiting.size > 0) schedule()
  }, view)

  const schedule = (): void => {
    if (stopped || phase !== 'idle') return
    phase = 'first'
    frames.schedule()
  }

  const relayAll = (): void => {
    heights.clear()
    for (const row of [...marks.keys()]) unmark(row)
    for (const row of rows()) waiting.add(row)
    schedule()
  }

  const armSettle = (): void => {
    if (settleTimer !== null) view.clearTimeout(settleTimer)
    settleTimer = view.setTimeout(() => {
      settleTimer = null
      relayAll()
    }, WIDTH_SETTLE_MS)
  }

  const onWidth = (inline: number): void => {
    if (!Number.isFinite(inline) || inline <= 0) return
    if (width === 0) {
      width = inline
      return
    }
    if (Math.abs(inline - width) < 0.5) return
    width = inline
    armSettle()
  }

  const followScroller = (): void => {
    const next = document.querySelector<HTMLElement>(ANCHOR.conversationScroll)
    if (next === scroller) return
    stopWidth?.()
    stopWidth = null
    scroller = next
    if (next === null) return
    const initial = next.clientWidth
    if (initial > 0) {
      width = initial
    }
    const Resize = view.ResizeObserver
    if (typeof Resize === 'function') {
      const observer = new Resize(entries => {
        const entry = entries[entries.length - 1]
        if (entry !== undefined) onWidth(entry.contentRect.width)
      })
      observer.observe(next)
      stopWidth = () => observer.disconnect()
      return
    }
    const onResize = (): void => {
      if (scroller !== next) return
      onWidth(next.clientWidth)
    }
    view.addEventListener('resize', onResize)
    stopWidth = () => view.removeEventListener('resize', onResize)
  }

  const unmarkUnder = (target: Element): void => {
    const under = target.matches(ROW_SELECTOR)
      ? [target, ...target.querySelectorAll<HTMLElement>(ROW_SELECTOR)]
      : [...target.querySelectorAll<HTMLElement>(ROW_SELECTOR)]
    for (const row of under) {
      const element = row as HTMLElement
      if (marks.has(element)) unmark(element)
      waiting.add(element)
    }
  }

  const onRecords = (records: readonly MutationRecord[]): void => {
    if (stopped) return
    let added = false
    let touched = false
    for (const record of records) {
      if (record.type === 'attributes') {
        const name = record.attributeName
        if (name !== 'hidden' && name !== 'data-streaming') continue
        const target = record.target
        if (!(target instanceof ElementType)) continue
        if (name === 'hidden') {
          unmarkUnder(target)
          touched = true
          continue
        }
        const row = target.closest<HTMLElement>(ROW_SELECTOR)
        if (row === null) continue
        if (isStreaming(row)) unmark(row)
        else waiting.add(row)
        touched = true
        continue
      }
      if (record.type !== 'childList') continue
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue
        const element = node as Element
        if (element.matches(TOOLTIP_SELECTOR) || element.querySelector(TOOLTIP_SELECTOR) !== null) {
          const holder = element.closest<HTMLElement>(ROW_SELECTOR)
          if (holder !== null) {
            unmark(holder)
            waiting.delete(holder)
          }
        }
        const candidates = element.matches(ROW_SELECTOR)
          ? [element, ...element.querySelectorAll<HTMLElement>(ROW_SELECTOR)]
          : [...element.querySelectorAll<HTMLElement>(ROW_SELECTOR)]
        for (const row of candidates) {
          const candidate = row as HTMLElement
          if (applyCached(candidate)) continue
          waiting.add(candidate)
          added = true
        }
      }
      for (const node of record.removedNodes) {
        if (node.nodeType !== 1) continue
        const element = node as Element
        if (!element.matches(TOOLTIP_SELECTOR) && element.querySelector(TOOLTIP_SELECTOR) === null) continue
        const target = record.target
        if (!(target instanceof ElementType)) continue
        const holder = target.closest<HTMLElement>(ROW_SELECTOR)
        if (holder === null) continue
        waiting.add(holder)
        added = true
      }
    }
    followScroller()
    if (added || touched) schedule()
  }

  const collect = (): void => {
    followScroller()
    for (const row of rows()) {
      if (row.hasAttribute(ROW_SKIP_ATTRIBUTE)) continue
      if (applyCached(row)) continue
      waiting.add(row)
    }
    schedule()
  }

  const surface = createSurfaceObserver(document, report)
  const releaseSurface = surface?.subscribe(onRecords) ?? null
  collect()

  return () => {
    if (stopped) return
    stopped = true
    phase = 'idle'
    frames.cancel()
    if (settleTimer !== null) view.clearTimeout(settleTimer)
    settleTimer = null
    stopWidth?.()
    stopWidth = null
    releaseSurface?.()
    surface?.dispose()
    for (const row of [...marks.keys()]) unmark(row)
    marks.clear()
    waiting.clear()
    heights.clear()
    scroller = null
  }
}
