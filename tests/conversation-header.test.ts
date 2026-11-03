import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { conversationHeaderFeature } from '../src/client/features/conversation-header/mount.ts'
import type {
  ConversationHeaderPort, ConversationHeaderSurfacePort, HeaderSnapshot,
} from '../src/client/contracts/conversation-header.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createDocument() {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><header data-slot="conversation.header"><button id="native-action">Native</button><span data-slot="conversation.session.header.utilities"></span></header></body></html>',
    { url: 'http://localhost/' },
  )
  Object.assign(globalThis, { window: dom.window, document: dom.window.document })
  const elementProto = dom.window.Element.prototype as unknown as {
    attachEvent?: (...args: unknown[]) => void
    detachEvent?: (...args: unknown[]) => void
  }
  if (elementProto.attachEvent === undefined) elementProto.attachEvent = () => {}
  if (elementProto.detachEvent === undefined) elementProto.detachEvent = () => {}
  return dom.window.document
}

function createHarness() {
  const disposers: (() => void)[] = []
  const logger: ThemeLogger = { error() {} }
  const ctx: ThemeHostContext = {
    effect(run) {
      const disposer = run()
      if (typeof disposer === 'function') disposers.push(disposer)
    },
    logger,
  }
  return {
    ctx,
    logger,
    dispose() {
      for (const disposer of disposers.splice(0).reverse()) disposer()
    },
  }
}

function createPort(snapshot: HeaderSnapshot) {
  const port: ConversationHeaderPort = {
    getSnapshot: () => snapshot,
    subscribe() {
      return () => {}
    },
  }
  return port
}

function createSurface(document: Document): ConversationHeaderSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector('[data-slot="conversation.session.header.utilities"]')
      if (host === null) return () => {}
      host.append(element)
      return () => element.remove()
    },
  }
}

test('header utility shows build status without taking over native actions', async () => {
  const document = createDocument()
  const harness = createHarness()
  const port = createPort({ build: 'identified', support: 'supported', platform: 'win32' })
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationHeaderFeature],
      host: { conversationHeader: port, conversationHeaderSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const utility = document.querySelector<HTMLButtonElement>('[data-dsc-header-utility] button')
  assert.ok(utility)
  assert.equal(utility.textContent, 'DeepSeek')
  assert.ok(document.querySelector('#native-action'))
  const style = document.querySelector('style[data-dsc-header-style]')
  assert.ok(style)
  assert.match(style.textContent ?? '', /min-height: 48px/)
  assert.match(style.textContent ?? '', /data-slot="conversation.session.header"/)
  assert.match(style.textContent ?? '', /data-slot="conversation.session.header.utilities"/)

  await act(async () => utility.click())
  assert.equal(utility.getAttribute('aria-expanded'), 'true')
  const popover = document.querySelector('[role="dialog"]')
  assert.ok(popover)
  assert.match(popover.textContent ?? '', /identified/)
  assert.match(popover.textContent ?? '', /supported/)

  await act(async () => {
    document.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })
  assert.equal(document.querySelector('[role="dialog"]'), null)
  assert.equal(utility.getAttribute('aria-expanded'), 'false')

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-header-utility]'), null)
  assert.equal(document.querySelector('style[data-dsc-header-style]'), null)
  assert.ok(document.querySelector('#native-action'))
})

test('missing header host leaves the native header untouched', () => {
  const document = createDocument()
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [conversationHeaderFeature],
    host: {},
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-header-utility]'), null)
  assert.ok(document.querySelector('#native-action'))
  assert.ok(document.querySelector('style[data-dsc-header-style]'))
  harness.dispose()
})
