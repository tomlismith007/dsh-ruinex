import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import { SearchSurface } from './SearchSurface.tsx'

const SEARCH_CSS = `
.dsc-sidebar-search-row {
  grid-area: 1 / 1;
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  height: 28px;
  margin: 0;
  padding: 0 9px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  font-size: 13px;
  text-align: start;
  cursor: pointer;
  -webkit-app-region: no-drag;
  opacity: 0;
  pointer-events: none;
  transition: opacity 150ms ease, background-color 150ms ease, border-color 150ms ease;
}

.dsc-sidebar-search-row:is(:hover, :focus-visible),
body[data-dsh-deepclaude] [data-slot="sidebar"]:hover .dsc-sidebar-search-row {
  opacity: 1;
  pointer-events: auto;
  background: var(--dsc-surface);
  border-color: var(--dsc-border);
  color: var(--dsc-text);
}

.dsc-sidebar-search-row:focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 1px;
}

.dsc-sidebar-search-glyph {
  display: inline-flex;
  flex: none;
  align-items: center;
}

.dsc-sidebar-search-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.dsc-sidebar-search-keys {
  flex: none;
  color: var(--dsc-muted);
  font-size: 11px;
  letter-spacing: 0.02em;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_logoRow"]:has(.dsc-sidebar-search-row:focus-visible) > :is(button, span):has([data-slot="sidebar.brand.mark"]),
body[data-dsh-deepclaude] [data-slot="sidebar"]:hover [class*="_logoRow"] > :is(button, span):has([data-slot="sidebar.brand.mark"]) {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] > .dsc-sidebar-search-row {
  display: flex;
  width: 36px;
  height: 36px;
  margin: 0 0 12px;
  padding: 0;
  border: 0;
  background: transparent;
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  justify-content: center;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] > .dsc-sidebar-search-row > :is(.dsc-sidebar-search-label, .dsc-sidebar-search-keys) {
  display: none;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] > .dsc-sidebar-search-row .dsc-sidebar-search-glyph svg {
  width: 18px;
  height: 18px;
}

@media (prefers-reduced-motion: reduce) {
  .dsc-sidebar-search-row {
    transition: none;
  }
}

.dsc-search-overlay {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 17vh;
  background: color-mix(in srgb, var(--dsc-text) 24%, transparent);
}

.dsc-search-dialog {
  width: min(540px, calc(100vw - 32px));
  max-height: min(468px, calc(100vh - 96px));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--dsc-border);
  border-radius: calc(var(--dsc-radius) + 4px);
  background: var(--dsc-surface);
  color: var(--dsc-text);
  box-shadow: 0 18px 48px color-mix(in srgb, var(--dsc-text) 18%, transparent);
  font-family: var(--dsc-font-ui);
}

.dsc-search-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border-bottom: 1px solid var(--dsc-border);
}

.dsc-search-field {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 14px;
  outline: none;
}

.dsc-search-close {
  border: 0;
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.dsc-search-tabs {
  display: flex;
  gap: 4px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--dsc-border);
}

.dsc-search-tab {
  border: 0;
  border-radius: calc(var(--dsc-radius) - 4px);
  padding: 4px 8px;
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.dsc-search-tab[aria-selected="true"] {
  background: var(--dsc-border);
  color: var(--dsc-text);
}

.dsc-search-list {
  overflow: auto;
  padding: 8px;
}

.dsc-search-section {
  display: grid;
  gap: 2px;
  padding: 4px 0;
}

.dsc-search-section-title {
  padding: 4px 10px;
  color: var(--dsc-muted);
  font-size: 11px;
  text-transform: uppercase;
}

.dsc-search-item {
  display: grid;
  gap: 2px;
  width: 100%;
  border: 0;
  border-radius: calc(var(--dsc-radius) - 2px);
  padding: 8px 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.dsc-search-item:hover,
.dsc-search-item[aria-selected="true"] {
  background: var(--dsc-border);
}

.dsc-search-title {
  font-size: 13px;
}

.dsc-search-subtitle {
  font-size: 11px;
  color: var(--dsc-muted);
}

.dsc-search-empty {
  padding: 18px 10px;
  color: var(--dsc-muted);
  font-size: 12px;
}

.dsc-search-dialog :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`

export const searchFeature: ThemeFeature = {
  id: 'sidebar-search',
  install(env) {
    const port = env.host.search
    const surface = env.host.searchSurface
    if (port === undefined || surface === undefined) return

    const { document } = env
    let open = false
    let previousFocus: HTMLElement | null = null
    const listeners = new Set<() => void>()
    const notify = () => {
      for (const listener of listeners) listener()
    }
    const state = {
      isOpen: () => open,
      subscribe(listener: () => void) {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
    }
    const openSurface = () => {
      if (open) return
      const active = document.activeElement
      previousFocus = active !== null && typeof (active as HTMLElement).focus === 'function'
        ? active as HTMLElement
        : null
      open = true
      notify()
    }
    const closeSurface = () => {
      if (!open) return
      open = false
      notify()
      const target = previousFocus
      previousFocus = null
      target?.focus()
    }

    const style = document.createElement('style')
    style.setAttribute('data-dsc-search-style', 'true')
    style.textContent = SEARCH_CSS
    document.head.append(style)

    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    root.render(createElement(SearchSurface, { state, port, onClose: closeSurface }))

    let unmountEntry: (() => void) | null = null
    try {
      unmountEntry = surface.mountEntry(openSurface)
    } catch (error) {
      root.unmount()
      container.remove()
      style.remove()
      throw error
    }

    const onShortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      openSurface()
    }
    document.addEventListener('keydown', onShortcut, true)

    env.cleanup.add(() => {
      try {
        document.removeEventListener('keydown', onShortcut, true)
        unmountEntry?.()
      } finally {
        for (const entry of document.querySelectorAll<HTMLElement>('[data-dsc-search-entry]')) entry.remove()
        root.unmount()
        container.remove()
        style.remove()
        listeners.clear()
      }
    })
  },
}
