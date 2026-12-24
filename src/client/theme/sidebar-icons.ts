import { createSurfaceObserver } from '../compat/surface-observer.ts'
import {
  mountKubaiIcon,
  resolvePanelKubaiIcon,
  type KubaiIconName,
} from '../shared/kubai-icons.ts'

const SIDEBAR_SELECTOR = '[data-slot="sidebar"]'
const HOST_SVG_ATTR = 'data-dsc-kubai-host'
const SLOT_CLASS = 'dsc-kubai-slot'
const SLOT_ATTR = 'data-dsc-kubai-icon'

interface MountedIcon {
  readonly hostSvg: SVGElement
  readonly slot: HTMLSpanElement
  readonly name: KubaiIconName
  readonly size: number
  readonly dispose: () => void
}

interface IconTarget {
  readonly hostSvg: SVGElement
  readonly trigger: Element
  readonly name: KubaiIconName
  readonly size: number
  readonly extraClass?: string
}

function directHostSvg(container: Element | null): SVGElement | null {
  if (container === null) return null
  for (const child of container.children) {
    if (child.tagName.toLowerCase() === 'svg' && !child.classList.contains('kubai-icon')) {
      return child as SVGElement
    }
  }
  const nested = container.querySelector<SVGElement>('svg:not(.kubai-icon)')
  return nested
}

function collectTargets(sidebar: Element): IconTarget[] {
  const targets: IconTarget[] = []
  const root = sidebar.querySelector<HTMLElement>('[class*="_root"]')
  const collapsed = root !== null && root.className.includes('_collapsed')

  // 1. Sidebar collapse/expand toggle -> Kubai `sidebar`
  const toggle = sidebar.querySelector<HTMLElement>('[class*="_toggle"]')
  const toggleSvg = directHostSvg(toggle)
  if (toggle !== null && toggleSvg !== null) {
    targets.push({
      hostSvg: toggleSvg,
      trigger: toggle,
      name: 'sidebar',
      size: 16,
      extraClass: 'dsc-kubai-toggle-icon',
    })
  }

  // 2. New Session -> Kubai `square-pen` (方框笔)
  const newSessionBtn = sidebar.querySelector<HTMLElement>(':is([class$="_newSession"], [class*="_newSession "])')
  const newSessionContent = newSessionBtn?.querySelector<HTMLElement>('[class*="_newSessionContent"]') ?? newSessionBtn
  const newSessionSvg = directHostSvg(newSessionContent)
  if (newSessionBtn !== null && newSessionSvg !== null) {
    targets.push({
      hostSvg: newSessionSvg,
      trigger: newSessionBtn,
      name: 'square-pen',
      size: 16,
    })
  }

  // 3. Global panel navigation entries
  for (const row of sidebar.querySelectorAll<HTMLElement>('[class*="_panelList"] [class*="_panelRow"]')) {
    const name = resolvePanelKubaiIcon(row)
    if (name === null) continue
    const glyph = row.querySelector<HTMLElement>('[class*="_panelGlyph"]') ?? row
    const svg = directHostSvg(glyph)
    if (svg === null) continue
    targets.push({
      hostSvg: svg,
      trigger: row.closest('[class*="_panelEntry"]') ?? row,
      name,
      size: 16,
    })
  }

  // 4. Workspaces header & rail quick actions
  const region = sidebar.querySelector<HTMLElement>('[class*="_regionArea"]')
  if (region !== null) {
    const headerSize = collapsed ? 16 : 15
    for (const searchBtn of region.querySelectorAll<HTMLElement>('[class*="_searchButton"]')) {
      const svg = directHostSvg(searchBtn)
      if (svg !== null) {
        targets.push({ hostSvg: svg, trigger: searchBtn, name: 'search', size: headerSize })
      }
    }
    for (const btn of region.querySelectorAll<HTMLElement>('[class*="_sectionHeader"] button')) {
      if (btn.matches('[class*="_searchButton"]')) continue
      const svg = directHostSvg(btn)
      if (svg === null) continue
      const label = `${btn.getAttribute('aria-label') ?? ''} ${btn.getAttribute('title') ?? ''}`.toLowerCase()
      const isViewOptions = btn.getAttribute('aria-haspopup') !== null
        || btn.className.includes('_wide')
        || /视图|显示|排序|筛选|view|sort|filter|option/u.test(label)
      const isAddWorkspace = /添加|新建|工作区|add|workspace/u.test(label)
      const name: KubaiIconName | null = isViewOptions
        ? 'sliders'
        : isAddWorkspace
          ? 'folder-plus'
          : null
      if (name === null) continue
      targets.push({
        hostSvg: svg,
        trigger: btn,
        name,
        size: headerSize,
      })
    }
    for (const projectRow of region.querySelectorAll<HTMLElement>('[class*="_projectRow"]')) {
      const folderWrap = projectRow.querySelector<HTMLElement>('[class*="_folder"]') ?? projectRow
      const svg = directHostSvg(folderWrap)
      if (svg !== null) {
        targets.push({ hostSvg: svg, trigger: projectRow, name: 'folder', size: 16 })
      }
    }
  }

  // 5. Footer Remote entry -> Kubai `monitor`
  for (const remoteEntry of sidebar.querySelectorAll<HTMLElement>('[class*="_footArea"] .dshRemoteSidebarEntry')) {
    const btn = remoteEntry.querySelector<HTMLElement>('.dshRemoteModeButton')
    const iconBox = remoteEntry.querySelector<HTMLElement>('.dshRemoteComputerIcon') ?? btn
    const svg = directHostSvg(iconBox)
    if (btn !== null && svg !== null) {
      targets.push({
        hostSvg: svg,
        trigger: btn,
        name: 'monitor',
        size: collapsed ? 16 : 15,
      })
    }
  }

  return targets
}

