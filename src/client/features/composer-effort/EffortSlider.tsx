import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'
import type { ComposerEffortPort } from '../../contracts/composer-effort.ts'
import type { ThemeLanguage } from '../../core/locale.ts'
import { sortEffortOptions } from './ladder.ts'
import { drawEffortPixels } from './pixels.ts'

export interface EffortSliderProps {
  readonly port: ComposerEffortPort
  readonly language: ThemeLanguage
}

const PENDING_ECHO_MS = 12_000
const DRAG_THRESHOLD_PX = 3
/**
 * Colors the ladder below the top tier walks: orange, yellow, pink, purple,
 * cyan. A deeper ladder clamps to the last step; the top tier always keeps the
 * slider's end color (accent).
 */
const TIER_STEPS = 5

interface PendingSelection {
  readonly id: string | undefined
  readonly index: number
  readonly timer: ReturnType<typeof setTimeout>
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function EffortSlider({ port, language }: EffortSliderProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const [open, setOpen] = useState(false)
  const [live, setLive] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const pixels = useRef<HTMLCanvasElement>(null)
  const liveValue = useRef<number | null>(null)
  const pressed = useRef(false)
  const draggingNow = useRef(false)
  const downX = useRef(0)
  const pointerId = useRef<number | null>(null)
  const pending = useRef<PendingSelection | null>(null)
  const helpId = useId()
  const dialogId = useId()
  const zh = language === 'zh'
  const label = zh ? '推理强度' : 'Reasoning effort'
  const faster = zh ? '更快' : 'Faster'
  const smarter = zh ? '更强' : 'Smarter'
  const help = zh
    ? '思考强度越高，回答越深入，但耗时更长，也会更快消耗额度。'
    : 'Higher effort produces more thorough answers, but takes longer and uses more of your balance.'

  const options = sortEffortOptions(snapshot.options)
  const max = options.length - 1
  const adjustable = max > 0
  const selectedIndex = Math.max(0, options.findIndex(option => option.id === snapshot.selected))
  const shownIndex = live === null
    ? selectedIndex
    : clamp(Math.round(live), 0, Math.max(0, max))
  const current = options[shownIndex]
  const progress = max <= 0 ? 1 : clamp((live ?? selectedIndex) / max, 0, 1)
  const apex = adjustable && shownIndex === max
  const tier = clamp(max - shownIndex, 0, TIER_STEPS)
  const knobStyle = { left: `${progress * 100}%` } as CSSProperties
  const fillStyle = { width: `${progress * 100}%` } as CSSProperties

  const setLiveValue = (next: number | null) => {
    liveValue.current = next
    setLive(next)
  }

  const clearPending = () => {
    if (pending.current === null) return
    clearTimeout(pending.current.timer)
    pending.current = null
  }

  useEffect(() => {
    const selection = pending.current
    if (selection === null || selection.id === undefined || snapshot.selected !== selection.id) return
    clearPending()
    setLiveValue(null)
  }, [snapshot.selected])

  useEffect(() => () => {
    if (pending.current !== null) clearTimeout(pending.current.timer)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      trigger.current?.focus()
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      const view = root.current?.ownerDocument.defaultView
      if (view !== null && view !== undefined && target instanceof view.Node && root.current?.contains(target) === true) return
      setOpen(false)
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [open])

  useEffect(() => {
    if (!open || !apex) return
    const canvas = pixels.current
    if (canvas === null) return
    const view = canvas.ownerDocument.defaultView
    if (view === null) return
    if (typeof view.requestAnimationFrame !== 'function' || typeof view.ResizeObserver !== 'function') return
    let context: CanvasRenderingContext2D | null
    try {
      context = canvas.getContext('2d')
    } catch {
      return
    }
    if (context === null) return

    const reducedQuery = typeof view.matchMedia === 'function'
      ? view.matchMedia('(prefers-reduced-motion: reduce)')
      : null
    let frame = 0
    let started = 0
    let last = 0
    const now = () => view.performance?.now?.() ?? Date.now()
    const request = (callback: (time: number) => void): number => {
      if (typeof view.requestAnimationFrame === 'function') return view.requestAnimationFrame(callback)
      return view.setTimeout(() => callback(now()), 16)
    }
    const cancel = (id: number) => {
      if (typeof view.cancelAnimationFrame === 'function') view.cancelAnimationFrame(id)
      else view.clearTimeout(id)
    }
    const size = () => {
      const box = canvas.getBoundingClientRect()
      const ratio = Math.min(view.devicePixelRatio || 1, 2)
      const width = Math.round(box.width * ratio)
      const height = Math.round(box.height * ratio)
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
    }
    const draw = (time: number) => {
      if (started === 0) started = time
      if (reducedQuery?.matches === true) {
        drawEffortPixels(canvas, 0, true)
        return
      }
      if (time - last >= 33) {
        last = time
        drawEffortPixels(canvas, time - started, false)
      }
      frame = request(draw)
    }
    const restart = () => {
      if (frame !== 0) cancel(frame)
      frame = 0
      started = 0
      last = 0
      size()
      draw(now())
    }
    const Resize = view.ResizeObserver
    const resize = Resize === undefined ? null : new Resize(restart)
    resize?.observe(canvas)
    reducedQuery?.addEventListener?.('change', restart)
    restart()
    return () => {
      if (frame !== 0) cancel(frame)
      resize?.disconnect()
      reducedQuery?.removeEventListener?.('change', restart)
    }
  }, [open, apex])

  if (snapshot.options.length === 0) return null

  const indexAt = (clientX: number): number => {
    const box = track.current?.getBoundingClientRect()
    if (box === undefined || box.width <= 0 || max <= 0) return 0
    const span = Math.max(0, box.width - 16)
    const x = clamp(clientX - box.left - 8, 0, span)
    return (x / span) * max
  }

  const commit = (target: number) => {
    const next = clamp(Math.round(target), 0, max)
    const option = options[next]
    if (option === undefined) return
    if (next === selectedIndex) {
      clearPending()
      setLiveValue(null)
      return
    }
    if (pending.current?.index === next && pending.current.id === option.id) {
      setLiveValue(next)
      return
    }
    clearPending()
    setLiveValue(next)
    const timer = setTimeout(() => {
      if (pending.current?.timer !== timer) return
      pending.current = null
      setLiveValue(null)
    }, PENDING_ECHO_MS)
    pending.current = { id: option.id, index: next, timer }
    try {
      port.select(option.id)
    } catch (error) {
      clearPending()
      setLiveValue(null)
      throw error
    }
  }

  const finishPointer = () => {
    if (!pressed.current) return
    pressed.current = false
    draggingNow.current = false
    setDragging(false)
    const target = liveValue.current ?? selectedIndex
    const node = track.current
    const activePointer = pointerId.current
    pointerId.current = null
    if (node !== null && activePointer !== null) {
      try {
        if (node.hasPointerCapture?.(activePointer)) node.releasePointerCapture(activePointer)
      } catch {
        // Pointer capture is an enhancement; the document still receives the release.
      }
    }
    commit(target)
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!adjustable || event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    pressed.current = true
    draggingNow.current = false
    downX.current = event.clientX
    pointerId.current = event.pointerId
    setDragging(false)
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId)
    } catch {
      // jsdom and older embedded browsers do not implement pointer capture.
    }
    setLiveValue(indexAt(event.clientX))
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pressed.current) return
    if (!draggingNow.current && Math.abs(event.clientX - downX.current) >= DRAG_THRESHOLD_PX) {
      draggingNow.current = true
      setDragging(true)
    }
    setLiveValue(indexAt(event.clientX))
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!adjustable) return
    const targets: Record<string, number> = {
      ArrowLeft: shownIndex - 1,
      ArrowDown: shownIndex - 1,
      PageDown: shownIndex - 1,
      ArrowRight: shownIndex + 1,
      ArrowUp: shownIndex + 1,
      PageUp: shownIndex + 1,
      Home: 0,
      End: max,
    }
    const target = targets[event.key]
    if (target === undefined) return
    event.preventDefault()
    event.stopPropagation()
    commit(target)
  }

  return (
    <span
      ref={root}
      className="dsc-effort"
      data-dsc-effort
      data-level={shownIndex === max ? 'max' : 'normal'}
      data-tier={tier}
    >
      <button
        ref={trigger}
        type="button"
        className="dsc-effort-trigger"
        aria-haspopup={adjustable ? 'dialog' : undefined}
        aria-expanded={adjustable ? open : undefined}
        aria-controls={adjustable && open ? dialogId : undefined}
        aria-label={`${label}: ${current?.name ?? ''}`}
        title={`${label}: ${current?.name ?? ''}`}
        disabled={!adjustable}
        onClick={() => {
          if (adjustable) setOpen(value => !value)
        }}
      >
        {current?.name ?? (zh ? '强度' : 'Effort')}
      </button>
      {open ? (
        <div
          id={dialogId}
          className="dsc-effort-popover"
          role="dialog"
          aria-label={label}
        >
          <div className="dsc-effort-heading">
            <span className="dsc-effort-title">
              {label}
              <span className="dsc-effort-value" aria-live="polite" aria-atomic="true">
                {current?.name ?? ''}
              </span>
            </span>
            <span className="dsc-effort-help-wrap">
              <button
                type="button"
                className="dsc-effort-help"
                aria-label={zh ? '关于推理强度' : 'About reasoning effort'}
                aria-describedby={helpId}
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                  <path d="M9.8 9.2a2.35 2.35 0 0 1 4.55.82c0 1.8-2.35 2.05-2.35 3.7M12 17.2h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
              <span id={helpId} className="dsc-effort-help-tip" role="tooltip">
                {help}
              </span>
            </span>
          </div>
          <div className="dsc-effort-axis" aria-hidden="true">
            <span>{faster}</span>
            <span>{smarter}</span>
          </div>
          <div
            ref={track}
            className="dsc-effort-track"
            role="slider"
            tabIndex={adjustable ? 0 : -1}
            aria-label={label}
            aria-describedby={helpId}
            aria-orientation="horizontal"
            aria-valuemin={0}
            aria-valuemax={Math.max(0, max)}
            aria-valuenow={shownIndex}
            aria-valuetext={current?.name ?? ''}
            aria-disabled={!adjustable || undefined}
            data-dragging={dragging ? '' : undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={finishPointer}
            onPointerCancel={() => {
              pressed.current = false
              draggingNow.current = false
              pointerId.current = null
              setDragging(false)
              setLiveValue(pending.current?.index ?? null)
            }}
            onLostPointerCapture={finishPointer}
            onKeyDown={onKeyDown}
          >
            <div className="dsc-effort-groove" aria-hidden="true" />
            <div className="dsc-effort-rail" aria-hidden="true">
              <div className="dsc-effort-fill" style={fillStyle} />
              {apex ? <canvas ref={pixels} className="dsc-effort-pixels" aria-hidden="true" /> : null}
              <div className="dsc-effort-ticks">
                {options.map((option, optionIndex) => (
                  <span className="dsc-effort-tick" key={option.id ?? `${option.name}:${optionIndex}`} />
                ))}
              </div>
            </div>
            <div className="dsc-effort-travel" aria-hidden="true">
              <div className="dsc-effort-knob" style={knobStyle} />
            </div>
          </div>
        </div>
      ) : null}
    </span>
  )
}
