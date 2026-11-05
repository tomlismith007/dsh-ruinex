/**
 * The card's left edge is where a reader aims to resize the right panel, and
 * the host's handle is not there.
 *
 * The host draws its column handle on the track's own left edge — an 8px band
 * centred on it — while the card this theme paints starts one inset (8px)
 * inside that edge, and above the handle in the stacking order. So the line a
 * reader sees sits a handle's width away from the band that would drag, and a
 * press on the line lands on the card, which starts nothing.
 *
 * Neither box can move: the handle's position is the host's geometry and the
 * inset is what makes the panel read as a card. This module gives the line back
 * without moving either of them — a press within a few pixels of the card's edge
 * is replayed onto the host's own handle, which then captures the real pointer.
 * Moves, the release and the whole drag stay the host's, so there is no second
 * implementation of the gesture to keep in step with it.
 */
import type { Disposer } from '../../core/cleanup.ts'

/** The host's column handle. `data-side` is stable across builds; its classes are not. */
const HANDLE_SELECTOR = '[data-side="rightbar"]'
const PANEL_SELECTOR = '[data-sidebar-right-panel]'
/** Pixels either side of the card's edge that still count as a press on it. */
const BAND = 5
/** `--dsc-rp-right-panel-inset`'s fallback, for a document without the tokens. */
const FALLBACK_INSET = 8

/**
 * Let a press on the card's left edge start the host's own column drag.
 *
 * @param document - the renderer document the panel lives in.
 * @param report - sink for a replay that throws.
 * @returns the teardown that removes the listener.
 */
export function mountPanelSeam(document: Document, report: (error: unknown) => void): Disposer {
  const view = document.defaultView
  if (view === null) return () => {}
  const ElementType = view.Element
  /* The inset is a token, so it is the same for every panel of one document:
     read it once per element rather than on every press. */
  const insets = new WeakMap<Element, number>()
  let replaying = false

  const insetOf = (panel: Element): number => {
    const known = insets.get(panel)
    if (known !== undefined) return known
    const read = Number.parseFloat(view.getComputedStyle(panel).paddingLeft)
    const inset = Number.isFinite(read) ? read : FALLBACK_INSET
    insets.set(panel, inset)
    return inset
  }

  /** Replay one press onto the host's handle; false when the press was not on the edge. */
  const replay = (panel: Element, event: PointerEvent): boolean => {
    const box = panel.getBoundingClientRect()
    const inset = insetOf(panel)
    const line = box.left + inset
    if (event.clientX < line - BAND || event.clientX > line + BAND) return false
    if (event.clientY < box.top + inset || event.clientY > box.bottom - inset) return false
    const handle = document.querySelector<HTMLElement>(HANDLE_SELECTOR)
    /* No handle means no track to drag: a full-screen panel, or a host build
       that keeps the panel out of the grid. */
    if (handle === null) return false
    const Pointer = view.PointerEvent ?? view.MouseEvent
    const forwarded = new Pointer('pointerdown', {
      bubbles: true,
      cancelable: true,
      composed: true,
      button: 0,
      buttons: 1,
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      isPrimary: event.isPrimary,
      clientX: event.clientX,
      clientY: event.clientY,
      screenX: event.screenX,
      screenY: event.screenY,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      metaKey: event.metaKey,
    })
    replaying = true
    try {
      /* The host's handler prevents the default of the press it takes, so a
         false return is the one signal that it did not start a drag. */
      return handle.dispatchEvent(forwarded) === false
    } catch (error) {
      report(error)
      return false
    } finally {
      replaying = false
    }
  }

  const onPointerDown = (event: PointerEvent) => {
    if (replaying || event.button !== 0) return
    const target = event.target
    if (!(target instanceof ElementType)) return
    const panel = target.closest(PANEL_SELECTOR)
    if (panel === null || !panel.hasAttribute('data-sidebar-right-open')) return
    if (!replay(panel, event)) return
    /* The press belongs to the host's drag now: keep it from selecting text in
       the card and from reaching whatever the reader happened to aim at. */
    event.preventDefault()
    event.stopPropagation()
  }

  document.addEventListener('pointerdown', onPointerDown, true)
  return () => document.removeEventListener('pointerdown', onPointerDown, true)
}
