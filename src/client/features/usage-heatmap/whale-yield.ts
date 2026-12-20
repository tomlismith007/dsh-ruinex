/**
 * Yield the blank-session usage card while the host's home whale animation plays.
 *
 * DSH 0.3+ mounts a click-triggered `<canvas data-home-whale>` inside the
 * conversation's hero frame at `z-index: -1` (centered around 43% of the hero
 * height, lasting 5700 ms). The opaque usage card sits over that band, so:
 * - Bubble-phase clicks inside the card stop before reaching the host's whale
 *   frame, preventing accidental triggers behind the card while keeping capture
 *   listeners and `pointerdown` outside-click dismissals intact.
 * - Blank-space primary clicks inside the whale frame mark the seat with
 *   `data-dsc-whale-yield` for the animation's body so the card smoothly fades
 *   back and reveals the breach; hovering or focusing the card restores it
 *   immediately in CSS.
 *
 * Hosts without `[data-home-whale]` (such as DSH 0.2.x or custom brand frames)
 * never trigger a yield.
 */
import type { Disposer } from '../../core/cleanup.ts'
import { ANCHOR, hostSelectors } from '../../compat/host-dom.ts'

/** Marker written onto `[data-dsc-usage-seat]` while the home whale is playing. */
export const WHALE_YIELD_ATTR = 'data-dsc-whale-yield'

/**
 * Duration the card stays yielded per playback.
 *
 * The host animation runs for 5700 ms and begins its exit fade at 5130 ms
 * (`progress = 0.9`); restoring at 5300 ms lets the card's 320 ms fade-in land
 * alongside the whale's final fade-out.
 */
export const WHALE_YIELD_DURATION_MS = 5300

/** Same interactive descendant filter the host's `PixelWhale` frame applies. */
const HOST_CONTROLS = [
  'button',
  'a',
  'input',
  'textarea',
  'select',
  'label',
  '[contenteditable]',
  '[role="button"]',
  '[role="dialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  '[data-composer-card]',
].join(', ')

export interface WhaleYieldOptions {
  /** Override the yield window in milliseconds (primarily for tests). */
  readonly durationMs?: number
}

/**
 * Coordinate one attached usage seat with the host's home whale frame.
 *
 * @param document - the renderer document.
 * @param seat - the `[data-dsc-usage-seat]` host element.
 * @param options - optional timing override.
 * @returns teardown that restores the seat and removes all listeners.
 */
export function mountWhaleYield(
  document: Document,
  seat: HTMLElement,
  options: WhaleYieldOptions = {},
): Disposer {
  const view = document.defaultView
  if (view === null) return () => {}

  const durationMs = options.durationMs ?? WHALE_YIELD_DURATION_MS
  const selectors = hostSelectors(document)
  const media = typeof view.matchMedia === 'function'
    ? view.matchMedia('(prefers-reduced-motion: reduce)')
    : null

  let timer: number | null = null
  let yielding = false

  const clear = () => {
    if (timer !== null) {
      view.clearTimeout(timer)
      timer = null
    }
    yielding = false
    seat.removeAttribute(WHALE_YIELD_ATTR)
  }

  /* Stop clicks inside a rendered card from bubbling to the host's PixelWhale
     handler, which does not exclude theme-mounted cards from blank clicks. */
  const onSeatClick = (event: MouseEvent) => {
    if (seat.childElementCount > 0) event.stopPropagation()
  }

  const onDocumentClick = (event: MouseEvent) => {
    if (yielding || event.button !== 0 || document.hidden || media?.matches === true) return
    if (!seat.isConnected || seat.childElementCount === 0) return

    const raw = event.target
    const target = raw instanceof view.Element
      ? raw
      : raw instanceof view.Node ? raw.parentElement : null
    if (target === null || seat.contains(target)) return

    const conversation = seat.closest(selectors.conversationRoot)
    if (conversation === null) return
    const canvas = conversation.querySelector(ANCHOR.homeWhale)
    const frame = canvas?.parentElement ?? null
    if (frame === null || !frame.contains(target) || !frame.contains(seat)) return
    if (target.closest(HOST_CONTROLS) !== null) return

    const selection = view.getSelection?.() ?? null
    if (selection !== null && !selection.isCollapsed && frame.contains(selection.anchorNode)) return

    yielding = true
    seat.setAttribute(WHALE_YIELD_ATTR, '')
    timer = view.setTimeout(clear, durationMs)
  }

  const onMotionChange = () => {
    if (media?.matches === true) clear()
  }

  seat.addEventListener('click', onSeatClick)
  document.addEventListener('click', onDocumentClick)
  media?.addEventListener?.('change', onMotionChange)

  return () => {
    clear()
    seat.removeEventListener('click', onSeatClick)
    document.removeEventListener('click', onDocumentClick)
    media?.removeEventListener?.('change', onMotionChange)
  }
}
