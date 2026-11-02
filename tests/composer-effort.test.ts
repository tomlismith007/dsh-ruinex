import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { Simulate } from 'react-dom/test-utils'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { composerEffortFeature } from '../src/client/features/composer-effort/mount.ts'
import type {
  ComposerEffortPort, ComposerEffortSurfacePort, EffortSnapshot,
} from '../src/client/contracts/composer-effort.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createDocument() {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><div data-slot="conversation.input.effort"><button id="native-effort">Native effort</button></div></body></html>',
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
  const snapshot: EffortSnapshot = {
    options: [
      { id: 'low', name: 'Low' },
      { id: 'high', name: 'High' },
      { id: 'max', name: 'Max' },
    ],
    selected: 'low',
  }
  const selected: (string | undefined)[] = []
  const port: ComposerEffortPort = {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    select(effort) {
      selected.push(effort)
    },
  }
  return { port, selected }
}

function createSurface(document: Document): ComposerEffortSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector('[data-slot="conversation.input.effort"]')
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

test('effort slider replaces the host seat, writes effort, and restores it', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [composerEffortFeature],
      host: { composerEffort: state.port, composerEffortSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const native = document.querySelector<HTMLElement>('#native-effort')
  assert.ok(native)
  assert.equal(native.hidden, true)
  const slider = document.querySelector<HTMLInputElement>('.dsc-effort-slider')
  assert.ok(slider)
  assert.equal(slider.value, '0')
  assert.equal(slider.getAttribute('aria-valuetext'), 'Low')
  assert.ok(document.querySelector('style[data-dsc-effort-style]'))

  await act(async () => {
    slider.value = '2'
    Simulate.change(slider)
  })
  assert.deepEqual(state.selected, ['max'])
  assert.equal(slider.getAttribute('aria-valuetext'), 'Low')

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-effort]'), null)
  assert.equal(native.hidden, false)
  assert.equal(document.querySelector('style[data-dsc-effort-style]'), null)
})

test('missing effort host leaves the native control visible', () => {
  const document = createDocument()
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [composerEffortFeature],
    host: {},
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-effort]'), null)
  assert.equal(document.querySelector<HTMLElement>('#native-effort')?.hidden, false)
  harness.dispose()
})
