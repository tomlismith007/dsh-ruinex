import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { mountStyle } from '../../core/cleanup.ts'
import type { ThemeFeature } from '../../activation.ts'
import { createSurfaceObserver } from '../../compat/surface-observer.ts'
import { acquireUsageSource } from '../../shared/usage-source.ts'
import narrowCardCss from '../../ui/usage/narrow-card.css'
import { HeaderUtility } from './HeaderUtility.tsx'

const CONV_CONTAINER_ATTR = 'data-dsc-conv-container'
const CONV_LEADING_ATTR = 'data-dsc-conv-leading'
const CONV_TITLE_ROW_ATTR = 'data-dsc-conv-title-row'
const CONV_TITLE_ATTR = 'data-dsc-conv-title'
const CONV_UTILITIES_ATTR = 'data-dsc-conv-utilities'
const CONV_CORNER_ATTR = 'data-dsc-conv-corner'
const CONV_TABS_ATTR = 'data-dsc-conv-tabs'

const ANCHOR_ATTRIBUTES = [
  CONV_CONTAINER_ATTR,
  CONV_LEADING_ATTR,
  CONV_TITLE_ROW_ATTR,
  CONV_TITLE_ATTR,
  CONV_UTILITIES_ATTR,
  CONV_CORNER_ATTR,
  CONV_TABS_ATTR,
] as const

const LAYOUT_STYLE = `
/* rc.5 lays the session header out as two rows: title and utilities, then the
   view tabs. The reference uses one row, so the title wrappers dissolve and the
   native controls become siblings without moving any host node.
   Host anchors stamped onto data-slot="conversation.session.header" (including
   data-slot="conversation.session.header.utilities" and corner) keep every rule
   in Blink's O(1) attribute hash bucket instead of universal :has() selectors. */
body[data-dsh-ruinex] [data-slot="conversation.header"] > header {
  display: flex;
  width: 100%;
  box-sizing: border-box;
  min-height: 48px;
  align-items: center;
  gap: 12px;
  padding: 0 20px;
  border-bottom: 1px solid var(--dsc-border);
}

body[data-dsh-ruinex] [data-dsc-conv-container] {
  container: dsc-conversation / inline-size;
}

body[data-dsh-ruinex] [data-dsc-conv-leading] {
  display: contents;
}

body[data-dsh-ruinex] [data-dsc-conv-title-row] {
  display: contents;
}

body[data-dsh-ruinex] [data-dsc-conv-title] {
  flex: 0 1 auto;
  min-width: 0;
}

body[data-dsh-ruinex] [data-dsc-conv-utilities] {
  order: 3;
  margin-left: auto;
}

body[data-dsh-ruinex] [data-dsc-conv-corner] {
  order: 4;
  margin-left: 0;
  margin-right: 0;
}

/* The host hides the utilities and the tabs on a blank session, so the corner
   is the only cell in the title row. Restore the trailing pin while nothing
   precedes the corner. */
body[data-dsh-ruinex] [data-dsc-conv-corner="solo"] {
  margin-left: auto;
}

body[data-dsh-ruinex] [data-dsc-conv-tabs] {
  display: flex;
  order: 2;
  flex: 0 0 auto;
  width: max-content;
  max-width: 100%;
  min-width: 0;
  margin: 0 0 0 auto;
  padding: 0;
  gap: 12px;
  overflow-x: auto;
  scrollbar-width: none;
}

body[data-dsh-ruinex] [data-dsc-conv-tabs] > [role="tablist"] {
  gap: 16px;
}

body[data-dsh-ruinex] [data-dsc-conv-tabs]::-webkit-scrollbar {
  display: none;
}

/* The host renders only the core views that fit its measured tabs box and
   moves plugin views into the More menu. Reserve enough room for the core
   Conversation / Trajectory pair; below this width the host collapses to one
   tab rather than overflowing the header. */
@container dsc-conversation (min-width: 900px) {
  body[data-dsh-ruinex] [data-dsc-conv-tabs] {
    width: 320px;
    flex-basis: 320px;
  }
}
`

