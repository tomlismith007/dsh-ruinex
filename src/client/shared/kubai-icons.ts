import { animate, bindTrigger, lineIconMarkup, uid } from 'kubai-icons/runtime'
import type { KubaiIconData } from 'kubai-icons/runtime'
import blocks from 'kubai-icons/line/icons/blocks'
import clock from 'kubai-icons/line/icons/clock'
import fileText from 'kubai-icons/line/icons/file-text'
import folder from 'kubai-icons/line/icons/folder'
import folderPlus from 'kubai-icons/line/icons/folder-plus'
import gitPullRequest from 'kubai-icons/line/icons/git-pull-request'
import layoutGrid from 'kubai-icons/line/icons/layout-grid'
import monitor from 'kubai-icons/line/icons/monitor'
import moon from 'kubai-icons/line/icons/moon'
import puzzle from 'kubai-icons/line/icons/puzzle'
import search from 'kubai-icons/line/icons/search'
import settings from 'kubai-icons/line/icons/settings'
import sidebar from 'kubai-icons/line/icons/sidebar'
import sliders from 'kubai-icons/line/icons/sliders'
import squarePen from 'kubai-icons/line/icons/square-pen'
import sun from 'kubai-icons/line/icons/sun'

/** Two-tone linear Kubai style shared across expanded and collapsed sidebars. */
export const KUBAI_LINE_VARIANT = 'line-duo' as const
export const KUBAI_STROKE_WIDTH = 1.75

const PLACEHOLDER_RE = /__K__/g

export const KUBAI_ICONS = {
  sidebar,
  'square-pen': squarePen,
  puzzle,
  blocks,
  clock,
  'file-text': fileText,
  'git-pull-request': gitPullRequest,
  'layout-grid': layoutGrid,
  'folder-plus': folderPlus,
  folder,
  search,
  sliders,
  monitor,
  sun,
  moon,
  settings,
} as const satisfies Record<string, KubaiIconData>

export type KubaiIconName = keyof typeof KUBAI_ICONS

/** Build static SVG inner markup for a Kubai `line-duo` icon instance. */
export function kubaiLineInnerHtml(name: KubaiIconName, id = uid()): string {
  const data = KUBAI_ICONS[name]
  return lineIconMarkup(data, {
    strokeWidth: KUBAI_STROKE_WIDTH,
    variant: KUBAI_LINE_VARIANT,
  }).replace(PLACEHOLDER_RE, id)
}

/** Build a complete `<svg>` markup string for one Kubai `line-duo` icon. */
export function kubaiLineSvgString(
  name: KubaiIconName,
  size: number,
  extraAttrs = '',
): string {
  const inner = kubaiLineInnerHtml(name)
  const suffix = extraAttrs === '' ? '' : ` ${extraAttrs}`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" overflow="visible" class="kubai-icon kubai-line kubai-icon-${name}" aria-hidden="true" focusable="false"${suffix}>${inner}</svg>`
}

/**
 * Mount a live, hover-animated Kubai `line-duo` icon inside `container`,
 * binding pointer and keyboard-focus triggers to `triggerTarget`.
 */
export function mountKubaiIcon(
  container: HTMLElement,
  triggerTarget: Element,
  name: KubaiIconName,
  size: number,
): () => void {
  const data = KUBAI_ICONS[name]
  container.innerHTML = kubaiLineSvgString(name, size)
  const svg = container.querySelector('svg')
  if (svg === null) return () => { container.textContent = '' }

  let controller: ReturnType<typeof animate> | null = null
  let unbind: (() => void) | null = null
  try {
    controller = animate(svg, data, { variant: KUBAI_LINE_VARIANT })
    unbind = bindTrigger(triggerTarget, controller, data)
  } catch {
    // Headless/minimal DOM fallbacks still keep the crisp static SVG.
  }

  return () => {
    try { unbind?.() } catch { /* ignore */ }
    try { controller?.destroy() } catch { /* ignore */ }
    container.textContent = ''
  }
}

/**
 * Resolve the Kubai icon for a host-owned global sidebar panel button from its
 * localized label / menu semantics. Returns `null` for unknown third-party
 * panels so their custom host icon stays intact.
 */
export function resolvePanelKubaiIcon(button: Element): KubaiIconName | null {
  if (button.getAttribute('aria-haspopup') === 'menu') return 'layout-grid'
  const raw = `${button.getAttribute('aria-label') ?? ''} ${button.textContent ?? ''}`.trim().toLowerCase()
  if (raw === '') return null
  if (raw.includes('插件市场') || raw.includes('market') || raw.includes('store')) return 'blocks'
  if (raw.includes('插件') || raw.includes('plugin')) return 'puzzle'
  if (raw.includes('自动化') || raw.includes('schedule') || raw.includes('automation') || raw.includes('cron')) return 'clock'
  if (raw.includes('上下文') || raw.includes('context') || raw.includes('insight')) return 'file-text'
  if (raw.includes('评审') || raw.includes('review') || raw.includes('pull')) return 'git-pull-request'
  if (raw === '更多' || raw === 'more') return 'layout-grid'
  return null
}
