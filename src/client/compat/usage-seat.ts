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
import type { Disposer } from '../core/cleanup.ts'
import { hostSelectors } from './host-dom.ts'
import { recordsIntroduce } from './mutation-scope.ts'

/** Marker the card's stylesheet reads; also what the seat carries in the DOM. */
export const USAGE_SEAT_ATTR = 'data-dsc-usage-seat'

export interface UsageSeatBinding {
  /** The attached seat, or null once the blank session left the page. */
  onSeat(seat: HTMLElement | null): void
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
  let frame: number | null = null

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

  const sync = () => {
    if (stopped) return
    const host = hostSeat()
    if (host === null) {
      if (seat.isConnected) seat.remove()
      notify(false)
      return
    }
    if (seat.parentElement !== host) host.append(seat)
    notify(true)
  }

  const run = () => {
    frame = null
    sync()
  }

  const schedule = () => {
    if (stopped || frame !== null) return
    if (typeof view.requestAnimationFrame === 'function') frame = view.requestAnimationFrame(run)
    else frame = view.setTimeout(run, 0) as unknown as number
  }

  const cancel = () => {
    if (frame === null) return
    if (typeof view.cancelAnimationFrame === 'function') view.cancelAnimationFrame(frame)
    else view.clearTimeout(frame)
    frame = null
  }

  const Observer = view.MutationObserver
  const observer = Observer === undefined
    ? null
    : new Observer(records => {
        /* A detached seat, a replaced hero body or a rebuilt hero all change where
           the seat belongs; a batch that touches neither is another part of the
           page (the transcript, the sidebar, the Composer's own controls). */
        const host = seat.parentElement
        if (!seat.isConnected || host === null) {
          schedule()
          return
        }
        for (const record of records) {
          if (record.type === 'attributes' || record.target === host) {
            schedule()
            return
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

  sync()

  return () => {
    if (stopped) return
    stopped = true
    cancel()
    observer?.disconnect()
    seat.remove()
    notify(false)
  }
}