/**
 * Mount hover-animated Kubai `line-duo` icons onto host-owned sidebar buttons
 * without removing or mutating React-owned SVG nodes.
 */
export function mountSidebarKubaiIcons(
  document: Document,
  report: (error: unknown) => void,
): () => void {
  let disposed = false
  const mounted = new Map<SVGElement, MountedIcon>()

  const unmountEntry = (hostSvg: SVGElement, entry: MountedIcon) => {
    mounted.delete(hostSvg)
    entry.dispose()
    entry.slot.remove()
    hostSvg.removeAttribute(HOST_SVG_ATTR)
  }

  const sync = () => {
    if (disposed) return
    const sidebar = document.querySelector<HTMLElement>(SIDEBAR_SELECTOR)
    if (sidebar === null) {
      for (const [svg, entry] of [...mounted]) unmountEntry(svg, entry)
      return
    }

    const targets = collectTargets(sidebar)
    const activeSvgs = new Set(targets.map(target => target.hostSvg))

    for (const [svg, entry] of [...mounted]) {
      if (!svg.isConnected || !activeSvgs.has(svg)) {
        unmountEntry(svg, entry)
      }
    }

    for (const target of targets) {
      const existing = mounted.get(target.hostSvg)
      if (
        existing !== undefined
        && existing.name === target.name
        && existing.size === target.size
        && existing.slot.isConnected
      ) {
        if (target.hostSvg.getAttribute(HOST_SVG_ATTR) !== 'true') {
          target.hostSvg.setAttribute(HOST_SVG_ATTR, 'true')
        }
        continue
      }
      if (existing !== undefined) unmountEntry(target.hostSvg, existing)

      const slot = document.createElement('span')
      slot.className = target.extraClass === undefined ? SLOT_CLASS : `${SLOT_CLASS} ${target.extraClass}`
      slot.setAttribute(SLOT_ATTR, target.name)
      slot.setAttribute('aria-hidden', 'true')
      target.hostSvg.setAttribute(HOST_SVG_ATTR, 'true')
      target.hostSvg.after(slot)

      const dispose = mountKubaiIcon(slot, target.trigger, target.name, target.size)
      mounted.set(target.hostSvg, {
        hostSvg: target.hostSvg,
        slot,
        name: target.name,
        size: target.size,
        dispose,
      })
    }
  }

  sync()

  const surface = createSurfaceObserver(document, report)
  const unsubscribe = surface?.subscribe(records => {
    const sidebar = document.querySelector<HTMLElement>(SIDEBAR_SELECTOR)
    for (const record of records) {
      if (record.type === 'attributes') {
        if (
          record.attributeName === 'data-sidebar-collapsed'
          || record.attributeName === 'data-sidebar-drawer'
          || record.attributeName === 'data-dsc-sidebar-rail'
        ) {
          sync()
          return
        }
        continue
      }
      if (record.type === 'childList') {
        const targetEl = record.target instanceof Element ? record.target : record.target.parentElement
        if (
          sidebar === null
          || (targetEl !== null && (sidebar.contains(targetEl) || targetEl.contains(sidebar)))
        ) {
          sync()
          return
        }
      }
    }
  }) ?? (() => {})

  return () => {
    if (disposed) return
    disposed = true
    unsubscribe()
    surface?.dispose()
    for (const [svg, entry] of [...mounted]) unmountEntry(svg, entry)
    mounted.clear()
  }
}
