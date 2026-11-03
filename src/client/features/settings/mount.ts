import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import { ThemeSettings } from './ThemeSettings.tsx'

const SETTINGS_CSS = `
.dsc-settings {
  display: grid;
  gap: 12px;
  padding: 16px;
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
}

.dsc-settings-brand {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.dsc-settings-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: var(--dsc-row-padding) 0;
  border-bottom: 1px solid var(--dsc-border);
}

.dsc-settings-copy {
  display: grid;
  gap: 2px;
}

.dsc-settings-label {
  font-size: 13px;
  font-weight: 600;
}

.dsc-settings-input {
  width: 120px;
  accent-color: var(--dsc-accent);
  color: var(--dsc-text);
  font: inherit;
  font-size: 12px;
}

.dsc-settings-integrations {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 6px 0;
}

.dsc-settings-integration {
  border: 1px solid var(--dsc-border);
  border-radius: 999px;
  padding: 3px 8px;
  color: var(--dsc-muted);
  font-size: 11px;
}

.dsc-settings-integration[data-active="true"] {
  color: var(--dsc-text);
}

.dsc-settings-feature-title {
  padding-top: 8px;
  color: var(--dsc-muted);
  font-size: 11px;
  text-transform: uppercase;
}

.dsc-settings-description {
  font-size: 12px;
  color: var(--dsc-muted);
}

.dsc-settings-control {
  display: flex;
  align-items: center;
}

.dsc-switch {
  position: relative;
  width: 36px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--dsc-border);
  cursor: pointer;
}

.dsc-switch[aria-checked="true"] {
  background: var(--dsc-accent);
}

.dsc-switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 999px;
  background: var(--dsc-surface);
  transition: transform 120ms ease;
}

.dsc-switch[aria-checked="true"] .dsc-switch-thumb {
  transform: translateX(16px);
}

.dsc-segmented {
  display: inline-flex;
  padding: 2px;
  border-radius: calc(var(--dsc-radius) - 2px);
  background: var(--dsc-border);
}

.dsc-segmented button {
  border: 0;
  border-radius: calc(var(--dsc-radius) - 4px);
  padding: 4px 8px;
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.dsc-segmented button[aria-checked="true"] {
  background: var(--dsc-surface);
  color: var(--dsc-text);
}

.dsc-settings :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`

export const settingsFeature: ThemeFeature = {
  id: 'settings',
  install(env) {
    const settings = env.host.settings
    const section = env.host.settingsSection
    const surface = env.host.settingsSurface
    if (settings === undefined || (section === undefined && surface === undefined)) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-settings-style', 'true')
    style.textContent = SETTINGS_CSS
    env.document.head.append(style)

    if (section !== undefined) {
      const SettingsSection = () => createElement(ThemeSettings, {
        port: settings,
        document: env.document,
        host: env.host,
      })
      const unregister = section.register({
        id: 'dsh-deepclaude',
        order: 20,
        label: () => 'DeepClaude',
        locale: 'dsh-deepclaude',
        component: SettingsSection,
      })
      env.cleanup.add(() => {
        unregister()
        style.remove()
      })
      return
    }

    if (surface === undefined) {
      style.remove()
      return
    }

    const container = env.document.createElement('div')
    container.setAttribute('data-dsc-settings-host', 'true')

    let unmountSurface: (() => void) | null = null
    try {
      unmountSurface = surface.mount(container)
      const root = createRoot(container)
      root.render(createElement(ThemeSettings, { port: settings, document: env.document, host: env.host }))
      env.cleanup.add(() => {
        root.unmount()
        unmountSurface?.()
        style.remove()
      })
    } catch (error) {
      unmountSurface?.()
      style.remove()
      throw error
    }
  },
}
