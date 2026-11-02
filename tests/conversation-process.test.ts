import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { conversationProcessFeature } from '../src/client/features/conversation-process/mount.ts'
import type { ConversationProcessSurfacePort } from '../src/client/contracts/conversation-process.ts'

function createDocument() {
  return new JSDOM(
    '<!doctype html><html><head></head><body><main data-slot="main.conversation"><section data-turn-process><div data-step-process>one</div><div data-step-process>two</div><div data-step-process>three</div></section></main></body></html>',
    { url: 'http://localhost/' },
  ).window.document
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

function createSurface(document: Document) {
  const groups = () => [...document.querySelectorAll<HTMLElement>('[data-turn-process], [data-step-process]')]
  const listeners = new Set<() => void>()
  const surface: ConversationProcessSurfacePort = {
    groups,
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
  return surface
}

test('process groups gain a step-count summary without touching host folding', () => {
  const document = createDocument()
  const harness = createHarness()
  const group = document.querySelector<HTMLElement>('[data-turn-process]')
  assert.ok(group)

  const dispose = activateTheme(harness.ctx, {
    document,
    features: [conversationProcessFeature],
    host: { conversationProcess: createSurface(document) },
    logger: harness.logger,
  })

  assert.equal(group.getAttribute('data-dsc-process'), 'true')
  assert.equal(group.querySelector('.dsc-process-count')?.textContent, '3 steps')
  assert.equal(group.querySelectorAll('[data-step-process]').length, 3)
  assert.ok(document.querySelector('style[data-dsc-process-style]'))

  dispose()
  assert.equal(group.hasAttribute('data-dsc-process'), false)
  assert.equal(group.querySelector('.dsc-process-count'), null)
  assert.equal(document.querySelector('style[data-dsc-process-style]'), null)
  assert.equal(group.querySelectorAll('[data-step-process]').length, 3)
})

test('missing process host leaves the conversation untouched', () => {
  const document = createDocument()
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [conversationProcessFeature],
    host: {},
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-process]'), null)
  harness.dispose()
})
