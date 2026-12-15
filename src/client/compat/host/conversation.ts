import type { ConversationHeaderSurfacePort } from '../../contracts/conversation-header.ts'
import { persistMount } from '../../core/persistent.ts'

export function createConversationHeaderSurface(document: Document): ConversationHeaderSurfacePort {
  return {
    mount(element) {
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="conversation.session.header.corner"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.session.header.utilities"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.header"]'), element)
    },
  }
}
