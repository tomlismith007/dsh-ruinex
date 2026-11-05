import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import { observeContextMeters } from '../../compat/context-meter.ts'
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
  transition: stroke-dashoffset 160ms ease, stroke 160ms ease;
}

/* The ring warms as the window fills: light green below 40%, yellow below 80%,
   red above it. */
.dsc-context-ring[data-tone="low"] .dsc-context-value { stroke: var(--dsc-context-low); }
.dsc-context-ring[data-tone="mid"] .dsc-context-value { stroke: var(--dsc-context-mid); }
.dsc-context-ring[data-tone="high"] .dsc-context-value { stroke: var(--dsc-context-high); }

/* The host's own meter keeps its markup and reading; only its ring picks up the
   same occupancy tone. */
button[data-dsc-context-tone="low"] [class*="_fill"] { stroke: var(--dsc-context-low); }
button[data-dsc-context-tone="mid"] [class*="_fill"] { stroke: var(--dsc-context-mid); }
button[data-dsc-context-tone="high"] [class*="_fill"] { stroke: var(--dsc-context-high); }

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

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-context-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    const stopMeters = observeContextMeters(env.document)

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
      if (port === undefined || surface === undefined) return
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
      if (port !== undefined && surface !== undefined) {
        off = port.subscribe(sync)
        sync()
      }
    } catch (error) {
      off?.()
      unmountControl()
      stopMeters()
      style.remove()
      throw error
    }

    env.cleanup.add(() => {
      off?.()
      unmountControl()
      stopMeters()
      style.remove()
    })
  },
}
