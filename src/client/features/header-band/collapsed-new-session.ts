const FRAME_SELECTOR = '[data-slot="root"] > div'
const REVEAL_ATTR = 'data-dsc-new-session-reveal'

export const COLLAPSED_NEW_SESSION_GAP = 4
export const COLLAPSED_NEW_SESSION_WIDTH = 28
export const COLLAPSED_NEW_SESSION_FALLBACK_LEFT = 48

/**
 * Reveal at ~84% of the 220ms cubic-bezier(0.4, 0, 0.2, 1) track collapse
 * (where >98.5% of the sidebar width is already gone), eliminating the flat
 * easing dead-tail pause while still keeping the icon hidden throughout the
 * visible slide. `transitionend` or `data-animating` removal still reveals
 * earlier if the track finishes first.
 */
const REVEAL_SETTLE_MS = 185

function isCollapsed(frame: HTMLElement | null): boolean {
  return frame?.getAttribute('data-sidebar-collapsed') === 'true'
}

function prefersReducedMotion(document: Document): boolean {
  try {
    return document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true
  } catch {
    return false
  }
}

export interface CollapsedNewSessionController {
  /** Reconcile reveal state against current frame attributes (call on mount and on sidebar/animating mutations). */
  sync(): void
  /** Tear down listeners, timers, and DOM markers. */
  dispose(): void
}

/**
 * Edge-triggered reveal gate for the host's collapsed New Session button on
 * Windows (`html[data-windows-titlebar]`).
 *
 * Only an animated expanded → collapsed transition hides the button until the
 * sidebar grid-track animation completes (`transitionend` on
 * `grid-template-columns`, removal of `data-animating`, or safety timer).
 * Cold-start collapsed renders, instant narrow-window auto-collapses, and
 * right-panel toggles while already collapsed never hide or flicker the icon.
 */
export function createCollapsedNewSessionController(
  document: Document,
): CollapsedNewSessionController {
  let frame: HTMLElement | null = null
  let wasCollapsed = false
  let waiting = false
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null
  let transitionTarget: HTMLElement | null = null
  let disposed = false

  const onTransitionEnd = (event: Event) => {
    const transition = event as TransitionEvent
    if (transition.target !== transitionTarget) return
    if (transition.propertyName && transition.propertyName !== 'grid-template-columns') return
    reveal()
  }

  const clearWait = () => {
    waiting = false
    if (fallbackTimer !== null) {
      clearTimeout(fallbackTimer)
      fallbackTimer = null
    }
    if (transitionTarget !== null) {
      transitionTarget.removeEventListener('transitionend', onTransitionEnd)
      transitionTarget = null
    }
  }

  const clearFrameMarker = (target: HTMLElement | null) => {
    if (target !== null && target.hasAttribute(REVEAL_ATTR)) {
      target.removeAttribute(REVEAL_ATTR)
    }
  }

  const reveal = () => {
    if (!waiting) return
    clearWait()
    if (disposed || frame === null || !frame.isConnected) return
    if (isCollapsed(frame) && document.documentElement.hasAttribute('data-windows-titlebar')) {
      frame.setAttribute(REVEAL_ATTR, 'visible')
    } else {
      clearFrameMarker(frame)
    }
  }

  const sync = () => {
    if (disposed) return
    const nextFrame = document.querySelector<HTMLElement>(FRAME_SELECTOR)
    if (nextFrame !== frame) {
      clearWait()
      clearFrameMarker(frame)
      frame = nextFrame
      wasCollapsed = isCollapsed(frame)
      return
    }
    if (frame === null) return

    if (!document.documentElement.hasAttribute('data-windows-titlebar')) {
      clearWait()
      clearFrameMarker(frame)
      wasCollapsed = isCollapsed(frame)
      return
    }

    const nowCollapsed = isCollapsed(frame)

    if (!wasCollapsed && nowCollapsed) {
      wasCollapsed = true
      clearWait()
      const animated = frame.hasAttribute('data-animating') && !prefersReducedMotion(document)
      if (!animated) {
        clearFrameMarker(frame)
        return
      }
      frame.setAttribute(REVEAL_ATTR, 'hidden')
      waiting = true
      transitionTarget = frame
      frame.addEventListener('transitionend', onTransitionEnd)
      fallbackTimer = setTimeout(reveal, REVEAL_SETTLE_MS)
      return
    }

    if (wasCollapsed && !nowCollapsed) {
      wasCollapsed = false
      clearWait()
      clearFrameMarker(frame)
      return
    }

    // While waiting on an in-flight collapse, if the host clears data-animating
    // (for example via its own transitionend or fallback), reveal immediately.
    if (waiting && nowCollapsed && !frame.hasAttribute('data-animating')) {
      reveal()
    }
  }

  const dispose = () => {
    if (disposed) return
    disposed = true
    clearWait()
    clearFrameMarker(frame)
    frame = null
    wasCollapsed = false
  }

  // Establish initial baseline without hiding cold-start collapsed sessions.
  sync()

  return { sync, dispose }
}
