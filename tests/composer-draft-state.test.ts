import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import {
  EMPTY_DRAFT_SAVE,
  reduceDraft,
} from '../src/client/features/composer-memory/draft-state.ts'
import type {
  DraftEffect,
  DraftEvent,
  DraftRestore,
  DraftState,
} from '../src/client/features/composer-memory/draft-state.ts'
import { mountComposerMemory } from '../src/client/features/composer-memory/runtime.ts'
import type { DraftMemory, DraftStash } from '../src/client/features/composer-memory/store.ts'
import { recordingPort } from './support/port-double.ts'
import type { PortCall } from './support/port-double.ts'
import { assertTransitions } from './support/transitions.ts'

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

const stash: DraftStash = {
  sessionId: 'session-a',
  text: 'remembered draft',
  files: [],
  updatedAt: 1_000,
}

const base = {
  sessionId: 'session-a',
  generation: 3,
  stash,
  touched: false,
  save: EMPTY_DRAFT_SAVE,
} as const

const offering: DraftState = { ...base, status: 'offering' }
const saveEntry = {
  revision: 1,
  stash,
  signature: 'draft-signature',
}
const saving: DraftState = {
  ...base,
  status: 'saving',
  touched: true,
  save: { ...EMPTY_DRAFT_SAVE, revision: 1, inFlight: saveEntry },
}
const restore: DraftRestore = {
  token: 5,
  generation: 3,
  sessionId: 'session-a',
  offer: { kind: 'full', source: stash },
  phase: 'text',
  keepText: true,
}
const restoring: DraftState = {
  ...base,
  status: 'restoring',
  touched: true,
  offer: { kind: 'full', source: stash },
  restore,
}

const reduceState = (state: DraftState, event: DraftEvent): DraftState => reduceDraft(state, event).state

function storeMutations(calls: readonly PortCall[]): string[] {
  return calls
    .filter(call => call.method === 'write' || call.method === 'remove')
    .map(call => call.method)
}

function createStore(initial: DraftStash, writeGate?: Promise<void>) {
  const rows = new Map([[initial.sessionId, initial]])
  const recorded = recordingPort<DraftMemory>({
    read: async (sessionId) => rows.get(sessionId),
    write: async (value) => {
      if (writeGate !== undefined) await writeGate
      rows.set(value.sessionId, value)
    },
    remove: async (sessionId) => {
      rows.delete(sessionId)
    },
    latest: async () => initial,
    clear: async () => rows.clear(),
    prune: async () => {},
  })
  return { memory: recorded.port, calls: recorded.calls, rows }
}

function heroDocument(sessionId = 'session-a') {
  const dom = new JSDOM(
    `<!doctype html><html lang="en"><head></head><body>
      <div data-phase="hero">
        <div data-conversation-session="${sessionId}">
          <div data-composer-card>
            <div data-composer-input contenteditable="true" role="textbox"></div>
            <input type="file" multiple hidden>
          </div>
        </div>
      </div>
    </body></html>`,
    { url: 'http://localhost/' },
  )
  const document = dom.window.document
  const editor = document.querySelector<HTMLElement>('[data-composer-input]')
  assert.ok(editor)
  return { dom, document, editor }
}

test('close during save never emits a delete', () => {
  const event: DraftEvent = {
    type: 'teardownRequested',
    sessionId: 'session-a',
    generation: 3,
    snapshot: { text: 'new text typed while saving', files: [] },
    signature: 'newer-signature',
    token: 19,
  }
  const closingState: DraftState = {
    ...saving,
    closing: {
      snapshot: event.snapshot,
      signature: event.signature,
      token: event.token,
    },
  }
  assertTransitions(reduceState, [{
    name: 'close during save only records the latest snapshot',
    from: saving,
    events: [event],
    expected: [closingState],
  }])
  const transition = reduceDraft(saving, event)
  assert.equal(transition.effects.some(effect => effect.type === 'remove'), false)
  assert.deepEqual(transition.state.closing, closingState.closing)
})

