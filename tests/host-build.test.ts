import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { apply } from '../src/client/index.ts'
import { detectHostBuild } from '../src/client/compat/host-build.ts'
import { hostPrefixBuild } from '../src/client/compat/host-prefixes.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'

function createDocument(frameClass?: string, platform = 'win32') {
  const frame = frameClass === undefined ? '' : `<div data-slot="root"><div class="${frameClass}"></div></div>`
  const document = new JSDOM(`<!doctype html><html><head></head><body>${frame}</body></html>`, {
    url: 'http://localhost/',
  }).window.document
  document.documentElement.dataset.platform = platform
  return document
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

test('a recognized macOS build is reported as best-effort', () => {
  const document = createDocument('PIRFFq_frame', 'darwin')
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  assert.equal(document.body.getAttribute('data-dsc-host-build'), 'identified')
  assert.equal(document.body.getAttribute('data-dsc-host-support'), 'best-effort')
  assert.equal(detectHostBuild(document).filesNavigator, false)
  assert.equal(document.querySelector('[data-dsc-host-diagnostic]'), null)
  harness.dispose()
})

test('a recognized Windows 0.2.2-rc.1 build is reported as supported', () => {
  const document = createDocument('mP3x-q_frame')
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  assert.equal(document.body.getAttribute('data-dsc-host-build'), 'identified')
  assert.equal(document.body.getAttribute('data-dsc-host-support'), 'supported')
  assert.equal(detectHostBuild(document).buildId, 'dsh-0.2.2-rc.1-win32')
  assert.equal(detectHostBuild(document).filesNavigator, true)
  assert.equal(hostPrefixBuild(document), 'windows')
  assert.equal(document.querySelector('[data-dsc-host-diagnostic]'), null)
  assert.ok(document.querySelector('style[data-dsc-theme-tokens]'))

  harness.dispose()
  assert.equal(document.body.hasAttribute('data-dsc-host-build'), false)
  assert.equal(document.body.hasAttribute('data-dsc-host-support'), false)
})

test('an unrecognized build degrades to unknown with a diagnostic and keeps tokens', () => {
  const document = createDocument('mystery_frame')
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  assert.equal(document.body.getAttribute('data-dsc-host-build'), 'unknown')
  assert.equal(document.body.getAttribute('data-dsc-host-support'), 'unknown')
  assert.ok(document.querySelector('[data-dsc-host-diagnostic]'))
  assert.ok(document.querySelector('style[data-dsc-theme-tokens]'))

  harness.dispose()
  assert.equal(document.querySelector('[data-dsc-host-diagnostic]'), null)
  assert.equal(document.body.hasAttribute('data-dsc-host-build'), false)
})

test('a missing frame starts pending and re-probes once the frame appears', async () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })
  assert.equal(document.body.getAttribute('data-dsc-host-build'), 'pending')
  assert.equal(document.querySelector('[data-dsc-host-diagnostic]'), null)

  const root = document.createElement('div')
  root.setAttribute('data-slot', 'root')
  const frame = document.createElement('div')
  frame.className = 'mP3x-q_frame'
  root.append(frame)
  document.body.append(root)
  await new Promise(resolve => setTimeout(resolve, 25))

  assert.equal(document.body.getAttribute('data-dsc-host-build'), 'identified')
  assert.equal(document.body.getAttribute('data-dsc-host-support'), 'supported')
  harness.dispose()
})
