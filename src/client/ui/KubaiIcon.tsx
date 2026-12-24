import { useEffect, useMemo, useRef } from 'react'
import { animate, bindTrigger } from 'kubai-icons/runtime'
import {
  KUBAI_ICONS,
  KUBAI_LINE_VARIANT,
  kubaiLineInnerHtml,
  type KubaiIconName,
} from '../shared/kubai-icons.ts'

export interface KubaiIconProps {
  readonly name: KubaiIconName
  readonly size?: number
  readonly themeIcon?: 'sun' | 'moon'
}

/**
 * React wrapper for a hover-animated Kubai `line-duo` icon.
 *
 * Renders the static `<svg>` markup immediately on first commit (so tests and
 * initial paint see the real icon with zero flash) and attaches the Kubai
 * physics controller to the enclosing `<button>` for smooth hover micro-motion.
 */
export function KubaiIcon({ name, size = 16, themeIcon }: KubaiIconProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const innerHtml = useMemo(() => kubaiLineInnerHtml(name), [name])

  useEffect(() => {
    const svg = svgRef.current
    if (svg === null) return
    const data = KUBAI_ICONS[name]
    const target = svg.closest('button') ?? svg
    let controller: ReturnType<typeof animate> | null = null
    let unbind: (() => void) | null = null
    try {
      controller = animate(svg, data, { variant: KUBAI_LINE_VARIANT })
      unbind = bindTrigger(target, controller, data)
    } catch {
      // Static SVG still renders cleanly when animation APIs are unavailable.
    }
    return () => {
      try { unbind?.() } catch { /* ignore */ }
      try { controller?.destroy() } catch { /* ignore */ }
    }
  }, [name, innerHtml])

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      overflow="visible"
      className={`kubai-icon kubai-line kubai-icon-${name}`}
      data-dsc-theme-icon={themeIcon}
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: innerHtml }}
    />
  )
}