const UTILITY_STYLE = `
/* The host re-renders its own panel toggle inside the corner anchor, and the
   anchor is display: contents, so its children are the corner's flex items.
   Pin the visual order instead of the append order: the host control keeps the
   trailing edge in both states. */
body[data-dsh-ruinex] [data-slot="conversation.session.header.corner"] > [data-dsc-header-host] {
  order: -2;
}

.dsc-header-utility {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.dsc-header-utility-button {
  position: relative;
  display: inline-flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  border: 0;
  border-radius: 7px;
  padding: 0;
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

/* Official DeepSeek whale emblem: DeepSeek blue when enabled, muted when paused. */
.dsc-header-utility-button[data-active="true"] {
  color: var(--dsc-deepseek-blue, var(--dsc-accent));
}

.dsc-header-utility-button > svg {
  display: block;
  width: 19px;
  height: 15px;
  fill: currentColor;
}

.dsc-header-utility-button:hover,
.dsc-header-utility-button[aria-expanded="true"] {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

.dsc-header-utility-button[data-active="true"]:hover {
  background: var(--dsc-hover);
  color: var(--dsc-deepseek-blue, var(--dsc-accent));
}

.dsc-header-utility-button[data-active="true"][aria-expanded="true"] {
  background: var(--dsc-selected);
  color: var(--dsc-deepseek-blue, var(--dsc-accent));
}

@keyframes dsc-header-popover-in {
  from {
    opacity: 0;
    transform: translateY(-4px) scale(0.985);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.dsc-header-popover {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 2147483647;
  display: flex;
  flex-direction: column;
  gap: 0;
  min-width: 204px;
  max-width: calc(100vw - 24px);
  padding: 0;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-popover-radius, 12px);
  background: var(--dsc-surface);
  color: var(--dsc-text);
  box-shadow: var(--dsc-shadow-popover);
  font-family: var(--dsc-font-ui);
  font-size: 13px;
  overflow: hidden;
  transform-origin: top right;
}

.dsc-header-popover[data-has-usage="true"] {
  width: 256px;
}

.dsc-header-popover-section + .dsc-header-popover-section {
  border-top: 1px solid var(--dsc-hairline);
}

.dsc-header-popover-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 14px;
}

.dsc-header-popover-controls {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 14px 12px;
}

/* Embedded compact 2-band UsageNarrowCard inside the 256px whale popover. */
.dsc-header-popover .dsc-usage-narrow {
  display: flex;
}

.dsc-header-popover .dsc-usage-narrow-band {
  padding: 11px 14px;
}

.dsc-header-popover .dsc-usage-narrow-title {
  font-size: 13px;
  line-height: 18px;
}

.dsc-header-popover .dsc-usage-narrow-total {
  font-size: 18px;
  line-height: 21px;
}

.dsc-header-popover .dsc-usage-narrow-sub,
.dsc-header-popover .dsc-usage-pulse-foot {
  font-size: 11.5px;
  line-height: 15px;
}

.dsc-header-popover-brand {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--dsc-muted);
}

.dsc-header-popover-brand[data-active="true"] {
  color: var(--dsc-deepseek-blue, var(--dsc-accent));
}

.dsc-header-popover-brand > svg {
  display: block;
  width: 17px;
  height: 13px;
  flex: none;
  fill: currentColor;
}

.dsc-header-popover-title {
  color: var(--dsc-text);
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
}

.dsc-header-popover-badge {
  flex: none;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--dsc-control);
  color: var(--dsc-muted);
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
}

.dsc-header-popover-badge[data-active="true"] {
  background: var(--dsc-accent-soft);
  color: var(--dsc-accent-ink);
}

.dsc-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 30px;
  padding: 2px 6px;
  margin: 0 -6px;
  border-radius: 7px;
  font-size: 13px;
}

.dsc-header-row-action {
  cursor: pointer;
  transition: background-color 120ms ease;
}

.dsc-header-row-action:hover {
  background: var(--dsc-hover);
}

.dsc-header-toggle {
  position: relative;
  width: 34px;
  height: 18px;
  flex: none;
  padding: 0;
  border: 1px solid var(--dsc-text-placeholder);
  border-radius: 999px;
  background: var(--dsc-surface);
  cursor: pointer;
  transition: border-color 160ms ease, background-color 160ms ease;
}

.dsc-header-toggle-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--dsc-text-secondary);
  transition: transform 160ms ease, background-color 160ms ease;
}

.dsc-header-toggle[aria-checked="true"] {
  border-color: var(--dsc-deepseek-blue, var(--dsc-accent));
  background: var(--dsc-deepseek-blue, var(--dsc-accent));
}

.dsc-header-toggle[aria-checked="true"] .dsc-header-toggle-knob {
  transform: translateX(16px);
  background: var(--dsc-surface);
}

.dsc-header-toggle:disabled {
  cursor: default;
  opacity: 0.55;
}

.dsc-header-popover-link {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 28px;
  padding: 0 8px;
  border: 1px solid var(--dsc-border);
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-text-secondary);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}

.dsc-header-popover-link:hover {
  border-color: var(--dsc-border-strong);
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

.dsc-header-utility :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: no-preference) {
  .dsc-header-popover {
    animation: dsc-header-popover-in 150ms cubic-bezier(0.2, 0, 0, 1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .dsc-header-utility-button,
  .dsc-header-row-action,
  .dsc-header-toggle,
  .dsc-header-toggle-knob,
  .dsc-header-popover-link {
    transition: none;
  }
}
`

