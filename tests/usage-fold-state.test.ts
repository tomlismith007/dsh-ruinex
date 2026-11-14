import test from 'node:test'
import assert from 'node:assert/strict'
import { assertTransitions } from './support/transitions.ts'
import { COLD_FOLD, foldOffset, reduceFoldState } from '../src/host/usage/fold-state.ts'
import type { FoldKey, FoldOffset } from '../src/host/usage/fold-state.ts'

const key = (revision: string, size: number | null): FoldKey => ({
  sessionId: 'session-1',
  revision,
  size,
})

const offset = (revision: string, size: number | null, consumed: number): FoldOffset => ({
  key: key(revision, size),
  consumed,
})

test('the fold state table rejects a changed revision and an out-of-range offset', () => {
  const first = offset('rev-1', 100, 5)
  const changed = offset('rev-2', 180, 4)
  const shrunk = offset('rev-1', 80, 0)

  assertTransitions(reduceFoldState, [
    {
      name: 'revision change refolds from the new key',
      from: COLD_FOLD,
      events: [
        { type: 'hydrate', offset: first },
        { type: 'inspect', key: key('rev-1', 100) },
        { type: 'inspect', key: key('rev-2', 180) },
        { type: 'refold', key: key('rev-2', 180), requestId: 7 },
        { type: 'settle', requestId: 7, offset: changed },
      ],
      expected: [
        { status: 'warm', offset: first },
        { status: 'warm', offset: first },
        { status: 'invalid', key: key('rev-2', 180), reason: 'revisionChanged' },
        { status: 'refolding', key: key('rev-2', 180), requestId: 7 },
        { status: 'settled', offset: changed },
      ],
    },
    {
      name: 'a same-revision shrink invalidates the old offset',
      from: { status: 'warm', offset: first },
      events: [
        { type: 'inspect', key: key('rev-1', 80) },
        { type: 'refold', key: key('rev-1', 80), requestId: 8 },
        { type: 'settle', requestId: 8, offset: shrunk },
      ],
      expected: [
        { status: 'invalid', key: key('rev-1', 80), reason: 'offsetOutOfRange' },
        { status: 'refolding', key: key('rev-1', 80), requestId: 8 },
        { status: 'settled', offset: shrunk },
      ],
    },
    {
      name: 'an unverified legacy size cannot carry its offset',
      from: { status: 'warm', offset: offset('rev-1', null, 5) },
      events: [{ type: 'inspect', key: key('rev-1', 100) }],
      expected: [
        { status: 'invalid', key: key('rev-1', 100), reason: 'offsetOutOfRange' },
      ],
    },
    {
      name: 'a runtime offset miss becomes invalid before the retry',
      from: { status: 'refolding', key: key('rev-1', 100), requestId: 9 },
      events: [
        { type: 'invalidate', key: key('rev-1', 100), reason: 'offsetOutOfRange' },
        { type: 'refold', key: key('rev-1', 100), requestId: 10 },
        { type: 'settle', requestId: 10, offset: first },
      ],
      expected: [
        { status: 'invalid', key: key('rev-1', 100), reason: 'offsetOutOfRange' },
        { status: 'refolding', key: key('rev-1', 100), requestId: 10 },
        { status: 'settled', offset: first },
      ],
    },
    {
      name: 'same-revision growth keeps the validated offset',
      from: { status: 'settled', offset: first },
      events: [{ type: 'inspect', key: key('rev-1', 140) }],
      expected: [{ status: 'settled', offset: first }],
    },
    {
      name: 'late replies and the abandoned request cannot settle',
      from: { status: 'refolding', key: key('rev-1', 100), requestId: 11 },
      events: [
        { type: 'settle', requestId: 12, offset: first },
        { type: 'settle', requestId: 11, offset: changed },
        { type: 'abandon', requestId: 12 },
        { type: 'abandon', requestId: 11 },
      ],
      expected: [
        { status: 'refolding', key: key('rev-1', 100), requestId: 11 },
        { status: 'refolding', key: key('rev-1', 100), requestId: 11 },
        { status: 'refolding', key: key('rev-1', 100), requestId: 11 },
        COLD_FOLD,
      ],
    },
  ])
})

test('the offset is reachable only from a state that carries it', () => {
  const first = offset('rev-1', 100, 5)
  assert.deepEqual(foldOffset({ status: 'warm', offset: first }), first)
  assert.deepEqual(foldOffset({ status: 'settled', offset: first }), first)
  assert.equal(foldOffset({ status: 'refolding', key: key('rev-1', 100), requestId: 1 }), null)
  assert.equal(foldOffset({ status: 'invalid', key: key('rev-1', 100), reason: 'revisionChanged' }), null)
})
