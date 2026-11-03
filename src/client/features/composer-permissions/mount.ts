import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import type {
  ComposerPermissionPort, ComposerPermissionSurfacePort,
} from '../../contracts/composer-permissions.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { PermissionCard } from './PermissionCard.tsx'

const STYLE = `
.dsc-permission {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-width: 0;
}

.dsc-permission-trigger {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  height: var(--dsc-chip-height);
  max-width: 240px;
  border: 0;
  border-radius: var(--dsc-chip-radius);
  padding: 0 var(--dsc-chip-padding-inline);
  background: transparent;
  color: var(--dsc-text-secondary);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.dsc-permission-trigger-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsc-permission-trigger:hover,
.dsc-permission-trigger[aria-expanded="true"] {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

.dsc-permission-popover {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 0;
  z-index: 2147483647;
  display: grid;
  gap: 1px;
  width: min(288px, calc(100vw - 24px));
  padding: 6px;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-popover-radius);
  background: var(--dsc-surface);
  color: var(--dsc-text);
  box-shadow: var(--dsc-shadow-popover);
  font-family: var(--dsc-font-ui);
  animation: dsc-popover-in 120ms cubic-bezier(0.2, 0, 0, 1);
}

.dsc-permission-row {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 14px;
  gap: 1px 8px;
  border: 0;
  border-radius: var(--dsc-chip-radius);
  padding: 2px 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  text-align: start;
  cursor: pointer;
}

.dsc-permission-row:hover {
  background: var(--dsc-hover);
}

.dsc-permission-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsc-permission-row[aria-pressed="true"] .dsc-permission-label {
  color: var(--dsc-text);
  font-weight: 500;
}

.dsc-permission-risk {
  align-self: center;
  color: var(--dsc-text-placeholder);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: 16px;
  text-transform: uppercase;
}

.dsc-permission-row[data-risk="high"] .dsc-permission-risk {
  color: var(--dsc-danger);
}

.dsc-permission-check {
  width: 14px;
  height: 14px;
  align-self: center;
}

.dsc-permission-row[aria-pressed="true"] .dsc-permission-check {
  background: var(--dsc-accent);
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m3.25 8.25 3 3 6.5-6.5'/%3E%3C/svg%3E") center / 14px 14px no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m3.25 8.25 3 3 6.5-6.5'/%3E%3C/svg%3E") center / 14px 14px no-repeat;
}

.dsc-permission-description {
  grid-column: 1 / 3;
  color: var(--dsc-text-secondary);
  font-size: 12px;
  line-height: 16px;
}

.dsc-permission :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .dsc-permission-trigger {
    transition: none;
  }

  .dsc-permission-popover {
    animation: none;
  }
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
    root.render(createElement(PermissionCard, { port, language: themeLanguageOf(env.document) }))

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
