import type { ThemeFeature } from '../../activation.ts'
import type { BottomWorkbenchPort } from '../../contracts/bottom-workbench.ts'

const STYLE = `
[data-dsh-bottom-panel] {
  background: var(--dsc-surface);
  color: var(--dsc-text);
  border-top: 1px solid var(--dsc-border);
  font-family: var(--dsc-font-ui);
}

[data-dsh-bottom-panel] [data-dsh-panel] {
  background: var(--dsc-canvas);
  color: var(--dsc-text);
}

[data-dsh-bottom-panel] [data-dsh-bottom-toggle][data-active] {
  color: var(--dsc-text);
}

[data-dsh-bottom-panel] :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`

/** Only styles the optional plugin-owned bottom workbench; never draws its shell. */
export const bottomWorkbenchFeature: ThemeFeature = {
  id: 'bottom-workbench',
  install(env) {
    const port: BottomWorkbenchPort | undefined = env.host.bottomWorkbench
    const status = port?.getSnapshot()
    if (status === undefined || !status.available) {
      env.document.body.setAttribute('data-dsc-bottom-workbench', 'unavailable')
      env.cleanup.add(() => env.document.body.removeAttribute('data-dsc-bottom-workbench'))
      return
    }
    env.document.body.setAttribute('data-dsc-bottom-workbench', 'available')
    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-bottom-workbench-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)
    env.cleanup.add(() => {
      env.document.body.removeAttribute('data-dsc-bottom-workbench')
      style.remove()
    })
  },
}
