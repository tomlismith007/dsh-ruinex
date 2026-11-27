import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const SWAP_DURATION_MS = 150
const SWAP_GAP_MS = 50
const SLIDE_DURATION_MS = 240
const SETTLE_DURATION_MS = Math.max(SWAP_DURATION_MS + SWAP_GAP_MS, SLIDE_DURATION_MS)

export interface SwappingLabelProps {
  readonly text: string
  readonly className?: string
  readonly loading?: boolean
}

interface SwapState {
  readonly leaving: string
  readonly entering: string
  readonly phase: 'start' | 'moving'
}

function reducedMotionOf(element: HTMLElement | null) {
  return element?.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

/**
 * Swap trigger text vertically through a blur while smoothly interpolating box
 * width via an invisible grid sizer, matching `dsh-claude-style`'s swapping-text
 * motion without duplicating textContent for assistive tech or tests.
 */
export function SwappingLabel({ text, className, loading = false }: SwappingLabelProps) {
  const rootRef = useRef<HTMLSpanElement>(null)
  const sizerRef = useRef<HTMLSpanElement>(null)
  const sizerWidth = useRef<number | null>(null)
  const standingRef = useRef(text)
  const mounted = useRef(false)
  const gapTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const frameOne = useRef<number | null>(null)
  const frameTwo = useRef<number | null>(null)

  const [standing, setStanding] = useState(text)
  const [swap, setSwap] = useState<SwapState | null>(null)
  const [pinnedWidth, setPinnedWidth] = useState<number | null>(null)

  const clearScheduled = () => {
    if (gapTimer.current !== null) clearTimeout(gapTimer.current)
    if (settleTimer.current !== null) clearTimeout(settleTimer.current)
    gapTimer.current = null
    settleTimer.current = null
    const view = rootRef.current?.ownerDocument.defaultView
    if (frameOne.current !== null) view?.cancelAnimationFrame?.(frameOne.current)
    if (frameTwo.current !== null) view?.cancelAnimationFrame?.(frameTwo.current)
    frameOne.current = null
    frameTwo.current = null
  }

  useEffect(() => {
    const sizer = sizerRef.current
    const view = sizer?.ownerDocument.defaultView
    if (sizer === null || view === null || view === undefined || typeof view.ResizeObserver !== 'function') return
    const observer = new view.ResizeObserver(entries => {
      const entry = entries[entries.length - 1]
      const width = entry?.borderBoxSize?.[0]?.inlineSize ?? sizer.getBoundingClientRect().width
      if (width > 0) sizerWidth.current = width
    })
    observer.observe(sizer)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      standingRef.current = text
      const initialWidth = sizerRef.current?.getBoundingClientRect().width ?? 0
      if (initialWidth > 0) sizerWidth.current = initialWidth
      return
    }
    if (standingRef.current === text) return

    const previous = standingRef.current
    standingRef.current = text
    clearScheduled()

    const root = rootRef.current
    const sizer = sizerRef.current
    const view = root?.ownerDocument.defaultView ?? null
    const currentWidth = sizerWidth.current ?? (sizer?.getBoundingClientRect().width ?? 0)
    if (
      root === null
      || sizer === null
      || view === null
      || typeof view.requestAnimationFrame !== 'function'
      || reducedMotionOf(root)
      || currentWidth <= 0
    ) {
      setSwap(null)
      setPinnedWidth(null)
      setStanding(text)
      return
    }

    setPinnedWidth(currentWidth)
    setSwap({ leaving: previous, entering: text, phase: 'start' })

    frameOne.current = view.requestAnimationFrame(() => {
      frameOne.current = null
      frameTwo.current = view.requestAnimationFrame(() => {
        frameTwo.current = null
        const targetWidth = sizer.getBoundingClientRect().width
        if (targetWidth > 0) {
          sizerWidth.current = targetWidth
          setPinnedWidth(targetWidth)
        }
        setSwap(current => current === null ? null : { ...current, phase: 'moving' })
        gapTimer.current = setTimeout(() => {
          gapTimer.current = null
          setSwap(current => current === null ? null : { ...current, phase: 'moving' })
        }, SWAP_GAP_MS)
        settleTimer.current = setTimeout(() => {
          settleTimer.current = null
          setSwap(null)
          setPinnedWidth(null)
          setStanding(text)
        }, SETTLE_DURATION_MS)
      })
    })
  }, [text])

  useEffect(() => () => clearScheduled(), [])

  const words = swap === null ? [standing] : [...new Set([swap.leaving, swap.entering])]
  const classes = [
    className ?? '',
    'dsc-swap-label',
    loading ? 'dsc-model-trigger-loading' : '',
  ].filter(Boolean).join(' ')

  return (
    <span
      ref={rootRef}
      className={classes}
      style={pinnedWidth === null ? undefined : { width: `${pinnedWidth}px` }}
    >
      <span ref={sizerRef} className="dsc-swap-sizer" aria-hidden="true">
        {words.map(word => (
          <span key={word} className="dsc-swap-sizer-word" data-text={word} />
        ))}
      </span>
      {swap === null ? (
        <span className="dsc-swap-copy">{standing}</span>
      ) : (
        <>
          <span
            className={`dsc-swap-copy ${swap.phase === 'moving' ? 'is-exit' : ''}`}
            data-text={swap.leaving}
            aria-hidden="true"
          />
          <span className={`dsc-swap-copy ${swap.phase === 'start' ? 'is-enter-start' : ''}`}>
            {swap.entering}
          </span>
        </>
      )}
    </span>
  )
}
