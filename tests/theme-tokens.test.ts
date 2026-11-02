import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { apply } from '../src/client/index.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'

function createDocument() {
  return new JSDOM('<!doctype html><html><head></head><body><main id="host"></main></body></html>', {
    url: 'http://localhost/',
  }).window.document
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

test('theme tokens mount under the root markers and are removed on teardown', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const style = document.querySelector('style[data-dsc-theme-tokens]')
  assert.ok(style)
  assert.match(style.textContent ?? '', /--dsc-accent:\s*#4d6bfe/i)
  assert.match(style.textContent ?? '', /body\[data-dsh-deepclaude\]/)
  assert.match(style.textContent ?? '', /data-ds-dark-theme/)
  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')

  harness.dispose()

  assert.equal(document.querySelector('style[data-dsc-theme-tokens]'), null)
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
})
