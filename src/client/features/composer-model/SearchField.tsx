import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { ChangeEventHandler, KeyboardEventHandler } from 'react'

const GLOW_LAYERS = [
  [0, 0.8, 7, 0.22],
  [0.45, 0.55, 8, 0.18],
  [-0.4, 0.65, 6, 0.16],
  [0.15, 0.9, 5, 0.14],
] as const
const GLOW_SPREAD = 1.5
const GLOW_PEAK_AT = 0.15
const CLEAR_TOTAL_MS = 1000
const CLEAR_TEXT_MS = 400
const CLEAR_DELAY_MS = 50
const CLEAR_FLY_PX = 12
const CLEAR_BLUR_PX = 2

export interface SearchFieldHandle {
  focus(): void
  clearWithDissolve(): void
  readonly input: HTMLInputElement | null
}

export interface SearchFieldProps {
  readonly id: string
  readonly query: string
  readonly placeholder: string
  readonly clearLabel: string
  readonly ariaControls: string
  readonly activeDescendant?: string | undefined
  readonly onChange: ChangeEventHandler<HTMLInputElement>
  readonly onClear: () => void
  readonly onKeyDown: KeyboardEventHandler<HTMLInputElement>
}

function cubicBezierY(t: number, y1: number, y2: number) {
  const rest = 1 - t
  return 3 * rest * rest * t * y1 + 3 * rest * t * t * y2 + t * t * t
}

/** Match `--dsc-ease-settle`: cubic-bezier(0.22, 1, 0.36, 1). */
function easeSettleAt(progress: number) {
  if (progress <= 0) return 0
  if (progress >= 1) return 1
  let low = 0
  let high = 1
  for (let step = 0; step < 24; step += 1) {
    const mid = (low + high) / 2
    if (cubicBezierY(mid, 0.22, 0.36) < progress) low = mid
    else high = mid
  }
  return cubicBezierY((low + high) / 2, 1, 1)
}

/**
 * Catalog search input with `dsh-claude-style`'s dissolve-and-glow clear
 * animation: cleared words drop through a soft blur while a canvas-measured
 * per-word radial wash ignites along the field floor.
 */
