import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import { ThemeSettings } from './ThemeSettings.tsx'

const SETTINGS_CSS = `
.dsc-settings {
  display: grid;
  gap: 18px;
  padding: 20px;
  background: var(--dsc-hover);
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
}

body[data-ds-dark-theme] .dsc-settings {
  background: var(--dsc-canvas);
}

.dsc-settings-header {
  display: grid;
  gap: 14px;
  padding: 18px;
  border: 1px solid var(--dsc-border);
  border-radius: 16px;
  background: var(--dsc-surface);
}

.dsc-settings-brand {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.dsc-settings-hero {
  display: grid;
  gap: 10px;
  padding: 14px;
  border: 1px solid var(--dsc-border);
  border-radius: 12px;
  background: var(--dsc-hover);
  transition: background-color 160ms ease, border-color 160ms ease;
}

.dsc-settings-hero[data-on="true"] {
  border-color: color-mix(in srgb, var(--dsc-accent) 18%, var(--dsc-border));
  background: color-mix(in srgb, var(--dsc-accent) 8%, var(--dsc-surface));
}

.dsc-settings-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.dsc-settings-hero-title {
  font-size: 15px;
  font-weight: 600;
}

.dsc-settings-hero-description {
  margin-top: 2px;
  color: var(--dsc-muted);
  font-size: 12px;
}

.dsc-settings-integrations {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
}

.dsc-settings-integration {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--dsc-muted);
  font-size: 11px;
  line-height: 1.4;
}

.dsc-settings-integration::before {
  content: '';
  width: 6px;
  height: 6px;
  flex: none;
  border-radius: 50%;
  background: var(--dsc-effort-tier-orange);
}

.dsc-settings-integration[data-active="true"] {
  color: var(--dsc-text-secondary);
}

.dsc-settings-integration[data-active="true"]::before {
  background: var(--dsc-context-low);
}

.dsc-settings-body {
  display: grid;
  gap: 18px;
}

.dsc-settings-group {
  display: grid;
  gap: 8px;
}

.dsc-settings-group-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 0 4px;
}

.dsc-settings-group-title {
  color: var(--dsc-muted);
  font-size: 12px;
  font-weight: 600;
}

.dsc-settings-group-count {
  color: var(--dsc-text-placeholder);
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.dsc-settings-error {
  margin: 0 0 12px;
  padding: 8px 10px;
  border: 1px solid var(--dsc-danger);
  border-radius: 10px;
  color: var(--dsc-danger);
  font-size: 12px;
  line-height: 1.5;
}

.dsc-settings-card {
  padding: 0 4px;
  border: 1px solid var(--dsc-border);
  border-radius: 14px;
  background: var(--dsc-surface);
  overflow: hidden;
}

.dsc-settings-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: calc(36px + var(--dsc-row-padding) * 2);
  padding: 0 12px;
  border-bottom: 1px solid var(--dsc-border);
}

.dsc-settings-card > .dsc-settings-row:last-child {
  border-bottom: 0;
}

.dsc-settings-copy {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.dsc-settings-label {
  font-size: 14px;
  font-weight: 500;
}

.dsc-settings-description {
  color: var(--dsc-muted);
  font-size: 11px;
}

.dsc-settings-control {
  display: flex;
  align-items: center;
  flex: none;
}

.dsc-toggle {
  position: relative;
  width: 46px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--dsc-border-strong);
  cursor: pointer;
  flex: none;
  transition: background-color 160ms ease;
}

.dsc-toggle-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--dsc-effort-knob);
  box-shadow: 0 1px 2px var(--dsc-shadow);
  transition: transform 160ms cubic-bezier(.2, .8, .2, 1);
}

.dsc-toggle[aria-checked="true"] {
  background: var(--dsc-accent);
}

.dsc-toggle[aria-checked="true"] .dsc-toggle-knob {
  transform: translateX(20px);
}

.dsc-segmented {
  display: inline-flex;
  padding: 2px;
  border-radius: 999px;
  background: var(--dsc-control);
}

.dsc-segmented button {
  border: 0;
  border-radius: 999px;
  padding: 4px 10px;
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.dsc-segmented button[aria-checked="true"] {
  background: var(--dsc-surface);
  color: var(--dsc-text);
  box-shadow: 0 1px 2px var(--dsc-shadow-soft);
}

.dsc-settings-button {
  padding: 4px 12px;
  border: 1px solid var(--dsc-border-strong);
  border-radius: 8px;
  background: var(--dsc-surface);
  color: var(--dsc-text);
  font: inherit;
  font-size: 12px;
  line-height: 1.6;
  cursor: pointer;
  transition: background-color 140ms ease;
}

.dsc-settings-button:hover {
  background: var(--dsc-hover);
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
      if (!container.isConnected) {
        unmountSurface()
        style.remove()
        return
      }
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
