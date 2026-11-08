import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { browserEntryFeature } from '../src/client/features/browser-entry/mount.ts'
import type { BrowserEntryPort } from '../src/client/contracts/browser-entry.ts'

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

function createDocument() {
  return new JSDOM('<!doctype html><html><head></head><body><header data-slot="conversation.header"><span data-slot="conversation.session.header.utilities"></span><button id="native">Native</button></header></body></html>').window.document
}

test('browser entry opens the host browser kind and cleans up', () => {
  const document = createDocument()
  const harness = createHarness()
  let opened = 0
  const port: BrowserEntryPort = { available: true, open: () => { opened += 1 } }
  const dispose = activateTheme(harness.ctx, {
    document,
    features: [browserEntryFeature],
    host: { browserEntry: port },
    logger: harness.logger,
  })
  const entry = document.querySelector<HTMLButtonElement>('[data-dsc-browser-entry]')
  assert.ok(entry)
  assert.equal(entry.textContent, 'Browser')
  assert.ok(document.querySelector('#native'))
  entry.click()
  assert.equal(opened, 1)
  dispose()
  assert.equal(document.querySelector('[data-dsc-browser-entry]'), null)
  assert.ok(document.querySelector('#native'))
})

test('browser entry speaks Chinese when the document does', () => {
  const document = createDocument()
  document.documentElement.lang = 'zh-CN'
  const harness = createHarness()
  const port: BrowserEntryPort = { available: true, open() {} }
  const dispose = activateTheme(harness.ctx, {
    document,
    features: [browserEntryFeature],
    host: { browserEntry: port },
    logger: harness.logger,
  })
  const entry = document.querySelector<HTMLButtonElement>('[data-dsc-browser-entry]')
  assert.ok(entry)
  assert.equal(entry.textContent, '浏览器')
  assert.equal(entry.getAttribute('aria-label'), '打开浏览器')
  dispose()
})

test('absent browser kind renders no entry and leaves native actions', () => {
  const document = createDocument()
  const harness = createHarness()
  const port: BrowserEntryPort = { available: false, open() {} }
  activateTheme(harness.ctx, {
    document,
    features: [browserEntryFeature],
    host: { browserEntry: port },
    logger: harness.logger,
  })
  assert.equal(document.querySelector('[data-dsc-browser-entry]'), null)
  assert.ok(document.querySelector('#native'))
  harness.dispose()
})
