import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { mountCodeCopyState } from '../src/client/features/conversation/code-copy-state.ts'

const settle = () => new Promise<void>(resolve => setTimeout(resolve, 0))

function fixture() {
  const dom = new JSDOM(`<!doctype html><html><body>
    <div class="md-code-block">
      <div data-code-block-banner><button type="button">复制</button></div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const button = document.querySelector('button')
  assert.ok(button)
  return { dom, document, button }
}

test('a click alone leaves the button unmarked', async () => {
  const { document, button } = fixture()
  const dispose = mountCodeCopyState(document)
  button.click()
  await settle()
  assert.equal(button.hasAttribute('data-dsc-copied'), false)
  dispose()
})

test('the copied label paints the mark and the revert clears it', async () => {
  const { document, button } = fixture()
  const dispose = mountCodeCopyState(document)
  button.click()
  button.textContent = '已复制'
  await settle()
  assert.equal(button.getAttribute('data-dsc-copied'), '')
  button.textContent = '复制'
  await settle()
  assert.equal(button.hasAttribute('data-dsc-copied'), false)
  dispose()
})

test('a locale-neutral change is enough; the label is never hard-coded', async () => {
  const { document, button } = fixture()
  button.textContent = 'Copy'
  const dispose = mountCodeCopyState(document)
  button.click()
  button.textContent = 'Copied'
  await settle()
  assert.equal(button.hasAttribute('data-dsc-copied'), true)
  dispose()
})

test('dispose stops watching and drops the mark', async () => {
  const { document, button } = fixture()
  const dispose = mountCodeCopyState(document)
  button.click()
  button.textContent = '已复制'
  await settle()
  assert.equal(button.hasAttribute('data-dsc-copied'), true)
  dispose()
  assert.equal(button.hasAttribute('data-dsc-copied'), false)
  button.textContent = '已复制'
  await settle()
  assert.equal(button.hasAttribute('data-dsc-copied'), false)
})
