/**
 * The blank session's usage seat.
 *
 * The host's hero shell is `root > stack > (headline, body)` and the body is an
 * empty, stretched column under the greeting: the place content belongs. This
 * adapter keeps one seat in that body and re-seats it whenever the host rebuilds
 * the hero. The seat element is reused, so a mounted card survives the move
 * instead of losing its subtree.
 *
 * The hero entries in `host-dom.ts` are substring selectors: the shell module's
 * class prefix is only known once `host-build.ts` identifies the frame, which
 * happens after activation, so an exact authored class would miss on the boot
 * pass. The local name after the prefix is identical in every build.
 */
import type { Disposer } from '../../core/cleanup.ts'
import { frameScheduler } from '../../compat/frame.ts'
import { ANCHOR, hostSelectors } from '../../compat/host-dom.ts'
import { recordsIntroduce } from '../../compat/mutation-scope.ts'

/** Marker the card's stylesheet reads; also what the seat carries in the DOM. */
export const USAGE_SEAT_ATTR = 'data-dsc-usage-seat'

/** Vertical density marker derived from the blank session's remaining hero height. */
export const USAGE_HEIGHT_ATTR = 'data-dsc-usage-height'

export type UsageHeightTier = 'full' | 'compact' | 'tight' | 'summary'

/**
 * Pick the card's vertical tier from the free height left between the greeting
 * and the bottom Composer block.
 */
export function usageHeightTier(availableHeight: number): UsageHeightTier {
  if (availableHeight < 210) return 'summary'
  if (availableHeight < 260) return 'tight'
  if (availableHeight < 375) return 'compact'
  return 'full'
}

export interface UsageSeatBinding {
  /** The attached seat, or null once the blank session left the page. */
  onSeat(seat: HTMLElement | null): void
}

function measureHeight(element: Element): number {
  const rectHeight = element.getBoundingClientRect().height
  if (rectHeight > 0) return rectHeight
  const view = element.ownerDocument.defaultView
  return view !== null && element instanceof view.HTMLElement ? element.clientHeight : 0
}

/**
 * Keep one seat inside the hero shell body, under the greeting.
 *
 * @param document - the renderer document.
 * @param binding - receives the seat while it is attached.
 * @param report - sink for a listener failure.
 * @returns teardown for the seat and its observer.
 */
