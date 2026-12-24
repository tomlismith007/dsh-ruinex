/**
 * The usage card draws itself once, the first time it has readings. The chart
 * shapes are animated in CSS; the numbers beside them are counted up here from
 * zero so the card reads as one reveal. Every reading shares a single animation
 * frame loop: the card has about twenty numbers, and twenty loops would be
 * twenty times the work for the same frame.
 */
import { useEffect, useRef, useState } from 'react'
import { formatTokens } from './format.ts'

/** The rings, header and ring keys reveal. */
export const REVEAL_MS = 720

/** The seven-day chart and the heat footer settle a little sooner. */
export const QUICK_REVEAL_MS = 520

type RevealListener = (now: number) => boolean | void

const listeners = new Set<RevealListener>()
let frame: number | null = null

function schedule(): number {
  return window.requestAnimationFrame(tick)
}

function tick(now: number): void {
  frame = null
  /* Copy first: a listener may add or remove another listener while it runs. */
  for (const listener of [...listeners]) {
    if (listener(now) === true) listeners.delete(listener)
  }
  if (listeners.size > 0) frame = schedule()
}

/**
 * Subscribe one reading to the card's single frame loop.
 *
 * @param listener - receives each frame's timestamp; return `true` to finish.
 * @returns a disposer that also stops the loop once the last reading leaves.
 */
function subscribeReveal(listener: RevealListener): () => void {
  listeners.add(listener)
  if (frame === null) frame = schedule()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && frame !== null) {
      window.cancelAnimationFrame(frame)
      frame = null
    }
  }
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true
}

function canAnimate(): boolean {
  return typeof window !== 'undefined'
    && typeof window.requestAnimationFrame === 'function'
    && !prefersReducedMotion()
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}

/**
 * The eased fraction of a reading that is visible at `elapsedMs`.
 *
 * @param elapsedMs - milliseconds since the reveal started.
 * @param durationMs - the reading's full reveal duration.
 * @param delayMs - a stagger before this reading starts.
 * @returns a number from 0 to 1.
 */
export function revealProgress(elapsedMs: number, durationMs: number, delayMs = 0): number {
  const delay = Math.max(0, delayMs)
  if (!Number.isFinite(elapsedMs) || !Number.isFinite(durationMs) || durationMs <= 0) {
    return elapsedMs >= delay ? 1 : 0
  }
  const t = Math.min(1, Math.max(0, (elapsedMs - delay) / durationMs))
  return easeOutCubic(t)
}

/**
 * Keep one visible reading in step with the card's first reveal.
 *
 * @param target - the settled value.
 * @param format - a stable formatter for one reading; do not recreate it per render.
 * @param active - false keeps the waiting placeholder and never starts a reveal.
 * @param delay - milliseconds before this reading starts.
 * @param duration - the reading's own reveal duration.
 * @param placeholder - text used while waiting, or after the reveal resets.
 * @returns the text to render now.
 */
export function useRevealText(
  target: number,
  format: (value: number) => string,
  active: boolean,
  delay: number,
  duration: number,
  placeholder: string,
): string {
  const [text, setText] = useState(() => (
    !active ? placeholder : canAnimate() ? format(0) : format(target)
  ))
  const done = useRef(false)

  useEffect(() => {
    if (!active) {
      done.current = false
      setText(placeholder)
      return
    }
    if (!canAnimate()) {
      done.current = true
      setText(format(target))
      return
    }
    if (done.current) {
      /* A poll after the first reveal updates the reading without replaying it. */
      setText(format(target))
      return
    }
    done.current = true
    setText(format(0))
    let start: number | null = null
    let cancelled = false
    const stop = subscribeReveal(now => {
      if (cancelled) return true
      start ??= now
      const elapsed = now - start
      if (elapsed >= delay + duration) {
        setText(format(target))
        return true
      }
      const next = format(target * revealProgress(elapsed, duration, delay))
      setText(previous => (previous === next ? previous : next))
      return false
    })
    return () => {
      cancelled = true
      stop()
    }
  }, [active, target, delay, duration, format, placeholder])

  return text
}

export interface RevealTextProps {
  readonly value: number
  readonly active: boolean
  readonly format?: (value: number) => string
  readonly delay?: number
  readonly duration?: number
  readonly placeholder?: string
  readonly className?: string
}

/** One span whose reading counts up with the card's first reveal. */
export function RevealText({
  value,
  active,
  format = formatTokens,
  delay = 0,
  duration = REVEAL_MS,
  placeholder = '—',
  className,
}: RevealTextProps) {
  const text = useRevealText(value, format, active, delay, duration, placeholder)
  return <span className={className}>{text}</span>
}
