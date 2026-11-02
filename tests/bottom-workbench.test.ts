import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { bottomWorkbenchFeature } from '../src/client/features/bottom-workbench/mount.ts'
import type { BottomWorkbenchPort } from '../src/client/contracts/bottom-workbench.ts'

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
  return { ctx, logger, dispose() { for (const d of disposers.splice(0).reverse()) d() } }
}

function createPort(available: boolean): BottomWorkbenchPort {
  return { getSnapshot: () => ({ available, features: available ? ['tabMeta'] : [] }) }
}

test('available bottom workbench receives token styling without creating a shell', () => {
  const document = new JSDOM('<!doctype html><html><head></head><body><div data-dsh-bottom-panel id="bottom"><button data-dsh-bottom-toggle></button></div></body></html>').window.document
  const harness = createHarness()
  const panel = document.querySelector('#bottom')
  const dispose = activateTheme(harness.ctx, {
    document,
    features: [bottomWorkbenchFeature],
    host: { bottomWorkbench: createPort(true) },
    logger: harness.logger,
  })
  assert.equal(document.body.getAttribute('data-dsc-bottom-workbench'), 'available')
  assert.ok(document.querySelector('style[data-dsc-bottom-workbench-style]'))
  assert.equal(document.querySelector('#bottom'), panel)
  dispose()
  assert.equal(document.body.hasAttribute('data-dsc-bottom-workbench'), false)
  assert.equal(document.querySelector('style[data-dsc-bottom-workbench-style]'), null)
  assert.equal(document.querySelector('#bottom'), panel)
})

test('absent better-sidebar renders no bottom shell and marks unavailable', () => {
  const document = new JSDOM('<!doctype html><html><head></head><body></body></html>').window.document
  const harness = createHarness()
  activateTheme(harness.ctx, {
    document,
    features: [bottomWorkbenchFeature],
    host: { bottomWorkbench: createPort(false) },
    logger: harness.logger,
  })
  assert.equal(document.body.getAttribute('data-dsc-bottom-workbench'), 'unavailable')
  assert.equal(document.querySelector('[data-dsh-bottom-panel]'), null)
  assert.equal(document.querySelector('style[data-dsc-bottom-workbench-style]'), null)
  harness.dispose()
})
