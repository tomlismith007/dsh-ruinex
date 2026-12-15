import { mountStyle } from '../../core/cleanup.ts'
import { CleanupScope } from '../../core/cleanup.ts'
import type { ThemeFeature } from '../../activation.ts'
import { frameScheduler, type FrameScheduler } from '../../compat/frame.ts'
import { createSurfaceObserver } from '../../compat/surface-observer.ts'
import {
  COLLAPSED_NEW_SESSION_FALLBACK_LEFT,
  COLLAPSED_NEW_SESSION_GAP,
  COLLAPSED_NEW_SESSION_WIDTH,
  createCollapsedNewSessionController,
} from './collapsed-new-session.ts'
import {
  INITIAL_CAPTION_SETTLE_STATE,
  reduceCaptionSettleState,
  type CaptionSettleState,
} from './settle-state.ts'
import { corridorBudget, tabsBudget } from './tabs-budget.ts'
import headerBandCss from './header-band.css'
import tabsCapsuleCss from './tabs-capsule.css'

const HEADER_SELECTOR = '[data-slot="conversation.header"] > header'
const SESSION_HEADER_SELECTOR = '[data-slot="conversation.session.header"]'
const FRAME_SELECTOR = '[data-slot="root"] > div'
const MENU_SELECTOR = '[data-windows-menu]'

const HEADER_ATTR = 'data-dsc-header-band'
const TITLE_ATTR = 'data-dsc-header-band-title'
const UTILITIES_ATTR = 'data-dsc-header-band-utilities'
const CORNER_ATTR = 'data-dsc-header-band-corner'
const TABS_ATTR = 'data-dsc-header-band-tabs'
const MORE_ATTR = 'data-dsc-header-band-more'
const STATE_ATTR = 'data-dsc-header-band-state'

const PAD_LEFT_VAR = '--dsc-band-pad-left'
const PAD_RIGHT_VAR = '--dsc-band-pad-right'
const LEFT_VAR = '--dsc-band-left'
const MAX_VAR = '--dsc-band-max'
const CORRIDOR_VAR = '--dsc-band-corridor-width'
const CAPSULE_WIDTH_VAR = '--dsc-band-capsule-width'
const CAPSULE_OFFSET_VAR = '--dsc-band-capsule-offset'
const DRAG_LEFT_VAR = '--dsc-band-drag-left'
const DRAG_WIDTH_VAR = '--dsc-band-drag-width'

const ROOT_WCO_HEIGHT_VAR = '--dsc-wco-height'
const ROOT_WCO_WIDTH_VAR = '--dsc-wco-width'
const ROOT_MENU_RIGHT_VAR = '--dsc-windows-menu-right'
const ROOT_MENU_WIDTH_VAR = '--dsc-windows-menu-width'

const GAP = 8
const BASE_PAD_LEFT = 14
const BASE_PAD_RIGHT = 4
const WCO_CLEARANCE_GAP = 4
const FALLBACK_HEIGHT = 40
const FALLBACK_CONTROLS = 140
const ANIMATION_SETTLE_SAFETY_MS = 420

const ROLE_ATTRIBUTES = [HEADER_ATTR, TITLE_ATTR, UTILITIES_ATTR, CORNER_ATTR, TABS_ATTR, MORE_ATTR] as const
const LAYOUT_VARIABLES = [
  PAD_LEFT_VAR,
  PAD_RIGHT_VAR,
  LEFT_VAR,
  MAX_VAR,
  CORRIDOR_VAR,
  CAPSULE_WIDTH_VAR,
  CAPSULE_OFFSET_VAR,
  DRAG_LEFT_VAR,
  DRAG_WIDTH_VAR,
] as const

interface WindowControlsOverlayLike {
  readonly visible?: boolean
  getTitlebarAreaRect?(): DOMRect
  addEventListener?(type: 'geometrychange', listener: () => void): void
  removeEventListener?(type: 'geometrychange', listener: () => void): void
}

interface CaptionBand {
  readonly height: number
  readonly controls: number
  readonly width: number
}

interface HeaderParts {
  readonly header: HTMLElement
  readonly title: HTMLElement | null
  readonly utilities: HTMLElement | null
  readonly corner: HTMLElement | null
  readonly tabs: HTMLElement | null
  readonly more: readonly HTMLElement[]
}

interface FrameMetrics {
  readonly band: CaptionBand | null
  readonly menuWidth: number
  readonly menuRight: number
  readonly leadingRight: number
}

type BandMode = 'inline' | 'wrapped' | 'blank'

