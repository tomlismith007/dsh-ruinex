import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { composerHostSurfacesFeature } from '../src/client/features/composer-host-surfaces/mount.ts'
import type { ComposerHostSurfacesPort } from '../src/client/contracts/composer-host-surfaces.ts'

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

test('host attachment rail and question card are annotated without owning their state', () => {
  const document = new JSDOM(
    '<!doctype html><html><head></head><body><div data-slot="conversation.input.attachments"><span id="attachment">file</span></div><section id="question" data-question-key="q1">question</section></body></html>',
  ).window.document
  const harness = createHarness()
  const attachment = document.querySelector<HTMLElement>('#attachment')
  const question = document.querySelector<HTMLElement>('#question')
  assert.ok(attachment)
  assert.ok(question)
  const surface: ComposerHostSurfacesPort = {
    attachments: () => [attachment],
    questionCards: () => [question],
    subscribe: () => () => {},
  }

  const dispose = activateTheme(harness.ctx, {
    document,
    features: [composerHostSurfacesFeature],
    host: { composerHostSurfaces: surface },
    logger: harness.logger,
  })

  assert.equal(attachment.getAttribute('data-dsc-attachment'), 'true')
  assert.equal(question.getAttribute('data-dsc-question-card'), 'true')
  assert.equal(attachment.textContent, 'file')
  assert.equal(question.textContent, 'question')
  assert.ok(document.querySelector('style[data-dsc-host-surfaces-style]'))

  dispose()
  assert.equal(attachment.hasAttribute('data-dsc-attachment'), false)
  assert.equal(question.hasAttribute('data-dsc-question-card'), false)
  assert.equal(document.querySelector('style[data-dsc-host-surfaces-style]'), null)
})

test('missing composer host surfaces leave the composer untouched', () => {
  const document = new JSDOM('<!doctype html><html><head></head><body></body></html>').window.document
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [composerHostSurfacesFeature],
    host: {},
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-attachment]'), null)
  assert.equal(document.querySelector('[data-dsc-question-card]'), null)
  harness.dispose()
})
