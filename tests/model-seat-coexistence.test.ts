import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { createHostServices } from '../src/client/compat/host-services.ts'
import type { RuntimeHostContext } from '../src/client/compat/host/context.ts'
import { composerModelFeature } from '../src/client/features/composer-model/mount.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

test('a higher-priority model seat makes the theme yield and return when it is released', async () => {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body>'
      + '<main data-conversation-session="s1"><div data-composer-card>'
      + '<div data-slot="conversation.input.model"><button id="native-model">Native</button></div>'
      + '</div></main></body></html>',
    { url: 'http://localhost/' },
  )
  Object.assign(globalThis, { window: dom.window, document: dom.window.document })
  Object.assign(globalThis, {
    fetch: async () => new Response(JSON.stringify({ profiles: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  })
  let priority = 0
  const seatListeners = new Set<() => void>()
  const modelListeners = new Set<() => void>()
  const snapshot = {
    status: 'ready',
    current: { provider: 'deepseek-official', model: 'deepseek-flash' },
    groups: [{
      id: 'deepseek-official',
      name: 'DeepSeek',
      models: [{ id: 'deepseek-flash', name: 'DeepSeek Flash' }],
    }],
  }
  const directory = {
    store: {
      getSnapshot: () => snapshot,
      subscribe(listener: () => void) {
        modelListeners.add(listener)
        return () => modelListeners.delete(listener)
      },
    },
    load: async () => snapshot,
    select: async () => ({ ok: true }),
  }
  const sessions = {
    list: {
      getSnapshot: () => ({ ids: ['s1'], byId: { s1: {} }, current: 's1' }),
      subscribe: () => () => {},
    },
  }
  const slots = {
    entriesOfSlot: () => [{ options: { priority } }],
    subscribe: (_key: string, listener: () => void) => {
      seatListeners.add(listener)
      return () => seatListeners.delete(listener)
    },
  }
  const context = {
    get(name: string) {
      if (name === 'modelDirectories') return { directoryFor: () => directory }
      if (name === 'sessions') return sessions
      if (name === 'slots') return slots
      return undefined
    },
    inject(_names: readonly string[], run: (scope: RuntimeHostContext) => void) {
      run(context as unknown as RuntimeHostContext)
    },
  } as unknown as RuntimeHostContext
  const services = createHostServices(context, dom.window.document)
  const disposers: (() => void)[] = []
  const logger: ThemeLogger = { error() {} }
  const host: ThemeHostContext = {
    effect(run) {
      const dispose = run()
      if (typeof dispose === 'function') disposers.push(dispose)
    },
    logger,
  }
  let dispose: (() => void) | undefined
  await act(async () => {
    dispose = activateTheme(host, {
      document: dom.window.document,
      features: [composerModelFeature],
      host: services,
      logger,
    })
  })
  const native = dom.window.document.querySelector<HTMLButtonElement>('#native-model')
  assert.ok(native)
  assert.equal(dom.window.document.querySelectorAll('.dsc-model-trigger').length, 1)
  assert.equal(native.hidden, true)

  priority = -10
  await act(async () => {
    for (const listener of seatListeners) listener()
  })
  assert.equal(dom.window.document.querySelectorAll('.dsc-model-trigger').length, 0)
  assert.equal(native.hidden, false)

  priority = 0
  await act(async () => {
    for (const listener of seatListeners) listener()
  })
  assert.equal(dom.window.document.querySelectorAll('.dsc-model-trigger').length, 1)
  assert.equal(native.hidden, true)

  act(() => dispose?.())
  for (const cleanup of disposers.splice(0).reverse()) cleanup()
  assert.equal(dom.window.document.querySelectorAll('.dsc-model-trigger').length, 0)
  assert.equal(native.hidden, false)
})