interface Placement {
  readonly parts: HeaderParts
  readonly mode: BandMode
  readonly padLeft: number
  readonly padRight: number
  readonly titleMax: number | null
  readonly tabsBoxLeft: number | null
  readonly corridorWidth: number | null
  readonly capsuleWidth: number | null
  readonly capsuleOffset: number | null
  readonly dragLeft: number
  readonly dragWidth: number
}

interface PlacementState {
  /** The cap the last placement wrote; a title at this width is truncated. */
  titleCap: number
  /** The title text the cached natural width belongs to. */
  titleText: string | null
  /** The title's uncapped width for `titleText`, read once per text. */
  titleNatural: number | null
}

interface Pen {
  readonly element: HTMLElement
  readonly attributes: Readonly<Record<string, string>>
  readonly variables: Readonly<Record<string, string>>
}

function number(value: string): number {
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function overlayOf(document: Document): WindowControlsOverlayLike | null {
  const navigator = document.defaultView?.navigator as
    | (Navigator & { readonly windowControlsOverlay?: WindowControlsOverlayLike })
    | undefined
  return navigator?.windowControlsOverlay ?? null
}

/** The Windows caption geometry, or null when the shell has no caption row. */
export function captionBand(document: Document): CaptionBand | null {
  if (!document.documentElement.hasAttribute('data-windows-titlebar')) return null
  const overlay = overlayOf(document)
  if (overlay?.visible === false) return null
  // Prefer window.innerWidth over documentElement.clientWidth so reading the
  // viewport width never forces a synchronous full-document layout flush.
  const width = document.defaultView?.innerWidth || document.documentElement.clientWidth || 0
  if (width <= 0) return null
  const rect = overlay?.visible === true && typeof overlay.getTitlebarAreaRect === 'function'
    ? overlay.getTitlebarAreaRect()
    : null
  const rootStyle = document.defaultView?.getComputedStyle(document.documentElement)
  const declared = number(
    rootStyle?.getPropertyValue('--dsh-frame-top-clearance') || '',
  ) || number(
    rootStyle?.getPropertyValue('--dsh-windows-titlebar-height') || '',
  )
  const height = rect !== null && rect.height > 0 ? Math.round(rect.height) : declared || FALLBACK_HEIGHT
  const controls = rect !== null && rect.width > 0
    ? Math.max(0, Math.round(width - rect.right))
    : FALLBACK_CONTROLS
  return { height, controls, width }
}

function directChildOf(element: Element, parent: Element): HTMLElement | null {
  let current: Element | null = element
  while (current !== null && current.parentElement !== parent) current = current.parentElement
  return current as HTMLElement | null
}

function wrapperFor(row: HTMLElement, slot: string): HTMLElement | null {
  const anchor = row.querySelector<HTMLElement>(`[data-slot="${slot}"]`)
  return anchor === null ? null : directChildOf(anchor, row)
}

function tabsRow(titleRow: HTMLElement): HTMLElement | null {
  const parent = titleRow.parentElement
  if (parent === null) return null
  for (const child of parent.children) {
    if (child.matches('[role="tablist"]')) return child as HTMLElement
    for (const grandchild of child.children) {
      if (grandchild.matches('[role="tablist"]')) return child as HTMLElement
    }
  }
  return null
}

function moreWrappers(tabs: HTMLElement | null): HTMLElement[] {
  if (tabs === null) return []
  const wrappers: HTMLElement[] = []
  for (const child of tabs.children) {
    if (!child.matches('[role="tablist"]')) wrappers.push(child as HTMLElement)
  }
  return wrappers
}

function headerParts(document: Document): HeaderParts | null {
  const header = document.querySelector<HTMLElement>(HEADER_SELECTOR)
  const slot = header?.querySelector<HTMLElement>(SESSION_HEADER_SELECTOR) ?? null
  const titleRow = slot?.firstElementChild ?? null
  if (header === null || titleRow === null) return null
  const row = titleRow as HTMLElement
  const titleAnchor = row.querySelector<HTMLElement>('nav[aria-label="session.hierarchy"]')
    ?? row.querySelector<HTMLElement>('nav')
  const title = titleAnchor === null ? null : directChildOf(titleAnchor, row)
  const tabs = tabsRow(row)
  return {
    header,
    title,
    utilities: wrapperFor(row, 'conversation.session.header.utilities'),
    corner: wrapperFor(row, 'conversation.session.header.corner'),
    tabs,
    more: moreWrappers(tabs),
  }
}

function widthOf(element: HTMLElement | null): number {
  if (element === null) return 0
  const box = element.getBoundingClientRect()
  return Number.isFinite(box.width) && box.width > 0 ? box.width : 0
}

/**
 * Visual width of the stitched capsule: the tablist plus the `...` wrapper.
 * 0 means "not measured yet" so the budget falls back to `CAPSULE_MIN`.
 */
function capsuleWidth(tabs: HTMLElement | null): number {
  if (tabs === null) return 0
  let width = 0
  let listMeasured = false
  for (const child of tabs.children) {
    const measured = widthOf(child as HTMLElement)
    if (measured <= 0) continue
    if (child.matches('[role="tablist"]')) listMeasured = true
    width += measured
  }
  return listMeasured ? width : 0
}

function menuWidthOf(document: Document): number {
  if (document.documentElement.hasAttribute('data-fullscreen')) return 0
  const menu = document.querySelector<HTMLElement>(MENU_SELECTOR)
  if (menu === null) return 0
  if (menu.offsetWidth > 0) return menu.offsetWidth
  const rect = menu.getBoundingClientRect()
  return Number.isFinite(rect.width) && rect.width > 0 ? rect.width : 0
}

/**
 * Resolve [data-windows-menu]'s resting right edge in viewport pixels.
 *
 * Prefer the untransformed layout geometry (`computed left + offsetWidth`) so
 * any transient transform never reports a stale mid-flight right edge that
 * would let the title or repositioned New Session icon overlap it.
 */
function readFrameMetrics(document: Document, frame: HTMLElement | null): FrameMetrics {
  const band = captionBand(document)
  if (band === null) {
    return { band: null, menuWidth: 0, menuRight: 0, leadingRight: 0 }
  }
  const menuWidth = menuWidthOf(document)
  const menuRight = menuRightOf(document, menuWidth)
  const collapsed = frame?.getAttribute('data-sidebar-collapsed') === 'true'
  const leadingRight = collapsed
    ? (menuRight > 0 ? menuRight + COLLAPSED_NEW_SESSION_GAP : COLLAPSED_NEW_SESSION_FALLBACK_LEFT)
      + COLLAPSED_NEW_SESSION_WIDTH
    : menuRight
  return { band, menuWidth, menuRight, leadingRight }
}

function menuRightOf(document: Document, premeasuredWidth?: number): number {
  if (document.documentElement.hasAttribute('data-fullscreen')) return 0
  const menu = document.querySelector<HTMLElement>(MENU_SELECTOR)
  if (menu === null) return 0
  const view = document.defaultView
  const width = premeasuredWidth ?? menuWidthOf(document)
  const styleLeft = view ? number(view.getComputedStyle(menu).left) : 0
  if (styleLeft > 0 && width > 0) return styleLeft + width
  const rect = menu.getBoundingClientRect()
  return Number.isFinite(rect.right) ? Math.max(0, rect.right) : 0
}

function syncRootMetrics(document: Document, metrics: FrameMetrics): void {
  const root = document.documentElement
  const { band } = metrics
  if (band === null) {
    root.style.removeProperty(ROOT_WCO_HEIGHT_VAR)
    root.style.removeProperty(ROOT_WCO_WIDTH_VAR)
    root.style.removeProperty(ROOT_MENU_RIGHT_VAR)
    root.style.removeProperty(ROOT_MENU_WIDTH_VAR)
    return
  }
  const nextHeight = `${band.height}px`
  const nextWidth = `${band.controls}px`
  const menuRight = Math.round(metrics.menuRight)
  const menuWidth = Math.round(metrics.menuWidth)
  if (root.style.getPropertyValue(ROOT_WCO_HEIGHT_VAR) !== nextHeight) {
    root.style.setProperty(ROOT_WCO_HEIGHT_VAR, nextHeight)
  }
  if (root.style.getPropertyValue(ROOT_WCO_WIDTH_VAR) !== nextWidth) {
    root.style.setProperty(ROOT_WCO_WIDTH_VAR, nextWidth)
  }
  if (menuRight > 0) {
    const nextMenu = `${menuRight}px`
    if (root.style.getPropertyValue(ROOT_MENU_RIGHT_VAR) !== nextMenu) {
      root.style.setProperty(ROOT_MENU_RIGHT_VAR, nextMenu)
    }
  } else if (root.style.getPropertyValue(ROOT_MENU_RIGHT_VAR) !== '') {
    root.style.removeProperty(ROOT_MENU_RIGHT_VAR)
  }
  if (menuWidth > 0) {
    const nextMenuWidth = `${menuWidth}px`
    if (root.style.getPropertyValue(ROOT_MENU_WIDTH_VAR) !== nextMenuWidth) {
      root.style.setProperty(ROOT_MENU_WIDTH_VAR, nextMenuWidth)
    }
  } else if (root.style.getPropertyValue(ROOT_MENU_WIDTH_VAR) !== '') {
    root.style.removeProperty(ROOT_MENU_WIDTH_VAR)
  }
}

function inputSignature(metrics: FrameMetrics, headerBox: DOMRect | null): string {
  const { band } = metrics
  return [
    band?.width ?? 0,
    band?.height ?? 0,
    band?.controls ?? 0,
    headerBox?.left ?? 0,
    headerBox?.width ?? 0,
    headerBox?.right ?? 0,
    metrics.menuRight,
    metrics.leadingRight,
  ].join('|')
}

/**
 * Read the title's uncapped width from the DOM without tearing down the header
 * or the tab corridor.
 */
function measureTitle(title: HTMLElement): number {
  const prevMax = title.style.getPropertyValue(MAX_VAR)
  const marked = title.hasAttribute(TITLE_ATTR)
  if (marked) title.removeAttribute(TITLE_ATTR)
  if (prevMax !== '') title.style.removeProperty(MAX_VAR)
  const raw = title.getBoundingClientRect()
  if (prevMax !== '') title.style.setProperty(MAX_VAR, prevMax)
  if (marked) title.setAttribute(TITLE_ATTR, '')
  return Number.isFinite(raw.width) && raw.width > 0 ? raw.width : 0
}

const MIN_DRAG_WIDTH = 24

function emptyDragSpan(
  intervals: ReadonlyArray<readonly [number, number]>,
): { readonly left: number; readonly width: number } {
  let bestLeft = 0
  let bestWidth = 0
  for (const [start, end] of intervals) {
    const width = Math.floor(end - start)
    if (width >= MIN_DRAG_WIDTH && width > bestWidth) {
      bestLeft = Math.ceil(start)
      bestWidth = width
    }
  }
  return { left: bestLeft, width: bestWidth }
}

function placementFor(
  metrics: FrameMetrics,
  parts: HeaderParts | null,
  headerBox: DOMRect | null,
  state: PlacementState,
): Placement | null {
  const { band } = metrics
  if (band === null || parts === null || headerBox === null || headerBox.width <= 0) return null

  // Leading clearance inside the centre card: reserve room for
  // [data-windows-menu] and (when collapsed) the repositioned New Session icon.
  const leadingRight = metrics.leadingRight
  const padLeft = headerBox.left < leadingRight + GAP
    ? Math.max(BASE_PAD_LEFT, Math.round(leadingRight - headerBox.left + GAP))
    : BASE_PAD_LEFT

  // Trailing clearance inside the centre card: only reserve WCO room when the
  // centre card reaches the native — □ × overlay (i.e. right panel is closed).
  const wcoLeft = band.width - band.controls
  const wcoOverlap = Math.max(0, headerBox.right - wcoLeft)
  const padRight = wcoOverlap > 0
    ? Math.max(BASE_PAD_RIGHT, Math.round(wcoOverlap) + WCO_CLEARANCE_GAP)
    : BASE_PAD_RIGHT

  // Blank session: no title or tabs, only the corner controls need WCO clearance.
  if (parts.title === null) {
    const cornerWidth = widthOf(parts.corner)
    const blankDrag = emptyDragSpan([[padLeft, headerBox.width - padRight - cornerWidth - 12]])
    return {
      parts,
      mode: 'blank',
      padLeft,
      padRight,
      titleMax: null,
      tabsBoxLeft: null,
      corridorWidth: null,
      capsuleWidth: null,
      capsuleOffset: null,
      dragLeft: blankDrag.left,
      dragWidth: blankDrag.width,
    }
  }

  const title = parts.title
  const titleBox = title.getBoundingClientRect()
  const boxWidth = Number.isFinite(titleBox.width) && titleBox.width > 0 ? titleBox.width : 0
  const scrollWidth = Number.isFinite(title.scrollWidth) && title.scrollWidth > 0 ? title.scrollWidth : 0
  const measuredWidth = boxWidth > 0 ? boxWidth : scrollWidth
  const titleText = title.textContent ?? ''
  if (state.titleText !== titleText) {
    state.titleText = titleText
    state.titleNatural = null
  }
  const capped = title.hasAttribute(TITLE_ATTR)
    && state.titleCap >= 0
    && measuredWidth >= state.titleCap - 0.5
  let titleNatural = measuredWidth
  if (capped && state.titleNatural === null) {
    const natural = measureTitle(title)
    if (natural > 0) state.titleNatural = natural
  }
  if (capped && state.titleNatural !== null) titleNatural = state.titleNatural

  const utilitiesWidth = widthOf(parts.utilities)
  const cornerWidth = widthOf(parts.corner)
  const rightCluster = utilitiesWidth + cornerWidth + (utilitiesWidth > 0 && cornerWidth > 0 ? GAP : 0)

  // All corridor coordinates live in the centre card header's own local frame.
  const left = padLeft
  const rightStop = headerBox.width - padRight - (rightCluster > 0 ? rightCluster + GAP : 0)
  const corridor = rightStop - left
  const measuredCapsule = parts.tabs === null ? 0 : capsuleWidth(parts.tabs)

  // When flex crushed the title to 0px before placement, fall back cleanly to
  // wrapped mode instead of abandoning the header (which would clip buttons).
  if (titleNatural <= 0) {
    if (corridor <= 0) return null
    const painted = Math.max(0, Math.ceil(measuredCapsule))
    return {
      parts,
      mode: 'wrapped',
      padLeft,
      padRight,
      titleMax: null,
      tabsBoxLeft: null,
      corridorWidth: parts.tabs === null ? null : Math.max(120, Math.round(headerBox.width - 24)),
      capsuleWidth: parts.tabs === null ? null : painted,
      capsuleOffset: parts.tabs === null ? null : 0,
      dragLeft: 0,
      dragWidth: 0,
    }
  }

  const budget = parts.tabs === null
    ? corridorBudget(corridor, left)
    : tabsBudget({
        corridor,
        capsuleWidth: measuredCapsule,
        columnCenter: headerBox.width / 2,
        left,
        rightStop,
        titleWidth: titleNatural,
      })

  if (budget === null) {
    // Narrow centre card: keep row 1 cleanly aligned on y = 20px with menu &
    // WCO clearance, and drop the tabs capsule to row 2 at full card width.
    const painted = Math.max(0, Math.ceil(measuredCapsule))
    const wrappedDrag = emptyDragSpan([[left + titleNatural + 8, rightStop - 4]])
    return {
      parts,
      mode: 'wrapped',
      padLeft,
      padRight,
      titleMax: null,
      tabsBoxLeft: null,
      corridorWidth: parts.tabs === null ? null : Math.max(120, Math.round(headerBox.width - 24)),
      capsuleWidth: parts.tabs === null ? null : painted,
      capsuleOffset: parts.tabs === null ? null : 0,
      dragLeft: wrappedDrag.left,
      dragWidth: wrappedDrag.width,
    }
  }

  state.titleCap = Math.round(budget.titleMax)
  let tabsBoxLeft: number | null = null
  let corridorWidth: number | null = null
  let paintedWidth: number | null = null
  let capsuleOffset: number | null = null
  const titleRight = left + Math.min(titleNatural, budget.titleMax)
  let dragSpan: { readonly left: number; readonly width: number }
  if (parts.tabs !== null) {
    // Pin the measured tabs box strictly inside [left, rightStop] so it NEVER
    // overshoots onto the trailing utilities/corner buttons, while placing the
    // painted capsule at budget.capsuleLeft via its leading padding offset.
    corridorWidth = Math.round(budget.boxWidth)
    const budgetWidth = Math.max(0, Math.ceil(budget.capsuleWidth ?? measuredCapsule))
    const capLeft = Math.round(budget.capsuleLeft ?? budget.center)
    tabsBoxLeft = Math.round(left)
    capsuleOffset = Math.max(0, capLeft - tabsBoxLeft)
    paintedWidth = Math.max(0, Math.ceil(measuredCapsule))
    dragSpan = emptyDragSpan([
      [titleRight + 8, capLeft - 8],
      [capLeft + budgetWidth + 8, rightStop - 4],
    ])
  } else {
    dragSpan = emptyDragSpan([[titleRight + 8, rightStop - 4]])
  }

  return {
    parts,
    mode: 'inline',
    padLeft,
    padRight,
    titleMax: Math.round(budget.titleMax),
    tabsBoxLeft,
    corridorWidth,
    capsuleWidth: paintedWidth,
    capsuleOffset,
    dragLeft: dragSpan.left,
    dragWidth: dragSpan.width,
  }
}

function settlePens(pens: Pen[], next: readonly Pen[]): boolean {
  const wanted = new Map(next.map(pen => [pen.element, pen]))
  let changed = false
  for (const pen of pens) {
    if (wanted.has(pen.element)) continue
    for (const attribute of ROLE_ATTRIBUTES) {
      if (!pen.element.hasAttribute(attribute)) continue
      pen.element.removeAttribute(attribute)
      changed = true
    }
    for (const variable of LAYOUT_VARIABLES) {
      if (pen.element.style.getPropertyValue(variable) === '') continue
      pen.element.style.removeProperty(variable)
      changed = true
    }
  }
  for (const pen of next) {
    for (const attribute of ROLE_ATTRIBUTES) {
      const value = pen.attributes[attribute]
      if (value === undefined) {
        if (!pen.element.hasAttribute(attribute)) continue
        pen.element.removeAttribute(attribute)
        changed = true
      } else {
        if (pen.element.getAttribute(attribute) === value) continue
        pen.element.setAttribute(attribute, value)
        changed = true
      }
    }
    for (const variable of LAYOUT_VARIABLES) {
      const value = pen.variables[variable] ?? ''
      if (pen.element.style.getPropertyValue(variable) === value) continue
      if (value === '') pen.element.style.removeProperty(variable)
      else pen.element.style.setProperty(variable, value)
      changed = true
    }
  }
  return changed
}

function pensFor(placement: Placement): Pen[] {
  const { parts: { header, title, utilities, corner, tabs, more }, mode } = placement
  const pens: Pen[] = [{
    element: header,
    attributes: { [HEADER_ATTR]: mode },
    variables: {
      [PAD_LEFT_VAR]: `${placement.padLeft}px`,
      [PAD_RIGHT_VAR]: `${placement.padRight}px`,
      [DRAG_LEFT_VAR]: `${placement.dragLeft}px`,
      [DRAG_WIDTH_VAR]: `${placement.dragWidth}px`,
    },
  }]
  if (title !== null) {
    pens.push({
      element: title,
      attributes: { [TITLE_ATTR]: '' },
      variables: placement.titleMax !== null ? { [MAX_VAR]: `${placement.titleMax}px` } : {},
    })
  }
  if (utilities !== null) {
    pens.push({
      element: utilities,
      attributes: { [UTILITIES_ATTR]: '' },
      variables: {},
    })
  }
  if (corner !== null) {
    pens.push({
      element: corner,
      attributes: { [CORNER_ATTR]: '' },
      variables: {},
    })
  }
  if (
    tabs !== null
    && placement.corridorWidth !== null
    && placement.capsuleWidth !== null
    && placement.capsuleOffset !== null
  ) {
    const vars: Record<string, string> = {
      [CORRIDOR_VAR]: `${placement.corridorWidth}px`,
      [CAPSULE_WIDTH_VAR]: `${placement.capsuleWidth}px`,
      [CAPSULE_OFFSET_VAR]: `${placement.capsuleOffset}px`,
    }
    if (placement.tabsBoxLeft !== null) vars[LEFT_VAR] = `${placement.tabsBoxLeft}px`
    pens.push({
      element: tabs,
      attributes: { [TABS_ATTR]: '' },
      variables: vars,
    })
    for (const wrapper of more) {
      pens.push({
        element: wrapper,
        attributes: { [MORE_ATTR]: '' },
        variables: {},
      })
    }
  }
  return pens
}

/**
 * Align the conversation header inside the top-wrapped Windows centre card.
 *
 * The host owns every node and handler. This adapter stamps role attributes
 * and writes card-local clearance and capsule variables, keeping title,
 * utilities and corner inside the centre card while dynamically clearing
 * [data-windows-menu] (when the left sidebar collapses) and the native Window
 * Controls Overlay (when the right panel is closed).
 */
export function mountHeaderBand(
  document: Document,
  report: (error: unknown) => void,
): () => void {
  const Resize = document.defaultView?.ResizeObserver ?? globalThis.ResizeObserver
  const lifecycle = new CleanupScope(report)
  const control = new AbortController()
  lifecycle.add(() => control.abort())
  let pens: Pen[] = []
  let resize: ResizeObserver | null = null
  let menuResize: ResizeObserver | null = null
  let watched: HTMLElement | null = null
  let watchedMenu: HTMLElement | null = null
  let settleState: CaptionSettleState = INITIAL_CAPTION_SETTLE_STATE
  let settleSignature = ''
  let lastHeader: HTMLElement | null = null
  let lastTitle: HTMLElement | null = null
  let stateHost: HTMLElement | null = null
  const state: PlacementState = { titleCap: 0, titleText: null, titleNatural: null }
  const overlay = overlayOf(document)
  const collapsedNewSession = createCollapsedNewSessionController(document)
  lifecycle.add(() => collapsedNewSession.dispose())

  let animatingFrame: HTMLElement | null = null
  let animationTimer: ReturnType<typeof setTimeout> | null = null
  let pendingAfterAnimation = false

  const frameOf = (): HTMLElement | null => document.querySelector<HTMLElement>(FRAME_SELECTOR)
  const isAnimating = (frame: HTMLElement | null = frameOf()): boolean => frame?.hasAttribute('data-animating') === true

  const clearAnimationFreeze = () => {
    if (animationTimer !== null) {
      clearTimeout(animationTimer)
      animationTimer = null
    }
    if (animatingFrame !== null) {
      animatingFrame.removeEventListener('transitionend', onFrameTransitionEnd)
      animatingFrame = null
    }
  }

  const endAnimationFreeze = () => {
    clearAnimationFreeze()
    if (control.signal.aborted) return
    if (pendingAfterAnimation) {
      pendingAfterAnimation = false
      schedule.schedule()
    }
  }

  const onFrameTransitionEnd = (event: Event) => {
    const transition = event as TransitionEvent
    if (transition.target !== animatingFrame) return
    if (transition.propertyName && transition.propertyName !== 'grid-template-columns') return
    endAnimationFreeze()
  }

  const beginAnimationFreeze = (frame: HTMLElement) => {
    pendingAfterAnimation = true
    schedule.cancel()
    if (animatingFrame === frame) return
    clearAnimationFreeze()
    animatingFrame = frame
    frame.addEventListener('transitionend', onFrameTransitionEnd)
    animationTimer = setTimeout(endAnimationFreeze, ANIMATION_SETTLE_SAFETY_MS)
  }

  const schedulePass = () => {
    const frame = frameOf()
    if (isAnimating(frame) && frame !== null) {
      beginAnimationFreeze(frame)
      return
    }
    schedule.schedule()
  }

  const publishState = (header: HTMLElement | null, band: CaptionBand | null) => {
    const next = band === null ? null : header
    if (stateHost !== null && stateHost !== next) stateHost.removeAttribute(STATE_ATTR)
    stateHost = next
    if (next !== null && next.getAttribute(STATE_ATTR) !== settleState.status) {
      next.setAttribute(STATE_ATTR, settleState.status)
    }
  }

  const runPass = () => {
    if (control.signal.aborted) return
    try {
      collapsedNewSession.sync()
      const frame = frameOf()
      if (isAnimating(frame) && frame !== null) {
        beginAnimationFreeze(frame)
        return
      }
      const metrics = readFrameMetrics(document, frame)
      const { band } = metrics
      syncRootMetrics(document, metrics)
      const menu = document.querySelector<HTMLElement>(MENU_SELECTOR)
      if (menu !== watchedMenu) {
        menuResize?.disconnect()
        watchedMenu = menu
        if (menu !== null && typeof Resize === 'function') {
          menuResize = new Resize(() => { schedulePass() })
          menuResize.observe(menu)
        }
      }
      const parts = headerParts(document)
      const headerBox = parts?.header.getBoundingClientRect() ?? null
      const signature = inputSignature(metrics, headerBox)
      const partsChanged = parts?.header !== lastHeader || parts?.title !== lastTitle
      if (partsChanged) {
        if (pens.length > 0) settlePens(pens, [])
        pens = []
        state.titleCap = 0
        state.titleText = null
        state.titleNatural = null
        lastHeader = parts?.header ?? null
        lastTitle = parts?.title ?? null
        settleState = reduceCaptionSettleState(settleState, { type: 'inputsChanged', signature })
        settleSignature = signature
      } else if (signature !== settleSignature) {
        settleState = reduceCaptionSettleState(settleState, { type: 'inputsChanged', signature })
        settleSignature = signature
      }
      const placement = placementFor(metrics, parts, headerBox, state)
      const nextPens = placement === null ? [] : pensFor(placement)
      const changed = settlePens(pens, nextPens)
      pens = nextPens
      const header = placement?.parts.header ?? parts?.header ?? null
      if (header !== watched) {
        resize?.disconnect()
        watched = header
        if (header !== null && typeof Resize === 'function') {
          resize = new Resize(() => { schedulePass() })
          resize.observe(header)
        }
      }
      settleState = placement === null || placement.mode === 'wrapped'
        ? reduceCaptionSettleState(settleState, { type: 'fallback', signature })
        : reduceCaptionSettleState(settleState, { type: 'placed', changed, signature })
      publishState(header, band)
      if (settleState.status === 'placing') schedulePass()
    } catch (error) {
      settlePens(pens, [])
      pens = []
      settleState = reduceCaptionSettleState(settleState, { type: 'fallback', signature: settleSignature })
      publishState(lastHeader, null)
      report(error)
    }
  }

  const schedule: FrameScheduler = frameScheduler(runPass, document.defaultView)
  schedule.schedule()

  const observer = createSurfaceObserver(document, report)
  if (observer !== null) {
    lifecycle.add(() => observer.dispose())
    lifecycle.add(observer.subscribe(records => {
      let sidebarToggled = false
      let animationChanged = false
      let rootChromeChanged = false
      const relevant = records.some(record => {
        if (record.type !== 'attributes') {
          if (record.target === document.head || (record.target instanceof Node && document.head?.contains(record.target))) {
            return false
          }
          return true
        }
        if (
          record.target === document.documentElement
          && (record.attributeName === 'data-windows-titlebar' || record.attributeName === 'data-fullscreen')
        ) {
          rootChromeChanged = true
          return true
        }
        if (record.attributeName === 'data-sidebar-collapsed') {
          sidebarToggled = true
          return true
        }
        if (record.attributeName === 'data-animating') {
          animationChanged = true
          return false
        }
        return false
      })
      if (sidebarToggled) {
        const frame = frameOf()
        if (isAnimating(frame) && frame !== null) {
          // Pure attribute/style microtask path during animated track slides
          // (zero forced layout reads). CSS zero-frame clearance covers collapse;
          // on expand reset --dsc-band-pad-left immediately so no 174px gap
          // lingers while the sidebar slides back open. Full pass lands once on
          // transitionend / data-animating removal.
          collapsedNewSession.sync()
          if (frame.getAttribute('data-sidebar-collapsed') !== 'true' && lastHeader !== null && lastHeader.isConnected) {
            lastHeader.style.setProperty(PAD_LEFT_VAR, `${BASE_PAD_LEFT}px`)
          }
          beginAnimationFreeze(frame)
          return
        }
        // Instant (non-animated) toggle settles synchronously before paint.
        schedule.cancel()
        runPass()
        return
      }
      if (animationChanged) {
        collapsedNewSession.sync()
        const frame = frameOf()
        if (isAnimating(frame) && frame !== null) {
          beginAnimationFreeze(frame)
        } else {
          endAnimationFreeze()
        }
      }
      if (rootChromeChanged) {
        clearAnimationFreeze()
        pendingAfterAnimation = false
        schedule.schedule()
        return
      }
      if (relevant) schedulePass()
    }))
  }

  const view = document.defaultView
  const onResize = () => { schedulePass() }
  const onGeometry = () => { schedulePass() }
  view?.addEventListener('resize', onResize)
  overlay?.addEventListener?.('geometrychange', onGeometry)
  lifecycle.add(() => view?.removeEventListener('resize', onResize))
  lifecycle.add(() => overlay?.removeEventListener?.('geometrychange', onGeometry))

  return () => {
    if (control.signal.aborted) return
    control.abort()
    clearAnimationFreeze()
    pendingAfterAnimation = false
    schedule.cancel()
    resize?.disconnect()
    menuResize?.disconnect()
    settlePens(pens, [])
    pens = []
    syncRootMetrics(document, { band: null, menuWidth: 0, menuRight: 0, leadingRight: 0 })
    if (stateHost !== null) stateHost.removeAttribute(STATE_ATTR)
    stateHost = null
    watched = null
    watchedMenu = null
    lastHeader = null
    lastTitle = null
    settleSignature = ''
    settleState = INITIAL_CAPTION_SETTLE_STATE
    state.titleCap = 0
    state.titleText = null
    state.titleNatural = null
    lifecycle.dispose()
  }
}

export const headerBandFeature: ThemeFeature = {
  id: 'header-band',
  install(env) {
    env.cleanup.add(mountStyle(env.document, 'data-dsc-header-band-style', headerBandCss))
    env.cleanup.add(mountStyle(env.document, 'data-dsc-tabs-capsule-style', tabsCapsuleCss))
    env.cleanup.add(mountHeaderBand(
      env.document,
      error => env.logger.error('header band: geometry pass failed', error),
    ))
  },
}
