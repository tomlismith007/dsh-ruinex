import { mountStyle } from '../../core/cleanup.ts'
import { CleanupScope } from '../../core/cleanup.ts'
import type { ThemeFeature } from '../../activation.ts'
import { frameScheduler, type FrameScheduler } from '../../compat/frame.ts'
import { createSurfaceObserver } from '../../compat/surface-observer.ts'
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
const MENU_SELECTOR = '[data-windows-menu]'

const HEADER_ATTR = 'data-dsc-header-band'
const TITLE_ATTR = 'data-dsc-header-band-title'
const UTILITIES_ATTR = 'data-dsc-header-band-utilities'
const CORNER_ATTR = 'data-dsc-header-band-corner'
const TABS_ATTR = 'data-dsc-header-band-tabs'
const STATE_ATTR = 'data-dsc-header-band-state'

const TOP_VAR = '--dsc-band-top'
const LEFT_VAR = '--dsc-band-left'
const RIGHT_VAR = '--dsc-band-right'
const MAX_VAR = '--dsc-band-max'
const CORRIDOR_VAR = '--dsc-band-corridor-width'
const CAPSULE_WIDTH_VAR = '--dsc-band-capsule-width'
const CAPSULE_OFFSET_VAR = '--dsc-band-capsule-offset'

const GAP = 8
const FALLBACK_HEIGHT = 40
const FALLBACK_CONTROLS = 140

const ROLE_ATTRIBUTES = [HEADER_ATTR, TITLE_ATTR, UTILITIES_ATTR, CORNER_ATTR, TABS_ATTR] as const
const LAYOUT_VARIABLES = [
  TOP_VAR,
  LEFT_VAR,
  RIGHT_VAR,
  MAX_VAR,
  CORRIDOR_VAR,
  CAPSULE_WIDTH_VAR,
  CAPSULE_OFFSET_VAR,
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
}

interface Placement {
  readonly parts: HeaderParts
  readonly top: number
  readonly titleLeft: number
  readonly titleMax: number
  readonly utilitiesRight: number | null
  readonly cornerRight: number | null
  readonly tabsBoxLeft: number | null
  readonly corridorWidth: number | null
  readonly capsuleWidth: number | null
  readonly capsuleOffset: number | null
}

interface PlacementState {
  /** The title's flow inset, captured on an unmarked read. */
  titleInset: number | null
  /** The cap the last placement wrote; a title at this width is truncated. */
  titleCap: number
  /** The title text the cached natural width belongs to. */
  titleText: string | null
  /** The title's uncapped width for `titleText`, read once per text. */
  titleNatural: number | null
}

