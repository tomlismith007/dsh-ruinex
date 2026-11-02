import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import { SearchSurface } from './SearchSurface.tsx'

const SEARCH_CSS = `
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

.dsc-search-list {
  overflow: auto;
  padding: 8px;
}

.dsc-search-item {
  display: grid;
  gap: 2px;
  padding: 8px 10px;
  border-radius: calc(var(--dsc-radius) - 2px);
}

.dsc-search-item:hover {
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
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      openSurface()
    }
    document.addEventListener('keydown', onShortcut, true)

    env.cleanup.add(() => {
      document.removeEventListener('keydown', onShortcut, true)
      unmountEntry?.()
      root.unmount()
      container.remove()
      style.remove()
      listeners.clear()
    })
  },
}
