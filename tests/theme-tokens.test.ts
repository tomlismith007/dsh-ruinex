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
  assert.ok(document.querySelector('style[data-dsc-base-tokens]'))
  assert.ok(style)
  assert.match(style.textContent ?? '', /--dsc-accent:\s*#4d6bfe/i)
  assert.match(style.textContent ?? '', /--dsc-sidebar:\s*#fbfbf9/i)
  assert.match(style.textContent ?? '', /--dsc-sidebar:\s*#1b1b1b/i)
  assert.match(style.textContent ?? '', /--dsc-control:\s*#f0f0ef/i)
  assert.match(style.textContent ?? '', /--dsc-control:\s*#2a2a2a/i)
  assert.match(style.textContent ?? '', /--dsc-composer-width:\s*770px/i)
  assert.match(style.textContent ?? '', /--dsc-composer-min-height:\s*42px/i)
  assert.match(style.textContent ?? '', /--dsc-chip-height:\s*20px/i)
  assert.match(style.textContent ?? '', /--dsc-chip-gap:\s*6px/i)
  assert.match(style.textContent ?? '', /body\[data-dsh-deepclaude\]/)
  assert.match(style.textContent ?? '', /data-ds-dark-theme/)
  assert.match(style.textContent ?? '', /\[class\*="_logoRow"\]/)
  assert.match(style.textContent ?? '', /\[class\$="_newSession"\]/)
  assert.match(style.textContent ?? '', /button\[data-signed-out\]/)
  assert.match(style.textContent ?? '', /\[class\*="_avatar"\]/)
  assert.match(style.textContent ?? '', /\[data-composer-card\]/)
  assert.match(style.textContent ?? '', /button\[class\*="_primary"\]/)
  assert.match(style.textContent ?? '', /data-slot\^="conversation\.input\."/)
  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')

  harness.dispose()

  assert.equal(document.querySelector('style[data-dsc-theme-tokens]'), null)
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
})
