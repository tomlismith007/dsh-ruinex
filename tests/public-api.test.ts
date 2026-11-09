import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { BASE_FEATURES, FEATURES, VISUAL_FEATURES, activateTheme } from '../src/client/public.ts'

function createDocument() {
  return new JSDOM('<!doctype html><html><head></head><body><main id="host"></main></body></html>', {
    url: 'http://localhost/',
  }).window.document
}

test('the public entry exposes every feature exactly once', () => {
  const ids = FEATURES.map(feature => feature.id)
  assert.equal(FEATURES.length, BASE_FEATURES.length + VISUAL_FEATURES.length)
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(ids.includes('base-tokens'))
  assert.ok(ids.includes('sidebar-search'))
})

test('a single feature activates without the plugin entry and releases its markers', () => {
  const document = createDocument()
  const feature = BASE_FEATURES.find(candidate => candidate.id === 'base-tokens')
  assert.ok(feature)

  const detach = activateTheme({ effect() {} }, { document, features: [feature] })

  assert.ok(document.querySelector('style[data-dsc-base-tokens]'))
  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')
  assert.equal(document.body.getAttribute('data-dsc-theme'), 'true')

  detach()

  assert.equal(document.querySelector('style[data-dsc-base-tokens]'), null)
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
  assert.equal(document.body.hasAttribute('data-dsc-theme'), false)
})