test('save during restore is ignored by the transition table', () => {
  const changed: DraftEvent = {
    type: 'changed',
    sessionId: 'session-a',
    generation: 3,
    snapshot: { text: 'typed during restore', files: [] },
    signature: 'typed-signature',
    updatedAt: 2_000,
  }
  const due: DraftEvent = { type: 'saveDue', sessionId: 'session-a', generation: 3 }
  assertTransitions(reduceState, [{
    name: 'save arrives while restore owns the session',
    from: restoring,
    events: [changed, due],
    expected: [restoring, restoring],
  }])
  assert.deepEqual(reduceDraft(restoring, changed).effects, [])
  assert.deepEqual(reduceDraft(restoring, due).effects, [])
})

test('a newer close snapshot is written after the in-flight save settles', () => {
  const closing = reduceDraft(saving, {
    type: 'teardownRequested',
    sessionId: 'session-a',
    generation: 3,
    snapshot: { text: 'new text typed while saving', files: [] },
    signature: 'newer-signature',
    token: 19,
  })
  const settled = reduceDraft(closing.state, {
    type: 'saveFinished',
    sessionId: 'session-a',
    generation: 3,
    revision: 1,
    success: true,
    stash,
    signature: 'draft-signature',
    updatedAt: 2_000,
  })
  assert.equal(settled.effects.some(effect => effect.type === 'remove'), false)
  assert.deepEqual(settled.effects.map(effect => effect.type), ['write'])
  const write = settled.effects[0]
  assert.equal(write?.type === 'write' && write.purpose, 'teardown')
  assert.equal(write?.type === 'write' && write.stash.text, 'new text typed while saving')
})

test('a restore result from another live session is dropped by the table', () => {
  const transition = reduceDraft(restoring, {
    type: 'restoreTextFinished',
    token: 5,
    generation: 3,
    liveSessionId: 'session-b',
    applied: true,
  })
  assert.equal(transition.state.status, 'offering')
  assert.equal(transition.state.touched, true)
  assert.equal(transition.state.offer, undefined)
  assert.equal(transition.effects.some(effect => effect.type === 'applyFiles'), false)
})

test('closing an untouched session enters discarding before its delete', () => {
  const transition = reduceDraft(offering, {
    type: 'teardownRequested',
    sessionId: 'session-a',
    generation: 3,
    snapshot: { text: '', files: [] },
    signature: 'empty',
    token: 23,
  })
  const effects: readonly DraftEffect[] = transition.effects
  assert.equal(transition.state.status, 'discarding')
  assert.deepEqual(effects.map(effect => effect.type), ['remove'])
  assert.equal(effects[0]?.type === 'remove' && effects[0].reason, 'teardown')
})

test('closing during an in-flight write records no store removal', async () => {
  let releaseWrite = (): void => {}
  const writeGate = new Promise<void>(resolve => {
    releaseWrite = resolve
  })
  const { document, editor } = heroDocument()
  const { memory, calls } = createStore({ ...stash, sessionId: 'session-a', text: '' }, writeGate)
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(160)

  editor.textContent = 'in-flight draft'
  editor.dispatchEvent(new document.defaultView!.Event('input', { bubbles: true }))
  await wait(320)
  assert.deepEqual(storeMutations(calls), ['write'])

  dispose()
  await wait(40)
  assert.deepEqual(storeMutations(calls), ['write'])

  releaseWrite()
  await wait(40)
  assert.deepEqual(storeMutations(calls), ['write'])
})

test('typing while a restore is replaying does not start a save', async () => {
  const { document, editor } = heroDocument()
  const { memory, calls } = createStore(stash)
  document.execCommand = (() => true) as Document['execCommand']
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)

  const restore = document.querySelector<HTMLButtonElement>('[data-dsc-draft-action="restore"]')
  assert.ok(restore)
  restore.click()
  await wait(20)

  editor.textContent = 'typed during restore'
  editor.dispatchEvent(new document.defaultView!.Event('input', { bubbles: true }))
  await wait(320)

  assert.deepEqual(storeMutations(calls), [])
  dispose()
})