function directChildOf(element: Element, parent: Element): Element | null {
  let current: Element | null = element
  while (current !== null && current.parentElement !== parent) current = current.parentElement
  return current
}

function directChildSlot(parent: Element, slot: string): Element | null {
  const anchor = parent.querySelector(`[data-slot="${slot}"]`)
  return anchor === null ? null : directChildOf(anchor, parent)
}

function mountHeaderAnchors(document: Document, report: (error: unknown) => void): () => void {
  let stamped = new Map<Element, Readonly<Record<string, string>>>()

  const collect = (): Map<Element, Record<string, string>> => {
    const next = new Map<Element, Record<string, string>>()
    const mark = (element: Element | null, attr: string, value = '') => {
      if (element === null) return
      const entry = next.get(element) ?? {}
      entry[attr] = value
      next.set(element, entry)
    }

    for (const headerSlot of document.querySelectorAll('[data-slot="conversation.header"]')) {
      const parent = headerSlot.parentElement
      if (parent !== null && parent.tagName === 'DIV') {
        mark(parent, CONV_CONTAINER_ATTR)
      }
      const header = headerSlot.querySelector(':scope > header')
      if (header === null) continue
      mark(directChildSlot(header, 'conversation.header.leading'), CONV_LEADING_ATTR)

      const sessionHeader = header.querySelector('[data-slot="conversation.session.header"]')
      if (sessionHeader === null) continue

      const titleRow = sessionHeader.firstElementChild
      if (titleRow !== null && titleRow.tagName === 'DIV') {
        mark(titleRow, CONV_TITLE_ROW_ATTR)
        const utilities = directChildSlot(titleRow, 'conversation.session.header.utilities')
        const corner = directChildSlot(titleRow, 'conversation.session.header.corner')
        const first = titleRow.firstElementChild
        if (first !== null) mark(first, CONV_TITLE_ATTR)
        mark(utilities, CONV_UTILITIES_ATTR)
        if (corner !== null) {
          mark(corner, CONV_CORNER_ATTR, corner === first ? 'solo' : '')
        }
      }

      for (const child of sessionHeader.children) {
        if (child.tagName !== 'DIV') continue
        for (const grandchild of child.children) {
          if (grandchild.matches('[role="tablist"]')) {
            mark(child, CONV_TABS_ATTR)
            break
          }
        }
      }
    }
    return next
  }

  const sync = () => {
    const next = collect()
    for (const [element, prevAttrs] of stamped) {
      const nextAttrs = next.get(element)
      for (const attr of Object.keys(prevAttrs)) {
        if (nextAttrs === undefined || !(attr in nextAttrs)) {
          element.removeAttribute(attr)
        }
      }
    }
    for (const [element, attrs] of next) {
      for (const [attr, value] of Object.entries(attrs)) {
        if (element.getAttribute(attr) !== value) {
          element.setAttribute(attr, value)
        }
      }
    }
    stamped = next
  }

  const clear = () => {
    for (const element of stamped.keys()) {
      for (const attr of ANCHOR_ATTRIBUTES) {
        if (element.hasAttribute(attr)) element.removeAttribute(attr)
      }
    }
    stamped = new Map()
  }

  sync()

  const observer = createSurfaceObserver(document, report)
  let unsubscribe: (() => void) | null = null
  if (observer !== null) {
    unsubscribe = observer.subscribe(records => {
      const touchesHeader = records.some(record => {
        if (record.type !== 'childList') return false
        const target = record.target instanceof Element ? record.target : record.target.parentElement
        if (target !== null && target.closest('[data-slot="conversation.header"]') !== null) return true
        for (const node of [...record.addedNodes, ...record.removedNodes]) {
          if (!(node instanceof Element)) continue
          if (
            node.matches('[data-slot="conversation.header"], [data-slot="conversation.session.header"], [role="tablist"]')
            || node.querySelector('[data-slot="conversation.header"], [data-slot="conversation.session.header"], [role="tablist"]') !== null
          ) {
            return true
          }
        }
        return false
      })
      if (touchesHeader) sync()
    })
  }

  return () => {
    unsubscribe?.()
    observer?.dispose()
    clear()
  }
}

