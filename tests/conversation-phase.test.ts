import test from 'node:test'
import assert from 'node:assert/strict'
import {
  phaseWantsOpen,
  processPhase,
  thoughtPhase,
} from '../src/client/features/conversation-process/phase.ts'

test('process and thought carriers resolve to one phase vocabulary', () => {
  const cases = [
    { name: 'process running', phase: processPhase(true), expected: 'running' },
    { name: 'process settled', phase: processPhase(false), expected: 'settled' },
    { name: 'thought running', phase: thoughtPhase('running'), expected: 'running' },
    { name: 'thought settled', phase: thoughtPhase('ok'), expected: 'settled' },
    { name: 'thought failed', phase: thoughtPhase('error'), expected: 'settled' },
    { name: 'thought absent', phase: thoughtPhase(null), expected: 'unknown' },
    { name: 'thought unrecognized', phase: thoughtPhase('paused'), expected: 'unknown' },
  ] as const

  for (const entry of cases) assert.equal(entry.phase, entry.expected, entry.name)
  assert.equal(phaseWantsOpen('running'), true)
  assert.equal(phaseWantsOpen('settled'), false)
  assert.equal(phaseWantsOpen('unknown'), false)
})
