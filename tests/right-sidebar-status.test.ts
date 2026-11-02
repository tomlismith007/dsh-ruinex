import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { rightSidebarStatusFeature } from '../src/client/features/right-sidebar-status/mount.ts'
import type { RightSidebarStatusPort } from '../src/client/contracts/right-sidebar-status.ts'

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

function createPort(available: boolean): RightSidebarStatusPort {
  return { getSnapshot: () => ({ available, tabs: [] }) }
}

test('right sidebar status marks availability and cleans up', () => {
  const document = new JSDOM('<!doctype html><html><head></head><body><aside data-sidebar-right-panel></aside></body></html>').window.document
  const harness = createHarness()
  const panel = document.querySelector('[data-sidebar-right-panel]')
  const dispose = activateTheme(harness.ctx, {
    document,
    features: [rightSidebarStatusFeature],
    host: { rightSidebarStatus: createPort(true) },
    logger: harness.logger,
  })
  assert.equal(document.body.getAttribute('data-dsc-right-sidebar'), 'available')
  assert.ok(document.querySelector('style[data-dsc-right-sidebar-status-style]'))
  assert.equal(document.querySelector('[data-sidebar-right-panel]'), panel)
  dispose()
  assert.equal(document.body.hasAttribute('data-dsc-right-sidebar'), false)
  assert.equal(document.querySelector('style[data-dsc-right-sidebar-status-style]'), null)
})

test('missing right sidebar is marked unavailable without adding entries', () => {
  const document = new JSDOM('<!doctype html><html><head></head><body></body></html>').window.document
  const harness = createHarness()
  activateTheme(harness.ctx, {
    document,
    features: [rightSidebarStatusFeature],
    host: { rightSidebarStatus: createPort(false) },
    logger: harness.logger,
  })
  assert.equal(document.body.getAttribute('data-dsc-right-sidebar'), 'unavailable')
  assert.equal(document.querySelector('[data-dsc-right-sidebar-entry]'), null)
  harness.dispose()
})
