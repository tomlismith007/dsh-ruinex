import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import {
  answerFor,
  expandedModeOf,
  fitsFull,
  headerOf,
  phaseOf,
  pressDisclosure,
  rowsOf,
} from '../src/client/features/conversation-process/process-flat.ts'

function documentOf(markup: string): Document {
  return new JSDOM(`<!doctype html><html><body>${markup}</body></html>`, { url: 'http://localhost/' }).window.document
}

function groupOf(document: Document): Element {
  const group = document.querySelector('[data-step-process]')
  assert.ok(group)
  return group
}

test('the phase comes only from the shimmer the host writes while it works', () => {
  const running = groupOf(documentOf(
    '<div data-step-process><div><button data-process-activity><span data-shimmer></span></button></div></div>',
  ))
  const settled = groupOf(documentOf(
    '<div data-step-process><div><button data-process-activity><span></span></button></div></div>',
  ))
  assert.equal(phaseOf(headerOf(running)!), 'running')
  assert.equal(phaseOf(headerOf(settled)!), 'settled')
})

test('the expanded tier is the host attribute and nothing else', () => {
  const detailed = groupOf(documentOf('<div data-step-process data-group-expanded-mode="detailed"></div>'))
  const standard = groupOf(documentOf('<div data-step-process></div>'))
  assert.equal(expandedModeOf(detailed), true)
  assert.equal(expandedModeOf(standard), false)
})

test('a group without its own header button has no header', () => {
  assert.equal(headerOf(groupOf(documentOf('<div data-step-process><div></div></div>'))), null)
})

test('the counted rows skip hidden slots and non-row children', () => {
  const group = groupOf(documentOf(`
    <div data-step-process>
      <div data-step-process-content>
        <div data-chat-flow-kind="assistant-step" data-chat-group-part="reasoning"></div>
        <div data-chat-flow-kind="tool-call" hidden></div>
        <div data-chat-flow-kind="tool-call"></div>
        <span class="wrapper"></span>
      </div>
    </div>`))
  assert.deepEqual(rowsOf(group), [
    { kind: 'assistant-step', part: 'reasoning' },
    { kind: 'tool-call', part: null },
  ])
})

test('the note inside the group is never the round answer', () => {
  const document = documentOf(`
    <div data-chat-turn="t1">
      <div data-step-process data-chat-turn="t1">
        <div data-step-process-content>
          <div data-chat-flow-kind="assistant-step" data-chat-group-part="response"></div>
        </div>
      </div>
    </div>`)
  assert.equal(answerFor(groupOf(document)), false)
})

test('without an anchor, an outside row after the group answers the round and one before does not', () => {
  const after = documentOf(`
    <div data-step-process></div>
    <div data-chat-flow-kind="assistant-step"></div>`)
  assert.equal(answerFor(groupOf(after)), true)

  const before = documentOf(`
    <div data-chat-flow-kind="assistant-step"></div>
    <div data-step-process></div>`)
  assert.equal(answerFor(groupOf(before)), false)
})

test('a row from another turn is not this round answer', () => {
  const document = documentOf(`
    <div data-step-process data-chat-turn="t1"></div>
    <div data-chat-flow-kind="assistant-step" data-chat-turn="t2"></div>`)
  assert.equal(answerFor(groupOf(document)), false)
})

test('an anchored group settles from its turn even when the answer precedes it', () => {
  const document = documentOf(`
    <div data-chat-flow-kind="assistant-step" data-chat-turn="t1"></div>
    <div data-step-process data-chat-turn="t1"></div>
    <div data-chat-flow-kind="assistant-step" data-chat-turn="t2"></div>`)
  assert.equal(answerFor(groupOf(document)), true)
})

test('an anchored group is not answered by an unkeyed row from another turn', () => {
  const document = documentOf(`
    <div data-step-process data-chat-turn="t1"></div>
    <div data-chat-flow-kind="assistant-step"></div>`)
  assert.equal(answerFor(groupOf(document)), false)
})

test('without a turn key the answer is still scoped to what follows the group', () => {
  const withRow = documentOf(`
    <div data-step-process></div>
    <div data-chat-flow-kind="assistant-step"></div>`)
  assert.equal(answerFor(groupOf(withRow)), true)

  const withoutRow = documentOf('<div data-step-process></div>')
  assert.equal(answerFor(groupOf(withoutRow)), false)
})

test('a press skips a disabled button and a button already in the target state', () => {
  const document = documentOf(`
    <div data-step-process><div><button data-process-activity aria-expanded="false" disabled></button></div></div>
    <div data-step-process><div><button data-process-activity aria-expanded="true"></button></div></div>`)
  const [disabled, alreadyOpen] = [...document.querySelectorAll('button')]
  assert.ok(disabled)
  assert.ok(alreadyOpen)
  let clicks = 0
  for (const button of document.querySelectorAll('button')) {
    button.addEventListener('click', () => { clicks += 1 })
  }
  pressDisclosure(disabled as HTMLButtonElement, true)
  pressDisclosure(alreadyOpen as HTMLButtonElement, true)
  assert.equal(clicks, 0)
})

test('a press clicks the host button once, in the direction asked for', () => {
  const document = documentOf(
    '<div data-step-process><div><button data-process-activity aria-expanded="false"></button></div></div>',
  )
  const button = document.querySelector('button')
  assert.ok(button)
  let clicks = 0
  button.addEventListener('click', () => {
    clicks += 1
    button.setAttribute('aria-expanded', 'true')
  })
  pressDisclosure(button, true)
  assert.equal(clicks, 1)
  pressDisclosure(button, true)
  assert.equal(clicks, 1)
})

test('the full sentence fits when the room is unknown or wide enough', () => {
  assert.equal(fitsFull(300, 0), true)
  assert.equal(fitsFull(300, 400), true)
  assert.equal(fitsFull(400, 120), false)
})
