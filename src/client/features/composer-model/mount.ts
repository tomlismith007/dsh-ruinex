import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import type { ComposerModelPort, ComposerModelSurfacePort } from '../../contracts/composer-model.ts'
import { ModelPicker } from './ModelPicker.tsx'

const STYLE = `
.dsc-model-picker {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-width: 0;
}

.dsc-model-trigger {
  max-width: 220px;
  overflow: hidden;
  border: 0;
  border-radius: calc(var(--dsc-radius) - 2px);
  padding: 4px 8px;
  background: transparent;
  color: var(--dsc-text);
  font: inherit;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}

.dsc-model-trigger:hover,
.dsc-model-trigger[aria-expanded="true"] {
  background: var(--dsc-border);
}

.dsc-model-popover {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  z-index: 2147483647;
  display: grid;
  gap: 2px;
  min-width: 240px;
  max-height: min(420px, 60vh);
  overflow: auto;
  padding: 8px;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-radius);
  background: var(--dsc-surface);
  color: var(--dsc-text);
  box-shadow: 0 12px 32px color-mix(in srgb, var(--dsc-text) 18%, transparent);
  font-family: var(--dsc-font-ui);
}

.dsc-model-provider {
  display: grid;
  gap: 2px;
  padding: 2px 0;
}

.dsc-model-search {
  margin: 4px 4px 6px;
  border: 1px solid var(--dsc-border);
  border-radius: calc(var(--dsc-radius) - 3px);
  padding: 6px 8px;
  background: var(--dsc-canvas);
  color: var(--dsc-text);
  font: inherit;
  font-size: 12px;
}

.dsc-model-empty {
  padding: 8px;
  color: var(--dsc-muted);
  font-size: 12px;
}

.dsc-model-provider-name {
  border: 0;
  padding: 4px 8px;
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  font-size: 11px;
  text-align: start;
  cursor: pointer;
}

.dsc-model-row::before {
  content: attr(data-icon);
  display: inline-flex;
  width: 16px;
  color: var(--dsc-muted);
  font-size: 10px;
}

.dsc-model-row {
  border: 0;
  border-radius: calc(var(--dsc-radius) - 4px);
  padding: 6px 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  text-align: start;
  cursor: pointer;
}

.dsc-model-row:hover,
.dsc-model-row[aria-pressed="true"] {
  background: var(--dsc-border);
}

.dsc-model-picker :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`

export const composerModelFeature: ThemeFeature = {
  id: 'composer-model',
  install(env) {
    const port: ComposerModelPort | undefined = env.host.composerModel
    const surface: ComposerModelSurfacePort | undefined = env.host.composerModelSurface
    if (port === undefined || surface === undefined) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-model-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    const container = env.document.createElement('span')
    container.setAttribute('data-dsc-model-host', 'true')
    const root = createRoot(container)
    root.render(createElement(ModelPicker, { port }))

    let unmount: (() => void) | null = null
    try {
      unmount = surface.mount(container)
    } catch (error) {
      root.unmount()
      style.remove()
      throw error
    }
    port.load?.()

    env.cleanup.add(() => {
      unmount?.()
      root.unmount()
      style.remove()
    })
  },
}
