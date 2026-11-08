import type { ThemeFeature } from '../../activation.ts'
import type { BrowserEntryPort } from '../../contracts/browser-entry.ts'
import { persistMount } from '../../core/persistent.ts'
import { themeLanguageOf } from '../../core/locale.ts'

const STYLE = `
.dsc-browser-entry {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: calc(var(--dsc-radius) - 2px);
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  font-size: 0;
  line-height: 0;
  cursor: pointer;
}

.dsc-browser-entry::before {
  content: "";
  width: 15px;
  height: 15px;
  background: currentColor;
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.2' stroke-linecap='round'%3E%3Ccircle cx='8' cy='8' r='6'/%3E%3Cpath d='M2 8h12M8 2c2 2 2 10 0 12M8 2c-2 2-2 10 0 12'/%3E%3C/svg%3E") center / contain no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.2' stroke-linecap='round'%3E%3Ccircle cx='8' cy='8' r='6'/%3E%3Cpath d='M2 8h12M8 2c2 2 2 10 0 12M8 2c-2 2-2 10 0 12'/%3E%3C/svg%3E") center / contain no-repeat;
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

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-browser-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    const button = env.document.createElement('button')
    button.type = 'button'
    button.className = 'dsc-browser-entry'
    button.setAttribute('data-dsc-browser-entry', 'true')
    const zh = themeLanguageOf(env.document) === 'zh'
    button.setAttribute('aria-label', zh ? '打开浏览器' : 'Open browser')
    button.textContent = zh ? '浏览器' : 'Browser'
    button.addEventListener('click', () => port.open())
    const unmount = persistMount(() => env.document.querySelector<HTMLElement>('[data-slot="conversation.session.header.corner"]')
      ?? env.document.querySelector<HTMLElement>('[data-slot="conversation.session.header.utilities"]')
      ?? env.document.querySelector<HTMLElement>('[data-slot="conversation.header"]'), button)

    env.cleanup.add(() => {
      unmount()
      style.remove()
    })
  },
}