export const SearchField = forwardRef<SearchFieldHandle, SearchFieldProps>(function SearchField(
  {
    id,
    query,
    placeholder,
    clearLabel,
    ariaControls,
    activeDescendant,
    onChange,
    onClear,
    onKeyDown,
  },
  ref,
) {
  const boxRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const mirrorRef = useRef<HTMLDivElement>(null)
  const travelRef = useRef<HTMLSpanElement>(null)
  const placeholderRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<CanvasRenderingContext2D | null>(null)
  const frameRef = useRef<number | null>(null)
  const [clearingText, setClearingText] = useState<string | null>(null)

  const settle = () => {
    const view = boxRef.current?.ownerDocument.defaultView
    if (frameRef.current !== null) view?.cancelAnimationFrame?.(frameRef.current)
    frameRef.current = null
    setClearingText(null)
    const mirror = mirrorRef.current
    const hint = placeholderRef.current
    const glow = glowRef.current
    if (mirror !== null) {
      mirror.style.transform = ''
      mirror.style.opacity = ''
      mirror.style.filter = ''
    }
    if (hint !== null) {
      hint.style.transform = ''
      hint.style.opacity = ''
      hint.style.filter = ''
    }
    if (glow !== null) {
      glow.style.opacity = '0'
      glow.style.background = ''
    }
    if (travelRef.current !== null) travelRef.current.style.transform = ''
  }

  const buildGlow = (text: string) => {
    const box = boxRef.current
    const input = inputRef.current
    if (box === null || input === null) return ''
    const view = box.ownerDocument.defaultView
    if (view === null) return ''
    if (measureRef.current === null) {
      try {
        measureRef.current = box.ownerDocument.createElement('canvas').getContext('2d')
      } catch {
        measureRef.current = null
      }
    }
    const ctx = measureRef.current
    if (ctx === null) return ''
    const width = box.clientWidth
    if (width <= 0) return ''
    const style = view.getComputedStyle(input)
    ctx.font = style.font
    const padLeft = Number.parseFloat(style.paddingLeft) || 0
    const layers: string[] = []
    let left = 0
    for (const segment of text.split(/(\s+)/)) {
      const segmentWidth = ctx.measureText(segment).width
      if (segment.trim() !== '') {
        const centre = padLeft + left + segmentWidth / 2
        const half = Math.max(segmentWidth * 0.45, 8) * GLOW_SPREAD
        for (const [offset, radiusShare, radius, weight] of GLOW_LAYERS) {
          const alpha = Math.round(weight * 100)
          const at = (((centre + offset * half) / width) * 100).toFixed(2)
          const size = `${Math.max(half * radiusShare, 2).toFixed(1)}px ${radius}px`
          layers.push(
            `radial-gradient(ellipse ${size} at ${at}% 100%, color-mix(in srgb, currentColor ${alpha}%, transparent), transparent)`,
          )
        }
      }
      left += segmentWidth
    }
    return layers.join(', ')
  }

  const clearWithDissolve = () => {
    const text = inputRef.current?.value ?? query
    if (text === '') return
    const box = boxRef.current
    const view = box?.ownerDocument.defaultView ?? null
    const reduced = view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
    const strength = box !== null && view !== null
      ? Number.parseFloat(view.getComputedStyle(box).getPropertyValue('--dsc-clear-glow-opacity')) || 0
      : 0
    const glowBackground = (!reduced && strength > 0 && typeof view?.requestAnimationFrame === 'function')
      ? buildGlow(text)
      : ''

    onClear()
    if (inputRef.current !== null) inputRef.current.setSelectionRange?.(0, 0)

    if (glowBackground === '' || view === null || mirrorRef.current === null || placeholderRef.current === null || glowRef.current === null) {
      settle()
      return
    }

    if (frameRef.current !== null) view.cancelAnimationFrame?.(frameRef.current)
    setClearingText(text)
    const mirror = mirrorRef.current
    const hint = placeholderRef.current
    const glow = glowRef.current
    if (travelRef.current !== null) travelRef.current.style.transform = ''
    glow.style.background = glowBackground
    glow.style.opacity = '0'
    hint.style.transform = `translateY(${-CLEAR_FLY_PX}px)`
    hint.style.opacity = '0.9'
    hint.style.filter = `blur(${CLEAR_BLUR_PX}px)`

    const started = view.performance?.now?.() ?? Date.now()
    const step = (now: number) => {
      const elapsed = now - started
      const out = easeSettleAt(Math.min(1, elapsed / CLEAR_TEXT_MS))
      mirror.style.transform = `translateY(${(out * CLEAR_FLY_PX).toFixed(1)}px)`
      mirror.style.opacity = (1 - out).toFixed(3)
      mirror.style.filter = `blur(${(out * CLEAR_BLUR_PX).toFixed(1)}px)`
      hint.style.transform = `translateY(${(-CLEAR_FLY_PX + out * CLEAR_FLY_PX).toFixed(1)}px)`
      hint.style.opacity = (0.9 + out * 0.1).toFixed(3)
      hint.style.filter = `blur(${(CLEAR_BLUR_PX - out * CLEAR_BLUR_PX).toFixed(1)}px)`
      let envelope = 0
      if (elapsed > CLEAR_DELAY_MS) {
        const through = Math.min(1, (elapsed - CLEAR_DELAY_MS) / Math.max(1, CLEAR_TOTAL_MS - CLEAR_DELAY_MS))
        envelope = through < GLOW_PEAK_AT ? through / GLOW_PEAK_AT : 1 - (through - GLOW_PEAK_AT) / (1 - GLOW_PEAK_AT)
      }
      glow.style.opacity = (envelope * strength).toFixed(3)
      if (elapsed < CLEAR_TOTAL_MS) frameRef.current = view.requestAnimationFrame(step)
      else settle()
    }
    frameRef.current = view.requestAnimationFrame(step)
  }

  useImperativeHandle(ref, () => ({
    focus() {
      inputRef.current?.focus({ preventScroll: true })
    },
    clearWithDissolve,
    get input() {
      return inputRef.current
    },
  }))

  useEffect(() => {
    if (query !== '' && clearingText !== null) settle()
  }, [clearingText, query])

  useEffect(() => () => {
    const view = boxRef.current?.ownerDocument.defaultView
    if (frameRef.current !== null) view?.cancelAnimationFrame?.(frameRef.current)
  }, [])

  const keepFocus = (event: { preventDefault(): void }) => {
    if (boxRef.current?.ownerDocument.activeElement === inputRef.current) event.preventDefault()
  }

  return (
    <div className="dsc-model-search">
      <div
        ref={boxRef}
        className="dsc-model-search-field"
        data-filled={query !== '' ? '' : undefined}
        data-clearing={clearingText !== null ? '' : undefined}
      >
        <input
          ref={inputRef}
          id={id}
          className="dsc-model-search-input"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls={ariaControls}
          aria-activedescendant={activeDescendant}
          aria-label={placeholder}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={onChange}
          onScroll={event => {
            if (travelRef.current === null || query === '') return
            const offset = event.currentTarget.scrollLeft
            travelRef.current.style.transform = offset === 0 ? '' : `translateX(${-offset}px)`
          }}
          onKeyDown={onKeyDown}
        />
        <div ref={mirrorRef} className="dsc-model-search-mirror" aria-hidden="true">
          <span ref={travelRef} className="dsc-model-search-travel">{clearingText ?? ''}</span>
        </div>
        <div ref={placeholderRef} className="dsc-model-search-placeholder" aria-hidden="true">
          {placeholder}
        </div>
        <div ref={glowRef} className="dsc-model-search-glow" aria-hidden="true" />
        <button
          type="button"
          className="dsc-model-search-clear"
          aria-label={clearLabel}
          tabIndex={query === '' ? -1 : undefined}
          onPointerDown={keepFocus}
          onMouseDown={keepFocus}
          onClick={event => {
            event.stopPropagation()
            clearWithDissolve()
            inputRef.current?.focus({ preventScroll: true })
          }}
        >
          <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </div>
    </div>
  )
})
