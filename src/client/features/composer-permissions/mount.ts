import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import type {
  ComposerPermissionPort, ComposerPermissionSurfacePort,
} from '../../contracts/composer-permissions.ts'
import { PermissionCard } from './PermissionCard.tsx'

const STYLE = `
.dsc-permission {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.dsc-permission-trigger {
  border: 0;
  border-radius: calc(var(--dsc-radius) - 2px);
  padding: 4px 8px;
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.dsc-permission-trigger:hover,
.dsc-permission-trigger[aria-expanded="true"] {
  background: var(--dsc-border);
  color: var(--dsc-text);
}

.dsc-permission-popover {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  z-index: 2147483647;
  display: grid;
  gap: 2px;
  min-width: 260px;
  padding: 8px;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-radius);
  background: var(--dsc-surface);
  color: var(--dsc-text);
  box-shadow: 0 12px 32px color-mix(in srgb, var(--dsc-text) 18%, transparent);
  font-family: var(--dsc-font-ui);
}

.dsc-permission-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 2px 8px;
  border: 0;
  border-radius: calc(var(--dsc-radius) - 4px);
  padding: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  text-align: start;
  cursor: pointer;
}

.dsc-permission-row:hover,
.dsc-permission-row[aria-pressed="true"] {
  background: var(--dsc-border);
}

.dsc-permission-label {
  font-weight: 600;
}

.dsc-permission-risk {
  color: var(--dsc-muted);
  font-size: 10px;
  text-transform: uppercase;
}

.dsc-permission-row[data-risk="high"] .dsc-permission-risk {
  color: var(--dsc-focus);
}

.dsc-permission-description {
  grid-column: 1 / -1;
  color: var(--dsc-muted);
  font-size: 11px;
}

.dsc-permission :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`

export const composerPermissionFeature: ThemeFeature = {
  id: 'composer-permission',
  install(env) {
    const port: ComposerPermissionPort | undefined = env.host.composerPermission
    const surface: ComposerPermissionSurfacePort | undefined = env.host.composerPermissionSurface
    if (port === undefined || surface === undefined) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-permission-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    const container = env.document.createElement('span')
    container.setAttribute('data-dsc-permission-host', 'true')
    const root = createRoot(container)
    root.render(createElement(PermissionCard, { port }))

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
