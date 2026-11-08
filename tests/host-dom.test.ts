import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { hostSelectors } from '../src/client/compat/host-dom.ts'

/** A detached element carrying one CSS-module class, as the host renders it. */
function element(document: Document, className: string): HTMLElement {
  const node = document.createElement('div')
  node.className = className
  return node
}

test('the markdown selectors follow the host hash instead of pinning a build', () => {
  const document = new JSDOM('<!doctype html><html><body></body></html>').window.document
  const host = hostSelectors()

  const current = element(document, '_markdown_rve47_5')
  assert.equal(current.matches(host.markdownBody), true)

  // A future frontend rehash must still match: the selector carries no hash.
  const rehashed = element(document, '_markdown_future_42')
  assert.equal(rehashed.matches(host.markdownBody), true)

  // The compact variant belongs to reasoning/tool rows and keeps host styling.
  const compact = element(document, '_markdown_rve47_5')
  compact.setAttribute('data-markdown-variant', 'compact')
  assert.equal(compact.matches(host.markdownBody), false)

  // The trajectory payload/preview classes contain `_markdown` but not `_markdown_`.
  const preview = element(document, '_markdownPreview_rve47_1')
  assert.equal(preview.matches(host.markdownBody), false)

  assert.equal(element(document, '_fileMention_rve47_92').matches(host.markdownFileMention), true)
  assert.equal(element(document, '_linkIcon_rve47_101').matches(host.markdownLinkIcon), true)
})
