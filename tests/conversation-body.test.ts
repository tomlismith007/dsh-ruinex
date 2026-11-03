import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { conversationBodyFeature } from '../src/client/features/conversation-body/mount.ts'
import { DEFAULT_FEATURE_FLAGS, FEATURE_TOGGLES } from '../src/client/contracts/settings.ts'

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

test('reply body mounts the transcript width, prose, code, table, and action rules', () => {
  const document = new JSDOM('<!doctype html><html><head></head><body></body></html>').window.document
  const harness = createHarness()

  const dispose = activateTheme(harness.ctx, {
    document,
    features: [conversationBodyFeature],
    logger: harness.logger,
  })

  const style = document.querySelector<HTMLStyleElement>('style[data-dsc-conversation-body-style]')
  assert.ok(style)
  assert.match(style.textContent, /--dsh-chat-content-width: var\(--dsc-composer-width\)/)
  assert.match(style.textContent, /data-chat-flow-kind="assistant-step"/)
  assert.match(style.textContent, /\[class\*="_markdown"\]/)
  assert.match(style.textContent, /data-chat-group-part="reasoning"/)
  assert.match(style.textContent, /line-height: var\(--dsc-transcript-line-height\)/)
  assert.match(style.textContent, /data-code-wrap/)
  assert.match(style.textContent, /class\*="_userStack"/)
  assert.match(style.textContent, /data-clock="end"/)
  assert.match(style.textContent, /opacity: 0\.62/)

  dispose()
  assert.equal(document.querySelector('style[data-dsc-conversation-body-style]'), null)
})

test('reply body is an enabled feature toggle', () => {
  assert.ok(FEATURE_TOGGLES.some(toggle => toggle.id === 'conversation-body'))
  assert.equal(DEFAULT_FEATURE_FLAGS['conversation-body'], true)
})
