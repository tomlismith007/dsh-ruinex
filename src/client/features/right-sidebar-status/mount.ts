import type { ThemeFeature } from '../../activation.ts'
import type { RightSidebarStatusPort } from '../../contracts/right-sidebar-status.ts'

const STYLE = `
body[data-dsc-right-sidebar="unavailable"] [data-dsc-right-sidebar-entry] {
  display: none;
}
`

export const rightSidebarStatusFeature: ThemeFeature = {
  id: 'right-sidebar-status',
  install(env) {
    const port: RightSidebarStatusPort | undefined = env.host.rightSidebarStatus
    const status = port?.getSnapshot()
    const available = status?.available === true
    env.document.body.setAttribute('data-dsc-right-sidebar', available ? 'available' : 'unavailable')
    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-right-sidebar-status-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)
    env.cleanup.add(() => {
      env.document.body.removeAttribute('data-dsc-right-sidebar')
      style.remove()
    })
  },
}
