import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import type { ComposerContextPort, ComposerContextSurfacePort } from '../../contracts/composer-context.ts'
import { ContextRing } from './ContextRing.tsx'

const STYLE = `
.dsc-context-ring {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--dsc-muted);
}

.dsc-context-track {
  stroke: var(--dsc-border);
}

.dsc-context-value {
  stroke: var(--dsc-accent);
  transition: stroke-dashoffset 160ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .dsc-context-value { transition: none; }
}
`

export const composerContextFeature: ThemeFeature = {
  id: 'composer-context',
  install(env) {
    const port: ComposerContextPort | undefined = env.host.composerContext
    const surface: ComposerContextSurfacePort | undefined = env.host.composerContextSurface
    if (port === undefined || surface === undefined || port.getSnapshot() === null) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-context-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    const container = env.document.createElement('span')
    container.setAttribute('data-dsc-context-host', 'true')
    const root = createRoot(container)
    root.render(createElement(ContextRing, { port }))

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
