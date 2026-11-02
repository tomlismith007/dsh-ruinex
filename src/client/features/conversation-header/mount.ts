import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import { HeaderUtility } from './HeaderUtility.tsx'

const STYLE = `
.dsc-header-utility {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.dsc-header-utility-button {
  border: 0;
  border-radius: calc(var(--dsc-radius) - 2px);
  padding: 4px 8px;
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.dsc-header-utility-button:hover,
.dsc-header-utility-button[aria-expanded="true"] {
  background: var(--dsc-border);
  color: var(--dsc-text);
}

.dsc-header-popover {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 2147483647;
  display: grid;
  gap: 6px;
  min-width: 180px;
  padding: 10px 12px;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-radius);
  background: var(--dsc-surface);
  color: var(--dsc-text);
  box-shadow: 0 12px 32px color-mix(in srgb, var(--dsc-text) 18%, transparent);
  font-family: var(--dsc-font-ui);
  font-size: 12px;
}

.dsc-header-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.dsc-header-row > :last-child {
  color: var(--dsc-muted);
}

.dsc-header-utility :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`

export const conversationHeaderFeature: ThemeFeature = {
  id: 'conversation-header',
  install(env) {
    const port = env.host.conversationHeader
    const surface = env.host.conversationHeaderSurface
    if (port === undefined || surface === undefined) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-header-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    const container = env.document.createElement('span')
    container.setAttribute('data-dsc-header-host', 'true')
    const root = createRoot(container)
    root.render(createElement(HeaderUtility, { port }))

    let unmount: (() => void) | null = null
    try {
      unmount = surface.mount(container)
    } catch (error) {
      root.unmount()
      style.remove()
      throw error
    }

    env.cleanup.add(() => {
      unmount?.()
      root.unmount()
      style.remove()
    })
  },
}
