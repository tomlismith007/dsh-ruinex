import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { mountStyle } from '../../core/cleanup.ts'
import type { ThemeFeature } from '../../activation.ts'
import { ThemeSettings } from './ThemeSettings.tsx'
import settingsCss from './settings.css'

export const settingsFeature: ThemeFeature = {
  id: 'settings',
  install(env) {
    const settings = env.host.settings
    const section = env.host.settingsSection
    const surface = env.host.settingsSurface
    if (settings === undefined || (section === undefined && surface === undefined)) return

    const removeStyle = mountStyle(env.document, 'data-dsc-settings-style', settingsCss)

    if (section !== undefined) {
      const SettingsSection = () => createElement(ThemeSettings, {
        port: settings,
        document: env.document,
        ...(env.host.composerModel === undefined ? {} : { model: env.host.composerModel }),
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
        removeStyle()
      })
      return
    }

    if (surface === undefined) {
      removeStyle()
      return
    }

    const container = env.document.createElement('div')
    container.setAttribute('data-dsc-settings-host', 'true')

    let unmountSurface: (() => void) | null = null
    try {
      unmountSurface = surface.mount(container)
      if (!container.isConnected) {
        unmountSurface()
        removeStyle()
        return
      }
      const root = createRoot(container)
      root.render(createElement(ThemeSettings, {
        port: settings,
        document: env.document,
        ...(env.host.composerModel === undefined ? {} : { model: env.host.composerModel }),
      }))
      env.cleanup.add(() => {
        root.unmount()
        unmountSurface?.()
        removeStyle()
      })
    } catch (error) {
      unmountSurface?.()
      removeStyle()
      throw error
    }
  },
}
