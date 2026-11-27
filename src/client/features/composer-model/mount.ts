import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { mountStyle } from '../../core/cleanup.ts'
import type { ThemeFeature } from '../../activation.ts'
import { ModelPicker } from './ModelPicker.tsx'
import modelCss from './model-picker.css'

export const composerModelFeature: ThemeFeature = {
  id: 'composer-model',
  install(env) {
    const port = env.host.composerModel
    const surface = env.host.composerModelSurface
    if (port === undefined || surface === undefined) return

    const removeStyle = mountStyle(env.document, 'data-dsc-model-style', modelCss)
    let root: Root | null = null
    let unmountSurface: (() => void) | null = null
    let container: HTMLElement | null = null
    let disposed = false

    const drop = () => {
      unmountSurface?.()
      unmountSurface = null
      if (root !== null) {
        root.unmount()
        root = null
      }
      container?.remove()
      container = null
    }

    const mount = () => {
      if (disposed || root !== null) return
      if (env.host.modelSeat?.available() === false) return
      container = env.document.createElement('span')
      container.setAttribute('data-dsc-model-host', 'true')
      root = createRoot(container)
      root.render(createElement(ModelPicker, {
        port,
        document: env.document,
        markBody: true,
        ...(env.host.composerEffort === undefined ? {} : { effort: env.host.composerEffort }),
        ...(env.host.composerAgentTeam === undefined ? {} : { agentTeam: env.host.composerAgentTeam }),
        ...(env.host.composerModelOptions === undefined ? {} : { modelOptions: env.host.composerModelOptions }),
        ...(env.host.settings === undefined ? {} : { settings: env.host.settings }),
      }))
      try {
        unmountSurface = surface.mount(container)
      } catch (error) {
        drop()
        throw error
      }
      port.load?.()
    }

    const reconcile = () => {
      if (env.host.modelSeat?.available() === false) drop()
      else mount()
    }

    reconcile()
    const offSeat = env.host.modelSeat?.subscribe(reconcile)
    env.cleanup.add(() => {
      disposed = true
      offSeat?.()
      drop()
      removeStyle()
    })
  },
}
