import type { ThemeFeature } from '../../activation.ts'
import type { ConversationNoticesSurfacePort } from '../../contracts/conversation-notices.ts'

const STYLE = `
[data-dsc-tool-call="true"] {
  --dsc-tool-call-marked: 1;
}

[data-dsc-notice="true"] {
  --dsc-notice-marked: 1;
}
`

export const conversationNoticesFeature: ThemeFeature = {
  id: 'conversation-notices',
  install(env) {
    const surface: ConversationNoticesSurfacePort | undefined = env.host.conversationNotices
    if (surface === undefined) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-notices-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    let toolCalls: readonly HTMLElement[] = []
    let notices: readonly HTMLElement[] = []
    const clear = (nodes: readonly HTMLElement[], attr: string) => {
      for (const node of nodes) node.removeAttribute(attr)
    }

    const sync = () => {
      clear(toolCalls, 'data-dsc-tool-call')
      clear(notices, 'data-dsc-notice')
      toolCalls = surface.toolCalls()
      notices = surface.notices()
      for (const node of toolCalls) node.setAttribute('data-dsc-tool-call', 'true')
      for (const node of notices) node.setAttribute('data-dsc-notice', 'true')
    }

    const off = surface.subscribe(sync)
    sync()

    env.cleanup.add(() => {
      off()
      clear(toolCalls, 'data-dsc-tool-call')
      clear(notices, 'data-dsc-notice')
      toolCalls = []
      notices = []
      style.remove()
    })
  },
}
