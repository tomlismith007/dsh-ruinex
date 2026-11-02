import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { composerContextFeature } from '../src/client/features/composer-context/mount.ts'
import type {
  ComposerContextPort, ComposerContextSurfacePort, ContextRingSnapshot,
} from '../src/client/contracts/composer-context.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createDocument() {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><div data-slot="conversation.input.context"><button id="native-context">Native context</button></div></body></html>',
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

function createPort(snapshot: ContextRingSnapshot | null) {
  const port: ComposerContextPort = {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
  }
  return port
}

function createSurface(document: Document): ComposerContextSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector('[data-slot="conversation.input.context"]')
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

test('context ring reads the host projection and restores the native seat', async () => {
  const document = createDocument()
  const harness = createHarness()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [composerContextFeature],
      host: { composerContext: createPort({ used: 42, window: 100 }), composerContextSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const native = document.querySelector<HTMLElement>('#native-context')
  assert.ok(native)
  assert.equal(native.hidden, true)
  const ring = document.querySelector('[data-dsc-context-ring]')
  assert.ok(ring)
  assert.equal(ring.getAttribute('role'), 'img')
  assert.equal(ring.getAttribute('aria-label'), 'Context 42%')
  assert.ok(document.querySelector('style[data-dsc-context-style]'))

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-context-ring]'), null)
  assert.equal(native.hidden, false)
})

test('a missing projection leaves the native context seat untouched', () => {
  const document = createDocument()
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [composerContextFeature],
    host: {
      composerContext: createPort(null),
      composerContextSurface: createSurface(document),
    },
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-context-ring]'), null)
  assert.equal(document.querySelector<HTMLElement>('#native-context')?.hidden, false)
  harness.dispose()
})