interface Pen {
  readonly element: HTMLElement
  readonly attributes: readonly string[]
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
  const width = document.documentElement.clientWidth || document.defaultView?.innerWidth || 0
  if (width <= 0) return null
  const rect = overlay?.visible === true && typeof overlay.getTitlebarAreaRect === 'function'
    ? overlay.getTitlebarAreaRect()
    : null
  const rootStyle = document.defaultView?.getComputedStyle(document.documentElement)
  const declared = number(
    rootStyle?.getPropertyValue('--dsh-frame-top-clearance') || ''
  ) || number(
    rootStyle?.getPropertyValue('--dsh-windows-titlebar-height') || ''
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

function headerParts(document: Document): HeaderParts | null {
  const header = document.querySelector<HTMLElement>(HEADER_SELECTOR)
  const slot = header?.querySelector<HTMLElement>(SESSION_HEADER_SELECTOR) ?? null
  const titleRow = slot?.firstElementChild ?? null
  if (header === null || titleRow === null) return null
  const row = titleRow as HTMLElement
  const titleAnchor = row.querySelector<HTMLElement>('nav[aria-label="session.hierarchy"]')
    ?? row.querySelector<HTMLElement>('nav')
  const title = titleAnchor === null ? null : directChildOf(titleAnchor, row)
  return {
    header,
    title,
    utilities: wrapperFor(row, 'conversation.session.header.utilities'),
    corner: wrapperFor(row, 'conversation.session.header.corner'),
    tabs: tabsRow(row),
  }
}

function widthOf(element: HTMLElement | null): number {
  if (element === null) return 0
  const box = element.getBoundingClientRect()
  return Number.isFinite(box.width) && box.width > 0 ? box.width : 0
}

/**
 * Visual width of the stitched capsule: the tablist plus the `...` wrapper. The
 * host paints the two halves with no gap of their own, so their widths add up
 * exactly; the budget must use the painted width, not a padded guess. 0 means
 * "not measured yet" so the budget falls back to `CAPSULE_MIN` instead of
 * reading a first frame as a zero-wide capsule.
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

function inputSignature(document: Document, band: CaptionBand | null, parts: HeaderParts | null): string {
  const header = parts?.header.getBoundingClientRect() ?? null
  const menu = document.querySelector<HTMLElement>(MENU_SELECTOR)?.getBoundingClientRect() ?? null
  const leading = document.querySelector<HTMLElement>('[data-conversation-header-leading]')?.getBoundingClientRect() ?? null
  return [
    band?.width ?? 0,
    band?.height ?? 0,
    band?.controls ?? 0,
    header?.left ?? 0,
    header?.width ?? 0,
    menu?.right ?? 0,
    leading?.left ?? 0,
    leading?.width ?? 0,
  ].join('|')
}

/**
 * The leading geometry the title's flow inset is captured against.
 *
 * A window resize changes the corridor but never these numbers, so the inset
 * survives a drag instead of forcing an unmarked re-read on every frame. A
 * sidebar move or a native-menu change does recapture it once.
 */
function leadingSignature(document: Document, parts: HeaderParts | null): string {
  const header = parts?.header.getBoundingClientRect() ?? null
  const menu = document.querySelector<HTMLElement>(MENU_SELECTOR)?.getBoundingClientRect() ?? null
  const leading = document.querySelector<HTMLElement>('[data-conversation-header-leading]')?.getBoundingClientRect() ?? null
  return [
    header?.left ?? 0,
    menu?.right ?? 0,
    leading?.left ?? 0,
    leading?.width ?? 0,
  ].join('|')
}

/**
 * Read the title's flow inset and its uncapped width from the DOM.
 *
 * The title is fixed while the band is placed, so its capped box only exposes
 * the cap. Unmarking the title alone returns it to its host row for one read:
 * the header, the tab row and every other pen stay in place, so the host's fold
 * never sees a torn-down caption. The marker is restored before anything can
 * paint.
 */
function measureTitle(
  title: HTMLElement,
  headerBox: DOMRect,
  state: PlacementState,
): number {
  const marked = title.hasAttribute(TITLE_ATTR)
  if (marked) title.removeAttribute(TITLE_ATTR)
  const raw = title.getBoundingClientRect()
  if (marked) title.setAttribute(TITLE_ATTR, '')

  if (state.titleInset === null && Number.isFinite(raw.left)) {
    state.titleInset = raw.left - headerBox.left
  }
  return Number.isFinite(raw.width) && raw.width > 0 ? raw.width : 0
}

function placementFor(document: Document, state: PlacementState): Placement | null {
  const band = captionBand(document)
  const parts = headerParts(document)
  if (band === null || parts === null) return null
  const title = parts.title
  if (title === null) return null
  const headerBox = parts.header.getBoundingClientRect()
  if (headerBox.width <= 0) return null

  const headerStyle = document.defaultView?.getComputedStyle(parts.header)
  const titleBox = title.getBoundingClientRect()
  const measuredWidth = Number.isFinite(titleBox.width) && titleBox.width > 0 ? titleBox.width : 0
  const titleText = title.textContent ?? ''
  if (state.titleText !== titleText) {
    state.titleText = titleText
    state.titleNatural = null
  }
  // A marked title sitting at its cap is truncated: its box exposes the cap,
  // not the text. Unmark the title alone for one read, and only on that frame
  // (or when the leading geometry changed and the inset has to be recaptured).
  const capped = title.hasAttribute(TITLE_ATTR)
    && state.titleCap >= 0
    && measuredWidth >= state.titleCap - 0.5
  let titleNatural = measuredWidth
  if (state.titleInset === null || (capped && state.titleNatural === null)) {
    const natural = measureTitle(title, headerBox, state)
    if (natural > 0) state.titleNatural = natural
  }
  if (capped && state.titleNatural !== null) titleNatural = state.titleNatural
  if (titleNatural <= 0) return null

  const leading = state.titleInset ?? number(headerStyle?.paddingLeft || '')
  const menu = document.querySelector<HTMLElement>(MENU_SELECTOR)?.getBoundingClientRect() ?? null
  const furniture = menu === null ? 0 : Math.max(0, menu.right)
  const left = Math.max(headerBox.left + leading, furniture + GAP)

  const utilitiesWidth = widthOf(parts.utilities)
  const cornerWidth = widthOf(parts.corner)
  const rightWidth = utilitiesWidth + cornerWidth + (utilitiesWidth > 0 && cornerWidth > 0 ? GAP : 0)
  const rightStop = band.width - band.controls - GAP - (rightWidth > 0 ? rightWidth + GAP : 0)
  const corridor = rightStop - left
  const measuredCapsule = parts.tabs === null ? 0 : capsuleWidth(parts.tabs)
  const budget = parts.tabs === null
    ? corridorBudget(corridor, left)
    : tabsBudget({
        corridor,
        capsuleWidth: measuredCapsule,
        columnCenter: headerBox.left + headerBox.width / 2,
        left,
        rightStop,
        titleWidth: titleNatural,
      })
  if (budget === null) return null
  state.titleCap = Math.round(budget.titleMax)

  const cornerRight = band.controls + GAP
  const utilitiesRight = cornerWidth > 0
    ? cornerRight + cornerWidth + GAP
    : cornerRight

  // Edge-anchored integer geometry. The box and the capsule content both start
  // on whole pixels, so a drag cannot flip the capsule between two half-pixel
  // positions at fractional device ratios.
  let tabsBoxLeft: number | null = null
  let corridorWidth: number | null = null
  let paintedWidth: number | null = null
  let capsuleOffset: number | null = null
  if (parts.tabs !== null) {
    corridorWidth = Math.round(budget.boxWidth)
    const budgetWidth = Math.max(0, Math.ceil(budget.capsuleWidth ?? measuredCapsule))
    const offset = Math.max(0, Math.round((corridorWidth - budgetWidth) / 2))
    capsuleOffset = offset
    tabsBoxLeft = Math.round(budget.capsuleLeft ?? budget.center) - offset
    paintedWidth = Math.max(0, Math.ceil(measuredCapsule))
  }

  return {
    parts,
    top: Math.round(band.height / 2),
    titleLeft: Math.round(left),
    titleMax: Math.round(budget.titleMax),
    utilitiesRight: utilitiesWidth > 0 ? Math.round(utilitiesRight) : null,
    cornerRight: cornerWidth > 0 ? Math.round(cornerRight) : null,
    tabsBoxLeft,
    corridorWidth,
    capsuleWidth: paintedWidth,
    capsuleOffset,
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
      const on = pen.attributes.includes(attribute)
      if (pen.element.hasAttribute(attribute) === on) continue
      pen.element.toggleAttribute(attribute, on)
      changed = true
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
  const { parts: { header, title, utilities, corner, tabs }, top } = placement
  const pens: Pen[] = [{ element: header, attributes: [HEADER_ATTR], variables: {} }]
  if (title !== null) {
    pens.push({
      element: title,
      attributes: [TITLE_ATTR],
      variables: {
        [TOP_VAR]: `${top}px`,
        [LEFT_VAR]: `${placement.titleLeft}px`,
        [MAX_VAR]: `${placement.titleMax}px`,
      },
    })
  }
  if (utilities !== null && placement.utilitiesRight !== null) {
    pens.push({
      element: utilities,
      attributes: [UTILITIES_ATTR],
      variables: { [TOP_VAR]: `${top}px`, [RIGHT_VAR]: `${placement.utilitiesRight}px` },
    })
  }
  if (corner !== null && placement.cornerRight !== null) {
    pens.push({
      element: corner,
      attributes: [CORNER_ATTR],
      variables: { [TOP_VAR]: `${top}px`, [RIGHT_VAR]: `${placement.cornerRight}px` },
    })
  }
  if (
    tabs !== null
    && placement.tabsBoxLeft !== null
    && placement.corridorWidth !== null
    && placement.capsuleWidth !== null
    && placement.capsuleOffset !== null
  ) {
    pens.push({
      element: tabs,
      attributes: [TABS_ATTR],
      variables: {
        [TOP_VAR]: `${top}px`,
        [LEFT_VAR]: `${placement.tabsBoxLeft}px`,
        [CORRIDOR_VAR]: `${placement.corridorWidth}px`,
        [CAPSULE_WIDTH_VAR]: `${placement.capsuleWidth}px`,
        [CAPSULE_OFFSET_VAR]: `${placement.capsuleOffset}px`,
      },
    })
  }
  return pens
}

/**
 * Place the existing conversation header pieces in the Windows caption row.
 *
 * The host owns every node and handler. This adapter only stamps the nodes and
 * writes geometry variables; removing the markers and stylesheet restores the
 * stock header. A failed or too-narrow measurement writes nothing, leaving the
 * header in its own row.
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
  let watched: HTMLElement | null = null
  let settleState: CaptionSettleState = INITIAL_CAPTION_SETTLE_STATE
  let settleSignature = ''
  let lastHeader: HTMLElement | null = null
  let lastTitle: HTMLElement | null = null
  let lastLeading: HTMLElement | null = null
  let lastLeadingSignature = ''
  let stateHost: HTMLElement | null = null
  const state: PlacementState = { titleInset: null, titleCap: 0, titleText: null, titleNatural: null }
  const overlay = overlayOf(document)

  const publishState = (header: HTMLElement | null, band: CaptionBand | null) => {
    const next = band === null ? null : header
    if (stateHost !== null && stateHost !== next) stateHost.removeAttribute(STATE_ATTR)
    stateHost = next
    if (next !== null) next.setAttribute(STATE_ATTR, settleState.status)
  }

  const schedule: FrameScheduler = frameScheduler(() => {
    if (control.signal.aborted) return
    try {
      const band = captionBand(document)
      const parts = headerParts(document)
      const leading = document.querySelector<HTMLElement>('[data-conversation-header-leading]')
      const signature = inputSignature(document, band, parts)
      const partsChanged = parts?.header !== lastHeader
        || parts?.title !== lastTitle
        || leading !== lastLeading
      if (partsChanged) {
        // The host swapped a node: the old pens belong to detached elements and
        // the title inset has to be read again. This is the only path that
        // tears the caption down; a width change never does.
        if (pens.length > 0) settlePens(pens, [])
        pens = []
        state.titleInset = null
        state.titleCap = 0
        state.titleText = null
        state.titleNatural = null
        lastHeader = parts?.header ?? null
        lastTitle = parts?.title ?? null
        lastLeading = leading
        lastLeadingSignature = leadingSignature(document, parts)
        settleState = reduceCaptionSettleState(settleState, { type: 'inputsChanged', signature })
        settleSignature = signature
      } else {
        const currentLeading = leadingSignature(document, parts)
        if (currentLeading !== lastLeadingSignature) {
          // The sidebar or the native menu moved: recapture the inset once.
          state.titleInset = null
          lastLeadingSignature = currentLeading
        }
        if (signature !== settleSignature) {
          // A wider/narrower corridor restarts the placement accounting but
          // keeps every marker and variable on the host nodes.
          settleState = reduceCaptionSettleState(settleState, { type: 'inputsChanged', signature })
          settleSignature = signature
        }
      }
      const placement = placementFor(document, state)
      const changed = settlePens(pens, placement === null ? [] : pensFor(placement))
      pens = placement === null ? [] : pensFor(placement)
      const header = placement?.parts.header ?? parts?.header ?? null
      if (header !== watched) {
        resize?.disconnect()
        watched = header
        if (header !== null && typeof Resize === 'function') {
          resize = new Resize(() => { schedule.schedule() })
          resize.observe(header)
        }
      }
      settleState = placement === null
        ? reduceCaptionSettleState(settleState, { type: 'fallback', signature })
        : reduceCaptionSettleState(settleState, { type: 'placed', changed, signature })
      publishState(header, band)
      if (settleState.status === 'placing') schedule.schedule()
    } catch (error) {
      settlePens(pens, [])
      pens = []
      settleState = reduceCaptionSettleState(settleState, { type: 'fallback', signature: settleSignature })
      publishState(lastHeader, null)
      report(error)
    }
  }, document.defaultView)
  schedule.schedule()

  const observer = createSurfaceObserver(document, report)
  if (observer !== null) {
    lifecycle.add(() => observer.dispose())
    lifecycle.add(observer.subscribe(records => {
      const relevant = records.some(record => {
        if (record.type !== 'attributes') return true
        return record.target === document.documentElement
          && (record.attributeName === 'data-windows-titlebar' || record.attributeName === 'data-fullscreen')
      })
      if (relevant) schedule.schedule()
    }))
  }

  const view = document.defaultView
  const onResize = () => { schedule.schedule() }
  const onGeometry = () => { schedule.schedule() }
  view?.addEventListener('resize', onResize)
  overlay?.addEventListener?.('geometrychange', onGeometry)
  lifecycle.add(() => view?.removeEventListener('resize', onResize))
  lifecycle.add(() => overlay?.removeEventListener?.('geometrychange', onGeometry))

  return () => {
    if (control.signal.aborted) return
    control.abort()
    schedule.cancel()
    resize?.disconnect()
    settlePens(pens, [])
    pens = []
    if (stateHost !== null) stateHost.removeAttribute(STATE_ATTR)
    stateHost = null
    watched = null
    lastHeader = null
    lastTitle = null
    lastLeading = null
    lastLeadingSignature = ''
    settleSignature = ''
    settleState = INITIAL_CAPTION_SETTLE_STATE
    state.titleInset = null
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
