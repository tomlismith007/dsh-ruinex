import type {
  ConversationHeaderPort,
  ConversationHeaderSurfacePort,
  HeaderSnapshot,
} from '../../contracts/conversation-header.ts'
import type { ConversationNoticesSurfacePort } from '../../contracts/conversation-notices.ts'
import type { ConversationScrollSurfacePort } from '../../contracts/conversation-scroll.ts'
import { createLazySurfaceObserver } from './context.ts'
import { persistMount } from '../../core/persistent.ts'

function readHeaderSnapshot(document: Document): HeaderSnapshot {
  const body = document.body
  return {
    build: body?.getAttribute('data-dsc-host-build') ?? 'pending',
    support: body?.getAttribute('data-dsc-host-support') ?? 'unknown',
    platform: document.documentElement.dataset.platform ?? 'unknown',
  }
}

export function createConversationHeaderPort(document: Document): ConversationHeaderPort {
  let snapshot = readHeaderSnapshot(document)
  const listeners = new Set<() => void>()
  let observer: MutationObserver | null = null
  const view = document.defaultView
  const refresh = () => {
    const next = readHeaderSnapshot(document)
    if (next.build === snapshot.build && next.support === snapshot.support && next.platform === snapshot.platform) return
    snapshot = next
    for (const listener of listeners) listener()
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1 && view !== null) {
        observer = new view.MutationObserver(refresh)
        observer.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['data-platform', 'data-dsc-host-build', 'data-dsc-host-support'],
        })
        observer.observe(document.body, {
          attributes: true,
          attributeFilter: ['data-dsc-host-build', 'data-dsc-host-support'],
        })
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) {
          observer?.disconnect()
          observer = null
        }
      }
    },
  }
}

export function createConversationHeaderSurface(document: Document): ConversationHeaderSurfacePort {
  return {
    mount(element) {
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="conversation.session.header.corner"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.session.header.utilities"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.header"]'), element)
    },
  }
}


export function createConversationNoticesSurface(document: Document): ConversationNoticesSurfacePort {
  const root = document.querySelector<HTMLElement>('[data-slot="main.conversation"]') ?? document.body
  const surface = createLazySurfaceObserver(root, document)
  return {
    toolCalls() {
      return [...root.querySelectorAll<HTMLElement>('[data-chat-flow-kind="tool-call"], [data-chat-call-id]')]
    },
    notices() {
      return [...root.querySelectorAll<HTMLElement>('[data-plan-notice], [data-plan], [data-task-notice]')]
    },
    subscribe: surface.subscribe,
  }
}

export function createConversationScrollSurface(document: Document): ConversationScrollSurfacePort {
  const root = document.querySelector<HTMLElement>('[data-slot="main.conversation"]') ?? document.body
  const surface = createLazySurfaceObserver(root, document)
  return {
    scrollers() {
      return [...root.querySelectorAll<HTMLElement>('[data-conversation-scroll]')]
    },
    subscribe: surface.subscribe,
  }
}