export const conversationHeaderFeature: ThemeFeature = {
  id: 'conversation-header',
  install(env) {
    const settings = env.host.settings
    let removeLayoutStyle: (() => void) | null = null
    let stopAnchors: (() => void) | null = null
    const syncLayoutStyle = () => {
      const enabled = settings?.getSnapshot().enabled ?? true
      if (enabled && removeLayoutStyle === null) {
        removeLayoutStyle = mountStyle(env.document, 'data-dsc-header-layout-style', LAYOUT_STYLE)
        stopAnchors = mountHeaderAnchors(
          env.document,
          error => env.logger.error('conversation-header: anchor sync failed', error),
        )
      } else if (!enabled && removeLayoutStyle !== null) {
        stopAnchors?.()
        stopAnchors = null
        removeLayoutStyle()
        removeLayoutStyle = null
      }
    }

    syncLayoutStyle()
    const offSettings = settings?.subscribe(syncLayoutStyle)
    const removeUtilityStyle = mountStyle(env.document, 'data-dsc-header-style', `${narrowCardCss}\n${UTILITY_STYLE}`)

    env.cleanup.add(() => {
      offSettings?.()
      stopAnchors?.()
      stopAnchors = null
      removeLayoutStyle?.()
      removeLayoutStyle = null
      removeUtilityStyle()
    })

    const surface = env.host.conversationHeaderSurface
    if (surface === undefined) return

    const usageSource = acquireUsageSource(
      env.document,
      (message, error) => env.logger.error(`conversation-header: ${message}`, error),
    )

    const container = env.document.createElement('span')
    container.setAttribute('data-dsc-header-host', 'true')
    const root = createRoot(container)
    root.render(createElement(HeaderUtility, {
      document: env.document,
      ...(settings === undefined ? {} : { settings }),
      ...(env.host.settingsLauncher === undefined ? {} : { settingsLauncher: env.host.settingsLauncher }),
      usageSource,
    }))

    let unmount: (() => void) | null = null
    try {
      unmount = surface.mount(container)
    } catch (error) {
      root.unmount()
      usageSource.dispose()
      throw error
    }

    env.cleanup.add(() => {
      unmount?.()
      root.unmount()
      usageSource.dispose()
    })
  },
}
