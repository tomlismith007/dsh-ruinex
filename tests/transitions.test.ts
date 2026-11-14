import test from 'node:test'
import assert from 'node:assert/strict'
import { assertTransitions } from './support/transitions.ts'
import { recordingPort } from './support/port-double.ts'

test('the transition table checks every intermediate state', () => {
  type State = { status: 'idle' } | { status: 'open'; surface: string }
  type Event = { type: 'open'; surface: string } | { type: 'close' }
  const reduce = (state: State, event: Event): State => {
    if (event.type === 'open') return { status: 'open', surface: event.surface }
    return state.status === 'open' ? { status: 'idle' } : state
  }

  assertTransitions(reduce, [{
    name: 'open then close',
    from: { status: 'idle' },
    events: [{ type: 'open', surface: 'files' }, { type: 'close' }],
    expected: [{ status: 'open', surface: 'files' }, { status: 'idle' }],
  }])
})

test('two reducers share one transition-table contract', () => {
  type Mode = 'cold' | 'warm'
  const load = (state: Mode, event: 'load'): Mode => event === 'load' ? 'warm' : state
  assertTransitions(load, [
    { name: 'load', from: 'cold', events: ['load'], expected: ['warm'] },
    { name: 'load again', from: 'warm', events: ['load'], expected: ['warm'] },
  ])

  const toggle = (state: boolean, event: 'flip'): boolean => event === 'flip' ? !state : state
  assertTransitions(toggle, [
    { name: 'flip on', from: false, events: ['flip'], expected: [true] },
    { name: 'flip off', from: true, events: ['flip'], expected: [false] },
  ])

  assert.throws(() => assertTransitions(load, [{
    name: 'missing expected state',
    from: 'cold',
    events: ['load'],
    expected: [],
  }]), /every event needs one expected state/)
  assert.throws(() => assertTransitions(load, [{
    name: 'wrong intermediate state',
    from: 'cold',
    events: ['load'],
    expected: ['cold'],
  }]), /state after event 1/)
})

test('the port double keeps an in-memory implementation and records calls in order', async () => {
  const values = new Map<string, string>()
  const double = recordingPort({
    async write(key: string, value: string) {
      values.set(key, value)
    },
    async remove(key: string) {
      values.delete(key)
    },
  })

  await double.port.write('draft', 'hello')
  await double.port.remove('draft')

  assert.deepEqual(double.calls, [
    { method: 'write', args: ['draft', 'hello'] },
    { method: 'remove', args: ['draft'] },
  ])
  assert.equal(values.has('draft'), false)
  double.clear()
  assert.deepEqual(double.calls, [])
})
