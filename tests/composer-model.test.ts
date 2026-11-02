import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { composerModelFeature } from '../src/client/features/composer-model/mount.ts'
import type {
  ComposerModelPort, ComposerModelSurfacePort, ModelEntry, ModelSnapshot,
} from '../src/client/contracts/composer-model.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createDocument() {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><div data-slot="conversation.input.model"><button id="native-model">Native model</button></div></body></html>',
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

function createPort() {
  const a: ModelEntry = { id: 'a', provider: 'deepseek', name: 'DeepSeek Chat' }
  const b: ModelEntry = { id: 'b', provider: 'deepseek', name: 'DeepSeek Reasoner' }
  const snapshot: ModelSnapshot = {
    providers: [{ id: 'deepseek', name: 'DeepSeek', models: [a, b] }],
    selected: a,
  }
  const selected: ModelEntry[] = []
  const port: ComposerModelPort = {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    select(model) {
      selected.push(model)
    },
  }
  return { port, selected }
}

function createSurface(document: Document): ComposerModelSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector('[data-slot="conversation.input.model"]')
      if (host === null) return () => {}
      const native = [...host.children] as HTMLElement[]
      for (const child of native) child.hidden = true
      host.append(element)
      return () => {
        element.remove()
        for (const child of native) child.hidden = false
      }
    },
  }
}

test('model picker replaces the host seat visually, writes selection, and restores it', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [composerModelFeature],
      host: { composerModel: state.port, composerModelSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const native = document.querySelector<HTMLButtonElement>('#native-model')
  assert.ok(native)
  assert.equal(native.hidden, true)
  const trigger = document.querySelector<HTMLButtonElement>('[data-dsc-model-picker] .dsc-model-trigger')
  assert.ok(trigger)
  assert.equal(trigger.textContent, 'DeepSeek Chat')
  assert.ok(document.querySelector('style[data-dsc-model-style]'))

  await act(async () => trigger.click())
  assert.equal(trigger.getAttribute('aria-expanded'), 'true')
  const rows = [...document.querySelectorAll<HTMLButtonElement>('.dsc-model-row')]
  assert.deepEqual(rows.map(row => row.textContent), ['DeepSeek Chat', 'DeepSeek Reasoner'])
  assert.equal(rows[0]?.getAttribute('aria-pressed'), 'true')

  await act(async () => rows[1]?.click())
  assert.deepEqual(state.selected.map(model => model.id), ['b'])
  assert.equal(document.querySelector('[role="dialog"]'), null)
  assert.equal(trigger.getAttribute('aria-expanded'), 'false')

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-model-picker]'), null)
  assert.equal(native.hidden, false)
  assert.equal(document.querySelector('style[data-dsc-model-style]'), null)
})

test('missing model host leaves the native picker visible', () => {
  const document = createDocument()
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [composerModelFeature],
    host: {},
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-model-picker]'), null)
  assert.equal(document.querySelector<HTMLButtonElement>('#native-model')?.hidden, false)
  harness.dispose()
})
