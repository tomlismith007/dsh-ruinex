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

function createLateHost() {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body>'
      + '<div data-conversation-session="s1"></div>'
      + '<div data-slot="conversation.input.model"><button id="native-model">Native model</button></div>'
      + '</body></html>',
    { url: 'http://localhost/' },
  )
  Object.assign(globalThis, { window: dom.window, document: dom.window.document })
  const elementProto = dom.window.Element.prototype as unknown as {
    attachEvent?: (...args: unknown[]) => void
    detachEvent?: (...args: unknown[]) => void
  }
  if (elementProto.attachEvent === undefined) elementProto.attachEvent = () => {}
  if (elementProto.detachEvent === undefined) elementProto.detachEvent = () => {}

  const sessionListeners = new Set<() => void>()
  const directoryListeners = new Set<() => void>()
  const selected: { provider: string; model: string; reasoningEffort?: string }[] = []
  let loads = 0
  type Selection = { provider: string; model: string; reasoningEffort?: string }
  const sessions = {
    list: {
      getSnapshot: () => ({ ids: ['s1'], byId: { s1: {} }, current: 's1' }),
      subscribe(listener: () => void) {
        sessionListeners.add(listener)
        return () => sessionListeners.delete(listener)
      },
    },
  }
  let state: {
    current: Selection
    groups: {
      id: string
      name: string
      models: {
        id: string
        name: string
        reasoning: { efforts: { id: string; name: string }[]; defaultEffort: string }
      }[]
    }[]
  } = {
    current: { provider: 'magpie', model: 'deepseek-chat', reasoningEffort: 'high' },
    groups: [{
      id: 'magpie',
      name: 'Magpie',
      models: [{
        id: 'deepseek-chat',
        name: 'DeepSeek Chat',
        reasoning: {
          efforts: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }],
          defaultEffort: 'low',
        },
      }],
    }],
  }
  const directory = {
    store: {
      getSnapshot: () => state,
      subscribe(listener: () => void) {
        directoryListeners.add(listener)
        return () => directoryListeners.delete(listener)
      },
    },
    select(selection: { provider: string; model: string; reasoningEffort?: string }) {
      selected.push(selection)
      state = { ...state, current: selection }
      for (const listener of directoryListeners) listener()
      return Promise.resolve({ ok: true, value: undefined })
    },
    load() {
      loads += 1
      return Promise.resolve(state)
    },
  }
  let directories: RuntimeHostContext['modelDirectories']
  let cleanup: (() => void) | void
  let runPending: (() => void) | null = null
  const context = {
    sessions,
    get(name: string) {
      if (name === 'modelDirectories') return directories
      if (name === 'sessions') return sessions
      return undefined
    },
    inject(names: readonly string[], run: (scope: RuntimeHostContext) => (() => void) | void) {
      if (!names.includes('modelDirectories')) return
      const execute = () => {
        cleanup = run(context as unknown as RuntimeHostContext)
      }
      if (directories === undefined) runPending = execute
      else execute()
      return () => {}
    },
  } as unknown as RuntimeHostContext

  return {
    document: dom.window.document,
    context,
    selected,
    get loads() {
      return loads
    },
    provide() {
      directories = {
        directoryFor: () => ({
          store: directory.store,
          select: directory.select,
          load: directory.load,
        }),
      }
      const execute = runPending
      runPending = null
      execute?.()
    },
    remove() {
      directories = undefined
      cleanup?.()
      cleanup = undefined
    },
  }
}

test('a late modelDirectories service takes over the native composer seat', async () => {
  const harness = createHarness()
  const host = createLateHost()
  const services = createHostServices(host.context, host.document)
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document: host.document,
      features: [composerModelFeature],
      host: services,
      logger: harness.logger,
    })
  })

  const native = host.document.querySelector<HTMLButtonElement>('#native-model')
  assert.ok(native)
  assert.equal(native.hidden, false)
  assert.equal(host.document.querySelector('[data-dsc-model-picker]'), null)

  await act(async () => host.provide())

  assert.equal(native.hidden, true)
  const trigger = host.document.querySelector<HTMLButtonElement>('[data-dsc-model-picker] .dsc-model-trigger')
  assert.ok(trigger)
  assert.equal(trigger.querySelector('.dsc-model-trigger-label')?.textContent, 'DeepSeek Chat')
  assert.equal(trigger.title, 'DeepSeek Chat')
  assert.equal(host.document.querySelector('.dsc-effort-trigger')?.textContent, 'High')
  assert.ok(host.loads > 0)

  await act(async () => trigger.click())
  const rows = [...host.document.querySelectorAll<HTMLButtonElement>('.dsc-model-row')]
  assert.equal(rows.length, 1)
  await act(async () => rows[0]?.click())
  assert.deepEqual(host.selected, [{ provider: 'magpie', model: 'deepseek-chat' }])

  await act(async () => host.remove())
  assert.equal(host.document.querySelector('[data-dsc-model-picker]'), null)
  assert.equal(native.hidden, false)

  act(() => dispose?.())
  harness.dispose()
})
