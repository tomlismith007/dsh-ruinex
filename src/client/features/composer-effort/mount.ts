import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import type { ComposerEffortPort, ComposerEffortSurfacePort } from '../../contracts/composer-effort.ts'
import { EffortSlider } from './EffortSlider.tsx'

const STYLE = `
.dsc-effort {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.dsc-effort-slider {
  width: 96px;
  accent-color: var(--dsc-accent);
  cursor: pointer;
}

.dsc-effort[data-level="max"] .dsc-effort-slider {
  accent-color: var(--dsc-focus);
}

.dsc-effort-caption {
  max-width: 80px;
  overflow: hidden;
  color: var(--dsc-muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsc-effort :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`

export const composerEffortFeature: ThemeFeature = {
  id: 'composer-effort',
  install(env) {
    const port: ComposerEffortPort | undefined = env.host.composerEffort
    const surface: ComposerEffortSurfacePort | undefined = env.host.composerEffortSurface
    if (port === undefined || surface === undefined) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-effort-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    const container = env.document.createElement('span')
    container.setAttribute('data-dsc-effort-host', 'true')
    const root = createRoot(container)
    root.render(createElement(EffortSlider, { port }))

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
