import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

const TOOLTIP_MARGIN = 8
const TOOLTIP_GAP = 6

export interface FloatingTooltipProps {
  readonly label: string
  readonly side?: 'top' | 'bottom'
  readonly delayMs?: number
  readonly children: ReactNode
}

/**
 * Host-style portalled tooltip matching `dsh-claude-style`'s `primitives.Tooltip`
 * placement and z-index layer above floating picker popovers.
 */
export function FloatingTooltip({
  label,
  side = 'bottom',
  delayMs = 80,
  children,
}: FloatingTooltipProps) {
  const anchorRef = useRef<HTMLSpanElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const delayTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const tipId = useId()
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: TOOLTIP_MARGIN, top: TOOLTIP_MARGIN })

  const clearTimer = () => {
    if (delayTimer.current !== null) clearTimeout(delayTimer.current)
    delayTimer.current = null
  }

  const show = () => {
    if (label === '') return
    clearTimer()
    if (delayMs <= 0) {
      setOpen(true)
      return
    }
    delayTimer.current = setTimeout(() => {
      delayTimer.current = null
      setOpen(true)
    }, delayMs)
  }

  const hide = () => {
    clearTimer()
    setOpen(false)
  }

  useEffect(() => clearTimer, [])

  useEffect(() => {
    if (label === '' && open) setOpen(false)
  }, [label, open])

  useLayoutEffect(() => {
    if (!open || anchorRef.current === null || tipRef.current === null) return
    const place = () => {
      const anchor = anchorRef.current
      const tip = tipRef.current
      const view = anchor?.ownerDocument.defaultView
      if (anchor === null || tip === null || view === null || view === undefined) return
      const box = anchor.getBoundingClientRect()
      const width = tip.offsetWidth
      const height = tip.offsetHeight
      const left = Math.max(
        TOOLTIP_MARGIN,
        Math.min(box.left + (box.width - width) / 2, view.innerWidth - width - TOOLTIP_MARGIN),
      )
      const above = box.top - TOOLTIP_GAP - height
      const below = box.bottom + TOOLTIP_GAP
      let top = side === 'top' ? above : below
      if (side === 'top' && above < TOOLTIP_MARGIN && below + height <= view.innerHeight - TOOLTIP_MARGIN) {
        top = below
      } else if (side === 'bottom' && below + height > view.innerHeight - TOOLTIP_MARGIN && above >= TOOLTIP_MARGIN) {
        top = above
      }
      top = Math.max(TOOLTIP_MARGIN, Math.min(top, view.innerHeight - height - TOOLTIP_MARGIN))
      setPos({ left: Math.round(left), top: Math.round(top) })
    }
    place()
  }, [label, open, side])

  const doc = anchorRef.current?.ownerDocument

  return (
    <>
      <span
        ref={anchorRef}
        className="dsc-model-tooltip-anchor"
        aria-describedby={open ? tipId : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {children}
      </span>
      {open && label !== '' && doc !== undefined
        ? createPortal(
            <div
              ref={tipRef}
              id={tipId}
              className="dsc-model-tooltip"
              role="tooltip"
              data-portal="true"
              data-side={side}
              style={{ left: pos.left, top: pos.top }}
            >
              {label}
            </div>,
            doc.body,
          )
        : null}
    </>
  )
}