export function mountUsageSeat(document: Document, binding: UsageSeatBinding, report: (error: unknown) => void): Disposer {
  const view = document.defaultView
  if (view === null) return () => {}

  const selectors = hostSelectors(document)
  const seat = document.createElement('div')
  seat.setAttribute(USAGE_SEAT_ATTR, '')
  let attached = false
  let stopped = false
  let observedScroll: Element | null = null
  let observedComposer: Element | null = null

  /** The element the seat belongs in: the hero's own body, else the hero itself. */
  const hostSeat = (): Element | null => {
    const hero = document.querySelector(selectors.composerHero)
    if (hero === null) return null
    return hero.querySelector(selectors.heroBody) ?? hero.firstElementChild
  }

  const notify = (next: boolean) => {
    if (attached === next) return
    attached = next
    try {
      binding.onSeat(next ? seat : null)
    } catch (error) {
      report(error)
    }
  }

  const clearHeight = () => {
    seat.removeAttribute(USAGE_HEIGHT_ATTR)
  }

  /**
   * Measure the vertical space the hero actually leaves for the card without
   * reading the card's own height (preventing ResizeObserver oscillation).
   */
  const syncHeight = () => {
    if (stopped || !seat.isConnected) {
      clearHeight()
      return
    }
    const scroll = seat.closest(ANCHOR.conversationScroll)
    if (scroll === null) {
      clearHeight()
      return
    }
    const scrollHeight = measureHeight(scroll)
    if (scrollHeight <= 0) {
      clearHeight()
      return
    }

    let belowHeroHeight = 0
    const hero = seat.closest(selectors.composerHero)
    if (hero !== null) {
      for (const child of hero.children) {
        if (child.contains(seat)) continue
        belowHeroHeight += measureHeight(child)
      }
    }

    let aboveSeatHeight = 36
    const body = seat.parentElement
    const stack = body?.parentElement ?? null
    if (body !== null && stack !== null) {
      let headingHeight = 0
      for (const child of stack.children) {
        if (child === body) break
        headingHeight += measureHeight(child)
      }
      if (headingHeight > 0) aboveSeatHeight = headingHeight + 26
    }

    const available = Math.max(0, Math.round(scrollHeight - belowHeroHeight - aboveSeatHeight))
    const tier = usageHeightTier(available)
    if (seat.getAttribute(USAGE_HEIGHT_ATTR) !== tier) {
      seat.setAttribute(USAGE_HEIGHT_ATTR, tier)
    }
  }

  const heightFrames = frameScheduler(syncHeight, view, 0)
  const scheduleHeight = () => {
    if (stopped) return
    heightFrames.schedule()
  }

  const ResizeObs = view.ResizeObserver
  const resizeObserver = typeof ResizeObs === 'function'
    ? new ResizeObs(() => scheduleHeight())
    : null

  const syncResizeTargets = () => {
    if (resizeObserver === null) return
    const nextScroll = seat.isConnected ? seat.closest(ANCHOR.conversationScroll) : null
    const hero = seat.isConnected ? seat.closest(selectors.composerHero) : null
    const nextComposer = hero?.querySelector('[data-composer-card]') ?? null
    if (observedScroll !== nextScroll) {
      if (observedScroll !== null) resizeObserver.unobserve(observedScroll)
      if (nextScroll !== null) resizeObserver.observe(nextScroll)
      observedScroll = nextScroll
    }
    if (observedComposer !== nextComposer) {
      if (observedComposer !== null) resizeObserver.unobserve(observedComposer)
      if (nextComposer !== null) resizeObserver.observe(nextComposer)
      observedComposer = nextComposer
    }
  }

  const sync = () => {
    if (stopped) return
    const host = hostSeat()
    if (host === null) {
      if (seat.isConnected) seat.remove()
      syncResizeTargets()
      clearHeight()
      notify(false)
      return
    }
    if (seat.parentElement !== host) host.append(seat)
    syncResizeTargets()
    syncHeight()
    notify(true)
  }

  const frames = frameScheduler(sync, view, 0)
  const schedule = () => {
    if (stopped) return
    frames.schedule()
  }

  const RIGHTBAR_SCOPE = '[data-sidebar-right-panel], [data-rightbar-col], [class*="_rightbarCol"]'
  const insideRightbar = (node: Node | null): boolean => {
    const element = node instanceof view.Element ? node : node?.parentElement ?? null
    return element !== null && element.closest(RIGHTBAR_SCOPE) !== null
  }

  const Observer = view.MutationObserver
  const observer = Observer === undefined
    ? null
    : new Observer(records => {
        /* A detached seat, a replaced hero body or a rebuilt hero all change where
           the seat belongs; a batch that touches neither is another part of the
           page (the transcript, the sidebar, the right panel, or Composer controls). */
        const host = seat.parentElement
        if (!seat.isConnected || host === null) {
          if (attached) {
            schedule()
            return
          }
          const phaseChanged = records.some(record => record.type === 'attributes' && record.attributeName === 'data-phase')
          if (phaseChanged || recordsIntroduce(records, selectors.composerHero)) schedule()
          return
        }
        const hero = seat.closest(selectors.composerHero)
        for (const record of records) {
          if (insideRightbar(record.target)) continue
          if (record.target === host) {
            schedule()
            return
          }
          if (record.type === 'attributes') {
            if (record.attributeName === 'data-phase') {
              schedule()
              return
            }
            if (hero !== null && hero.contains(record.target)) {
              schedule()
              return
            }
          }
        }
        if (recordsIntroduce(records, selectors.composerHero)) schedule()
      })
  observer?.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-phase', 'class'],
  })
  view.addEventListener('resize', scheduleHeight)

  sync()

  return () => {
    if (stopped) return
    stopped = true
    frames.cancel()
    heightFrames.cancel()
    observer?.disconnect()
    resizeObserver?.disconnect()
    observedScroll = null
    observedComposer = null
    view.removeEventListener('resize', scheduleHeight)
    clearHeight()
    seat.remove()
    notify(false)
  }
}
