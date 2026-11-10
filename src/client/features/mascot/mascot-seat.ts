import { observerAvailable } from '../../compat/dom-observer.ts'
import { frameScheduler } from '../../compat/frame.ts'
import { hostSelectors } from '../../compat/host-dom.ts'
import { recordsIntroduce } from '../../compat/mutation-scope.ts'

const CARD = '[data-composer-card]'
const SEAT_ATTR = 'data-dsc-mascot-seat'
const MASCOT_WIDTH = 96
const MASCOT_HEIGHT = 104
const RIGHT_INSET = 8
const TOP_OVERLAP = 4
const EDGE = 8
/**
 * Attributes the shell's frame carries while one of its layout tracks moves.
 *
 * A side panel opens by re-writing the frame's inline `grid-template-columns`
 * and marking the frame while the transition runs. The composer keeps its
 * width throughout, so the card and the row never resize and their own
 * observers stay silent; these attributes are the signal that the layout is
 * moving even before the composer's column has resized for the first frame.
 */
const TRACK_ATTRIBUTES = [
  'data-sidebar-collapsed',
  'data-sidebar-drawer',
  'data-sidebar-instant',
  'data-rightbar-collapsed',
  'data-rightbar-fullscreen',
  'data-rightbar-instant',
  'data-dragging',
  'data-animating',
]

/**
 * Stand the mascot on the composer's top-right corner.
 *
 * The seat is fixed-positioned and measured from the live composer, so it
 * never joins the composer's flex/grid layout. The top edge it stands on is the
 * hero's workspace row when a new session shows one — that row carries the
 * workspace, preset and branch/worktree chips, and standing on the card below
 * it would paint the mascot across those chips. A live session has no row, so
 * the card is the edge. Either way the mascot is right-aligned to that edge and
 * overlaps it by four pixels, the pose the reference mascot uses. It only hides
 * when there is no room above that edge or the composer itself is not on
 * screen; a narrow window or an open right panel no longer removes it. Opening
 * or closing a side panel slides the composer without resizing it, so the seat
 * also follows the composer's column and the shell's track attributes, not just
 * the card: it moves with the track animation and is in place at rest without
 * needing another click, keypress or scroll to catch up.
 */
export function mountMascotSeat(
  document: Document,
  report: (error: unknown) => void,
  onSeat: (seat: HTMLElement | null) => void,
): () => void {
  const view = document.defaultView
  const seat = document.createElement('div')
  seat.className = 'dsc-mascot-seat'
  seat.setAttribute(SEAT_ATTR, '')
  seat.setAttribute('aria-hidden', 'true')
  seat.style.setProperty('--dsc-mascot-width', `${MASCOT_WIDTH}px`)
  seat.style.setProperty('--dsc-mascot-height', `${MASCOT_HEIGHT}px`)

  let announced = false
  let stopped = false
  let card: HTMLElement | null = null
  let column: HTMLElement | null = null
  let resize: ResizeObserver | null = null

  function announce(next: HTMLElement | null): void {
    if (next === null) {
      if (!announced) return
      announced = false
      seat.remove()
      onSeat(null)
      return
    }
    if (announced) return
    announced = true
    onSeat(seat)
  }

  function measure(): void {
    if (stopped) return
    try {
      const selectors = hostSelectors(document)
      const nextCard = document.querySelector<HTMLElement>(CARD)
      /* The column around the composer is what a sidebar or right-panel track
         moves: the shell animates its grid tracks, so that column resizes frame
         by frame while the card inside it keeps its width and slides. Observing
         the card alone misses every one of those frames. */
      const nextColumn = document.querySelector<HTMLElement>(selectors.centerColumn)
      if (nextCard !== card || nextColumn !== column) {
        card = nextCard
        column = nextColumn
        resize?.disconnect()
        resize = null
        if (card !== null && typeof ResizeObserver === 'function') {
          resize = new ResizeObserver(schedule)
          resize.observe(card)
          if (column !== null) resize.observe(column)
        }
      }
      if (card === null) {
        announce(null)
        return
      }
      const cardStyle = view?.getComputedStyle(card)
      if (cardStyle?.display === 'none' || cardStyle?.visibility === 'hidden') {
        announce(null)
        return
      }

      /* The hero's workspace row is the composer's real top edge in a new
         session; the card itself starts below that row. Measure the row while
         it is on screen and fall back to the card in a live session. Observing
         the row catches a chip label changing the row's width or height. */
      const row = document.querySelector<HTMLElement>(selectors.heroWorkspaceRow)
      const rowRect = row === null ? null : row.getBoundingClientRect()
      const rect = rowRect !== null && rowRect.width > 0 && rowRect.height > 0
        ? rowRect
        : card.getBoundingClientRect()
      if (row !== null) resize?.observe(row)
      const viewportWidth = view?.innerWidth ?? document.documentElement.clientWidth
      const viewportHeight = view?.innerHeight ?? document.documentElement.clientHeight
      const maxLeft = viewportWidth - MASCOT_WIDTH - EDGE
      const left = Math.max(EDGE, Math.min(rect.right - MASCOT_WIDTH - RIGHT_INSET, maxLeft))
      const top = rect.top - MASCOT_HEIGHT + TOP_OVERLAP
      const visible = rect.width > 0
        && rect.height > 0
        && rect.right > 0
        && rect.left < viewportWidth
        && rect.bottom > 0
        && rect.top < viewportHeight
        && top >= EDGE
        && maxLeft >= EDGE
      if (!visible) {
        announce(null)
        return
      }
      if (!seat.isConnected) document.body.append(seat)
      seat.style.left = `${Math.round(left)}px`
      seat.style.top = `${Math.round(top)}px`
      announce(seat)
    } catch (error) {
      report(error)
    }
  }

  const frames = frameScheduler(measure, view)
  const schedule = () => {
    if (stopped) return
    frames.schedule()
  }

  const observer = observerAvailable(document)
    ? new MutationObserver((records) => {
      const introduced = recordsIntroduce(records, CARD)
      const moved = card === null || !card.isConnected
        || records.some((record) => record.type === 'attributes')
      if (introduced || moved) schedule()
    })
    : null
  observer?.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'data-phase', 'data-conversation-session', ...TRACK_ATTRIBUTES],
  })
  view?.addEventListener('resize', schedule, { passive: true })
  document.addEventListener('scroll', schedule, { capture: true, passive: true })
  schedule()

  return () => {
    if (stopped) return
    stopped = true
    frames.cancel()
    observer?.disconnect()
    resize?.disconnect()
    view?.removeEventListener('resize', schedule)
    document.removeEventListener('scroll', schedule, { capture: true })
    if (announced) {
      announced = false
      onSeat(null)
    }
    seat.remove()
  }
}
