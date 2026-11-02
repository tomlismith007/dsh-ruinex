import type { ThemeFeature } from '../../activation.ts'
import type { BrowserEntryPort } from '../../contracts/browser-entry.ts'

const STYLE = `
.dsc-browser-entry {
  border: 0;
  border-radius: calc(var(--dsc-radius) - 2px);
  padding: 4px 8px;
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.dsc-browser-entry:hover {
  background: var(--dsc-border);
  color: var(--dsc-text);
}

.dsc-browser-entry :focus-visible,
.dsc-browser-entry:focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`

export const browserEntryFeature: ThemeFeature = {
  id: 'browser-entry',
  install(env) {
    const port: BrowserEntryPort | undefined = env.host.browserEntry
    if (port === undefined || !port.available) return
    const host = env.document.querySelector<HTMLElement>('[data-slot="conversation.session.header.utilities"]')
      ?? env.document.querySelector<HTMLElement>('[data-slot="conversation.header"]')
    if (host === null) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-browser-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    const button = env.document.createElement('button')
    button.type = 'button'
    button.className = 'dsc-browser-entry'
    button.setAttribute('data-dsc-browser-entry', 'true')
    button.setAttribute('aria-label', 'Open browser')
    button.textContent = 'Browser'
    button.addEventListener('click', () => port.open())
    host.append(button)

    env.cleanup.add(() => {
      button.remove()
      style.remove()
    })
  },
}
