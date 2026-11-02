import type { ThemeFeature } from '../../activation.ts'
import type { ConversationScrollSurfacePort } from '../../contracts/conversation-scroll.ts'

const STYLE = `
.dsc-scroll-pill {
  position: fixed;
  right: 6px;
  top: 22vh;
  width: 3px;
  height: 48px;
  border-radius: 999px;
  background: var(--dsc-border);
  opacity: 0;
  pointer-events: none;
  transition: opacity 150ms ease;
  z-index: 2147483647;
}

.dsc-scroll-pill[data-visible] {
  opacity: 1;
}

.dsc-scroll-pill::after {
  content: "";
  display: block;
  width: 100%;
  height: calc(48px * var(--dsc-scroll-progress, 0));
  border-radius: inherit;
  background: var(--dsc-muted);
}

@media (prefers-reduced-motion: reduce) {
  .dsc-scroll-pill { transition: none; }
}
`

export const conversationScrollFeature: ThemeFeature = {
  id: 'conversation-scroll',
  install(env) {
    const surface: ConversationScrollSurfacePort | undefined = env.host.conversationScroll
    if (surface === undefined) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-scroll-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    const pill = env.document.createElement('div')
    pill.className = 'dsc-scroll-pill'
    pill.setAttribute('data-dsc-scroll-pill', 'true')
    pill.setAttribute('aria-hidden', 'true')
    env.document.body.append(pill)

    let timer: ReturnType<typeof setTimeout> | null = null
    const bindings = new Map<HTMLElement, () => void>()

    const onScroll = (scroller: HTMLElement) => {
      const max = scroller.scrollHeight - scroller.clientHeight
      const progress = max <= 0 ? 0 : Math.max(0, Math.min(1, scroller.scrollTop / max))
      pill.style.setProperty('--dsc-scroll-progress', String(progress))
      pill.setAttribute('data-visible', 'true')
      if (timer !== null) clearTimeout(timer)
      timer = setTimeout(() => {
        pill.removeAttribute('data-visible')
        timer = null
      }, 800)
    }

    const sync = () => {
      const scrollers = new Set(surface.scrollers())
      for (const [scroller, remove] of bindings) {
        if (scrollers.has(scroller) && scroller.isConnected) continue
        remove()
        bindings.delete(scroller)
      }
      for (const scroller of scrollers) {
        if (bindings.has(scroller)) continue
        const handler = () => onScroll(scroller)
        scroller.addEventListener('scroll', handler, { passive: true })
        bindings.set(scroller, () => scroller.removeEventListener('scroll', handler))
      }
    }

    const off = surface.subscribe(sync)
    sync()

    env.cleanup.add(() => {
      off()
      if (timer !== null) clearTimeout(timer)
      for (const remove of bindings.values()) remove()
      bindings.clear()
      pill.remove()
      style.remove()
    })
  },
}
