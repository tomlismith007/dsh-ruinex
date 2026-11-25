import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import {
  mountRowSkip,
  ROW_SKIP_ATTRIBUTE,
  ROW_SKIP_LENGTH_PROPERTY,
  WIDTH_SETTLE_MS,
} from '../src/client/features/conversation/row-skip.ts'
import { createRowHeightCache, rowHeightKey } from '../src/client/features/conversation/row-heights.ts'
import transcriptCss from '../src/client/features/conversation/transcript.css'

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** A page whose rows report a height that shrinks with the column, like wrapped text. */
function page(width = 900) {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <div data-conversation-scroll>
      <div data-chat-flow-kind="assistant-step" data-chat-node-key="n1" data-chat-flow-key="k1"
        data-turn-process-member data-height="120" id="member"></div>
      <div data-chat-flow-kind="assistant-step" data-chat-node-key="n2" data-chat-flow-key="k2"
        data-height="80" id="answer"></div>
      <div data-chat-flow-kind="user" data-chat-node-key="n3" data-chat-flow-key="k3"
        data-height="60" id="user"></div>
      <div data-chat-flow-kind="tool-call" data-chat-node-key="n4" data-chat-flow-key="k4"
        data-height="70" id="streaming"><span data-streaming="true"></span></div>
      <div data-chat-flow-kind="tool-call" data-chat-node-key="n5" data-chat-flow-key="k5"
        data-height="90" id="plain"></div>
      <div data-chat-flow-kind="tool-call" data-chat-node-key="n6" data-chat-flow-key="k6"
        data-height="50" id="tooltip"><span role="tooltip">tip</span></div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const scroller = document.querySelector<HTMLElement>('[data-conversation-scroll]')
  assert.ok(scroller)
  const sheet = { width }
  Object.defineProperty(scroller, 'clientWidth', { get: () => sheet.width, configurable: true })
  dom.window.requestAnimationFrame = callback => dom.window.setTimeout(() => callback(Date.now()), 0)
  dom.window.cancelAnimationFrame = handle => dom.window.clearTimeout(handle)
  dom.window.Element.prototype.getBoundingClientRect = function (this: Element) {
    const base = Number((this as HTMLElement).dataset?.height ?? '100')
    const height = (base * sheet.width) / 900
    return {
      height,
      width: 0,
      top: 0,
      left: 0,
      right: 0,
      bottom: height,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect
  }
  return { dom, document, scroller, sheet }
}

const row = (document: Document, id: string) => {
  const element = document.querySelector<HTMLElement>(`#${id}`)
  assert.ok(element, `row ${id} exists`)
  return element
}

const marked = (element: HTMLElement) => element.hasAttribute(ROW_SKIP_ATTRIBUTE)
const lengthOf = (element: HTMLElement) => element.style.getPropertyValue(ROW_SKIP_LENGTH_PROPERTY)

test('a row is skipped only after a real layout, and the rows the host measures stay', async () => {
  const { document } = page()
  const dispose = mountRowSkip(document, () => {})

  // The first collect happens before any layout; two frames later the rows with
  // a real height carry the mark.
  await delay(40)
  assert.equal(marked(row(document, 'member')), true, 'a process-group row is skipped')
  assert.equal(lengthOf(row(document, 'member')), 'auto 120px')
  assert.equal(marked(row(document, 'plain')), true)
  assert.equal(marked(row(document, 'answer')), false, 'the round answer is host-measured')
  assert.equal(marked(row(document, 'user')), false, 'a user row is host-measured')
  assert.equal(marked(row(document, 'streaming')), false, 'a streaming row keeps its layout')
  assert.equal(marked(row(document, 'tooltip')), false, 'a row holding a tooltip is never clipped')

  dispose()
})

test('a row is marked once its tooltip leaves', async () => {
  const { document } = page()
  const dispose = mountRowSkip(document, () => {})
  await delay(40)
  const target = row(document, 'tooltip')
  assert.equal(marked(target), false)

  target.querySelector('[role="tooltip"]')?.remove()
  await delay(40)
  assert.equal(marked(target), true)

  dispose()
})

test('a streaming row is marked once the host stops writing it', async () => {
  const { document } = page()
  const dispose = mountRowSkip(document, () => {})
  await delay(40)
  const target = row(document, 'streaming')
  const writing = target.querySelector<HTMLElement>('[data-streaming]')
  assert.ok(writing)
  assert.equal(marked(target), false)

  writing.removeAttribute('data-streaming')
  await delay(40)
  assert.equal(marked(target), true, 'the settled row is measured and skipped')
  assert.equal(lengthOf(target), 'auto 70px')

  // A new stream takes the mark off again: the row's height is moving.
  writing.setAttribute('data-streaming', 'true')
  await delay(30)
  assert.equal(marked(target), false)

  dispose()
})

test('a hidden row loses its mark and waits for the flip that shows it', async () => {
  const { document, scroller } = page()
  const holder = document.createElement('div')
  holder.innerHTML = '<div data-chat-flow-kind="tool-call" data-chat-node-key="h1" data-chat-flow-key="kh" data-height="90" id="held"></div>'
  scroller.append(holder)
  const dispose = mountRowSkip(document, () => {})
  await delay(40)
  const target = row(document, 'held')
  assert.equal(marked(target), true)

  holder.setAttribute('hidden', '')
  await delay(30)
  assert.equal(marked(target), false, 'a row under a hidden element keeps its layout')

  holder.removeAttribute('hidden')
  await delay(40)
  assert.equal(marked(target), true, 'the shown row is measured and marked again')

  dispose()
})

test('a moving column keeps the marks; the relay waits for the width to settle', async () => {
  const { dom, document, sheet } = page()
  const dispose = mountRowSkip(document, () => {})
  await delay(40)
  const target = row(document, 'member')
  assert.equal(lengthOf(target), 'auto 120px')

  sheet.width = 700
  dom.window.dispatchEvent(new dom.window.Event('resize'))
  await delay(20)
  assert.equal(marked(target), true, 'the mark stays while the column moves')
  assert.equal(lengthOf(target), 'auto 120px', 'the transcript keeps its last settled heights')

  await delay(WIDTH_SETTLE_MS + 80)
  assert.equal(marked(target), true, 'the settled rows are skipped again')
  assert.equal(lengthOf(target), 'auto 93.3px', 'the row stands at the height it has at the new width')

  dispose()
})

test('a row mounted again carries the height it had, before its first layout', async () => {
  const { document, scroller } = page()
  const dispose = mountRowSkip(document, () => {})
  await delay(40)
  const first = row(document, 'plain')
  assert.equal(lengthOf(first), 'auto 90px')

  first.remove()
  const again = document.createElement('div')
  again.setAttribute('data-chat-flow-kind', 'tool-call')
  again.setAttribute('data-chat-node-key', 'n5')
  again.setAttribute('data-chat-flow-key', 'k5')
  again.dataset.height = '90'
  again.id = 'again'
  scroller.append(again)

  await delay(10)
  assert.equal(marked(again), true, 'the cached height marks the row on arrival')
  assert.equal(lengthOf(again), 'auto 90px')

  dispose()
})

test('the teardown restores the inline length and drops every mark', async () => {
  const { document } = page()
  const dispose = mountRowSkip(document, () => {})
  await delay(40)
  const member = row(document, 'member')
  const plain = row(document, 'plain')
  assert.equal(marked(member), true)
  assert.equal(marked(plain), true)

  dispose()
  assert.equal(marked(member), false)
  assert.equal(marked(plain), false)
  assert.equal(lengthOf(member), '')
  assert.equal(lengthOf(plain), '')
})

test('a row height is keyed by its message and its part', () => {
  const dom = new JSDOM('<div data-chat-flow-kind="assistant-step" data-chat-node-key="n1" data-chat-group-part="reasoning"></div>')
  const row = dom.window.document.querySelector('div')
  assert.ok(row)
  assert.equal(rowHeightKey(row), 'n1|assistant-step|reasoning')

  row.removeAttribute('data-chat-node-key')
  row.setAttribute('data-chat-flow-key', 'k1')
  assert.equal(rowHeightKey(row), 'k1|assistant-step|reasoning')

  row.removeAttribute('data-chat-flow-key')
  assert.equal(rowHeightKey(row), null)
})

test('the height cache keeps the most recently touched rows', () => {
  const heights = createRowHeightCache(2)
  heights.set('a', 10)
  heights.set('b', 20)
  heights.set('c', 30)
  assert.equal(heights.size, 2)
  assert.equal(heights.get('a'), undefined, 'the oldest entry leaves first')
  assert.equal(heights.get('b'), 20)
  heights.get('b')
  heights.set('d', 40)
  assert.equal(heights.get('c'), undefined, 'a touched row survives the next eviction')
  assert.equal(heights.get('b'), 20)
  heights.set('bad', Number.NaN)
  heights.set('zero', 0)
  assert.equal(heights.size, 2)
  heights.clear()
  assert.equal(heights.size, 0)
})

test('the transcript sheet skips only a marked row', () => {
  assert.match(transcriptCss, /\[data-chat-flow-kind\]\[data-dsc-row-skip\]/u)
  assert.match(transcriptCss, /content-visibility:\s*auto/u)
  assert.match(transcriptCss, /contain-intrinsic-size:\s*auto 240px/u)
  assert.doesNotMatch(transcriptCss, /\[data-chat-flow-key\]\s*\{/u)
})
