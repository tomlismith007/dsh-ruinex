import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import type { ComposerContextPort, ComposerContextSurfacePort } from '../../contracts/composer-context.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { ContextRing } from './ContextRing.tsx'

const STYLE = `
.dsc-context-ring {
  display: inline-flex;
  width: var(--dsc-chip-height);
  height: var(--dsc-chip-height);
  align-items: center;
  justify-content: center;
  border-radius: var(--dsc-chip-radius);
  color: var(--dsc-text-secondary);
}

.dsc-context-track {
  stroke: var(--dsc-border-strong);
}

.dsc-context-value {
  stroke: var(--dsc-accent);
  transition: stroke-dashoffset 160ms ease;
}

.dsc-context-ring svg {
  width: 14px;
  height: 14px;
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
    if (port === undefined || surface === undefined) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-context-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    let container: HTMLSpanElement | null = null
    let root: ReturnType<typeof createRoot> | null = null
    let unmount: (() => void) | null = null
    const unmountControl = () => {
      unmount?.()
      unmount = null
      root?.unmount()
      root = null
      container?.remove()
      container = null
    }

    const sync = () => {
      const snapshot = port.getSnapshot()
      if (snapshot === null || snapshot.window <= 0) {
        unmountControl()
        return
      }
      if (container !== null) return
      container = env.document.createElement('span')
      container.setAttribute('data-dsc-context-host', 'true')
      root = createRoot(container)
      root.render(createElement(ContextRing, { port, language: themeLanguageOf(env.document) }))
      try {
        unmount = surface.mount(container)
      } catch (error) {
        unmountControl()
        throw error
      }
    }

    let off: (() => void) | undefined
    try {
      off = port.subscribe(sync)
      sync()
    } catch (error) {
      off?.()
      unmountControl()
      style.remove()
      throw error
    }

    env.cleanup.add(() => {
      off?.()
      unmountControl()
      style.remove()
    })
  },
}
