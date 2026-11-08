import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import type { SidebarPanelsPort, SidebarPanelsSurfacePort } from '../../contracts/sidebar-panels.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { SidebarEditor } from './SidebarEditor.tsx'

const STYLE = `
.dsc-editor-overlay {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 17vh;
  background: color-mix(in srgb, var(--dsc-text) 24%, transparent);
}

.dsc-editor-dialog {
  width: min(420px, calc(100vw - 32px));
  max-height: min(520px, calc(100vh - 96px));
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

.dsc-editor-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px;
  border-bottom: 1px solid var(--dsc-border);
  font-size: 13px;
  font-weight: 600;
}

.dsc-editor-done {
  border: 0;
  background: transparent;
  color: var(--dsc-accent);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.dsc-editor-list {
  margin: 0;
  padding: 8px;
  overflow: auto;
  list-style: none;
}

.dsc-editor-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: calc(var(--dsc-radius) - 2px);
  font-size: 13px;
  cursor: pointer;
}

.dsc-editor-row:hover {
  background: var(--dsc-border);
}

.dsc-editor-glyph {
  display: inline-flex;
  width: 16px;
  height: 16px;
  color: var(--dsc-muted);
}

.dsc-sidebar-action-row {
  display: flex;
  align-items: center;
  width: 100%;
  border: 0;
  border-radius: 5px;
  padding: 8px 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  text-align: start;
  cursor: pointer;
}

.dsc-sidebar-action-row:hover {
  background: var(--dsc-hover);
}

.dsc-editor-dialog :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`

interface EditorOpenState {
  isOpen(): boolean
  subscribe(listener: () => void): () => void
  open(): void
  close(): void
}

function createState(): EditorOpenState {
  let open = false
  const listeners = new Set<() => void>()
  const set = (next: boolean) => {
    if (open === next) return
    open = next
    for (const listener of listeners) listener()
  }
  return {
    isOpen: () => open,
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    open: () => set(true),
    close: () => set(false),
  }
}

export const sidebarEditorFeature: ThemeFeature = {
  id: 'sidebar-editor',
  install(env) {
    const port: SidebarPanelsPort | undefined = env.host.sidebarPanels
    const surface: SidebarPanelsSurfacePort | undefined = env.host.sidebarPanelsSurface
    if (port === undefined || surface === undefined) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-sidebar-editor-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    const state = createState()
    let previousFocus: HTMLElement | null = null
    const open = () => {
      const active = env.document.activeElement
      previousFocus = active !== null && typeof (active as HTMLElement).focus === 'function'
        ? active as HTMLElement
        : null
      state.open()
    }
    const close = () => {
      state.close()
      const target = previousFocus
      previousFocus = null
      target?.focus()
    }

    const container = env.document.createElement('div')
    env.document.body.append(container)
    const root = createRoot(container)
    root.render(createElement(SidebarEditor, {
      state,
      port,
      glyph: panel => surface.glyph(panel),
      language: themeLanguageOf(env.document),
      onClose: close,
    }))

    const syncHidden = () => {
      const snapshot = port.getSnapshot()
      surface.applyHidden(snapshot.hidden, snapshot.panels)
    }
    const offPort = port.subscribe(syncHidden)
    syncHidden()

    const actions = env.host.sidebarActions
    let unregisterAction: (() => void) | null = null
    let unmountEntry: (() => void) | null = null
    if (actions !== undefined) {
      const zh = themeLanguageOf(env.document) === 'zh'
      unregisterAction = actions.register({
        id: 'dsh-deepclaude-edit-sidebar',
        order: 10,
        component: ({ onDismiss }) => createElement('button', {
          type: 'button',
          role: 'menuitem',
          className: 'dsc-sidebar-action-row',
          onClick: () => {
            onDismiss?.()
            open()
          },
        }, zh ? '编辑侧栏' : 'Edit sidebar'),
      })
    } else {
      try {
        unmountEntry = surface.mountEntry(open)
      } catch (error) {
        offPort()
        root.unmount()
        container.remove()
        style.remove()
        throw error
      }
    }

    env.cleanup.add(() => {
      try {
        offPort()
        unregisterAction?.()
        unmountEntry?.()
        const snapshot = port.getSnapshot()
        surface.applyHidden(new Set(), snapshot.panels)
      } finally {
        for (const row of env.document.querySelectorAll<HTMLElement>('[data-dsc-panel-hidden]')) {
          row.removeAttribute('data-dsc-panel-hidden')
        }
        for (const row of env.document.querySelectorAll<HTMLElement>('.dsc-sidebar-action-row, [data-dsc-edit-sidebar]')) row.remove()
        root.unmount()
        container.remove()
        style.remove()
      }
    })
  },
}
