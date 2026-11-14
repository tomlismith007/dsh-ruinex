import test from 'node:test'
import { reduceBrowserActionState, type BrowserActionEvent, type BrowserActionState } from '../src/client/features/right-panel/browser-action-state.ts'
import { assertTransitions } from './support/transitions.ts'

const idle: BrowserActionState = { phase: 'idle', attempt: 0 }
const waiting = (action: 'newTab' | 'back' | 'forward' | 'reload', attempt: number): BrowserActionState => ({ phase: 'waiting', action, attempt })
const unavailable = (action: 'newTab' | 'back' | 'forward' | 'reload', reason: 'noPort' | 'refused', attempt: number): BrowserActionState => ({ phase: 'unavailable', action, reason, attempt })

test('browser waiting is owned by the action that started it', () => {
  assertTransitions<BrowserActionState, BrowserActionEvent>(reduceBrowserActionState, [
    {
      name: 'new tab waits for its operation',
      from: idle,
      events: [
        { type: 'started', action: 'newTab', attempt: 1 },
        { type: 'completed', attempt: 1 },
      ],
      expected: [waiting('newTab', 1), { phase: 'idle', attempt: 1 }],
    },
    {
      name: 'navigation waits for completion, not the host busy attribute',
      from: idle,
      events: [
        { type: 'started', action: 'reload', attempt: 2 },
        { type: 'completed', attempt: 2 },
      ],
      expected: [waiting('reload', 2), { phase: 'idle', attempt: 2 }],
    },
    {
      name: 'a refused operation is visible',
      from: idle,
      events: [
        { type: 'started', action: 'back', attempt: 3 },
        { type: 'failed', attempt: 3, reason: 'refused' },
      ],
      expected: [waiting('back', 3), unavailable('back', 'refused', 3)],
    },
    {
      name: 'a missing port is visible',
      from: idle,
      events: [{ type: 'failed', attempt: 4, reason: 'noPort', action: 'newTab' }],
      expected: [unavailable('newTab', 'noPort', 4)],
    },
  ])
})

test('a stale browser operation cannot clear or fail a newer one', () => {
  assertTransitions<BrowserActionState, BrowserActionEvent>(reduceBrowserActionState, [
    {
      name: 'an earlier completion is dropped',
      from: waiting('reload', 5),
      events: [
        { type: 'started', action: 'back', attempt: 6 },
        { type: 'completed', attempt: 5 },
        { type: 'failed', attempt: 5, reason: 'refused' },
        { type: 'completed', attempt: 6 },
      ],
      expected: [waiting('back', 6), waiting('back', 6), waiting('back', 6), { phase: 'idle', attempt: 6 }],
    },
    {
      name: 'the next action replaces unavailable',
      from: unavailable('newTab', 'noPort', 4),
      events: [{ type: 'started', action: 'newTab', attempt: 7 }],
      expected: [waiting('newTab', 7)],
    },
  ])
})

test('a late failure cannot reopen unavailable after a newer attempt completed', () => {
  assertTransitions<BrowserActionState, BrowserActionEvent>(reduceBrowserActionState, [{
    name: 'the completed attempt wins over an older failure',
    from: waiting('reload', 8),
    events: [
      { type: 'started', action: 'back', attempt: 9 },
      { type: 'completed', attempt: 9 },
      { type: 'failed', attempt: 8, reason: 'refused', action: 'reload' },
    ],
    expected: [
      waiting('back', 9),
      { phase: 'idle', attempt: 9 },
      { phase: 'idle', attempt: 9 },
    ],
  }])
})
