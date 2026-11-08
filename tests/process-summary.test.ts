import test from 'node:test'
import assert from 'node:assert/strict'
import {
  compactSentence,
  countProcessRows,
  isSilent,
  summarySentence,
} from '../src/client/features/conversation-process/process-summary.ts'

const row = (kind: string | null, part: string | null = null) => ({ kind, part })

test('a group separates thoughts, output, calls and everything else', () => {
  assert.deepEqual(
    countProcessRows([
      row('assistant-step', 'reasoning'),
      row('assistant-step'),
      row('tool-call'),
      row('turn-process'),
      row('assistant-step', 'reasoning'),
    ]),
    { thinking: 2, output: 1, tool: 1, record: 1 },
  )
})

test('the intermediate note counts as output, not as a record', () => {
  assert.deepEqual(countProcessRows([row('assistant-step', 'response')]), {
    thinking: 0,
    output: 1,
    tool: 0,
    record: 0,
  })
})

test('the full sentence carries only the figures that are not zero, in reading order', () => {
  assert.equal(
    summarySentence({ thinking: 2, output: 0, tool: 1, record: 0 }),
    '执行 2 次思考，调用 1 次工具',
  )
  assert.equal(
    summarySentence({ thinking: 0, output: 3, tool: 0, record: 2 }),
    '输出 3 段文字，记录 2 条',
  )
})

test('the compact form abbreviates the same figures', () => {
  assert.equal(
    compactSentence({ thinking: 2, output: 1, tool: 1, record: 0 }),
    '思考×2 · 输出×1 · 工具×1',
  )
})

test('an empty group has no sentence and no figures', () => {
  const counts = countProcessRows([])
  assert.equal(isSilent(counts), true)
  assert.equal(summarySentence(counts), '')
  assert.equal(compactSentence(counts), '')
})
