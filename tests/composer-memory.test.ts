import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { DRAFT_MEMORY_CLEARED_EVENT } from '../src/shared/constants.ts'
import { clearDraftMemory, readDraftMemorySummary } from '../src/client/core/draft-memory.ts'
import { mountComposerMemory } from '../src/client/features/composer-memory/runtime.ts'
import { normalizeStash, openDraftMemory, prunePlan, stashIsEmpty, DRAFT_MAX_ENTRIES, DRAFT_MAX_FILES, DRAFT_TTL_MS } from '../src/client/features/composer-memory/store.ts'
import type { DraftFile, DraftMemory, DraftStash } from '../src/client/features/composer-memory/store.ts'
import { recordingPort } from './support/port-double.ts'
import type { PortCall } from './support/port-double.ts'

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

function draftFile(name: string, size = 4, lastModified = 1): DraftFile {
  return {
    name,
    type: 'text/plain',
    lastModified,
    size,
    blob: new Blob(['test']),
  }
}

function stashOf(sessionId: string, text: string, files: readonly DraftFile[] = [], updatedAt = Date.now()): DraftStash {
  return { sessionId, text, files, updatedAt }
}

function createStore(
  initial: { stash?: DraftStash; latest?: DraftStash } = {},
  options: { readonly writeGate?: Promise<void> } = {},
) {
  const data = new Map<string, DraftStash>()
  if (initial.stash !== undefined) data.set(initial.stash.sessionId, initial.stash)
  if (initial.latest !== undefined) data.set(initial.latest.sessionId, initial.latest)
  const writes: DraftStash[] = []
  const removed: string[] = []
  const recorded = recordingPort<DraftMemory>({
    read: async (sessionId) => data.get(sessionId),
    write: async (stash) => {
      writes.push(stash)
      if (options.writeGate !== undefined) await options.writeGate
      data.set(stash.sessionId, stash)
    },
    remove: async (sessionId) => {
      removed.push(sessionId)
      data.delete(sessionId)
    },
    latest: async () => {
      if (initial.latest !== undefined) return initial.latest
      const values = [...data.values()].sort((left, right) => right.updatedAt - left.updatedAt)
      return values[0]
    },
    clear: async () => {
      data.clear()
    },
    prune: async () => {},
  })
  return { memory: recorded.port, calls: recorded.calls, writes, removed, data }
}

function storeMutations(calls: readonly PortCall[]): string[] {
  return calls
    .filter(call => call.method === 'write' || call.method === 'remove')
    .map(call => call.method)
}

function writtenSessions(calls: readonly PortCall[]): string[] {
  return calls
    .filter(call => call.method === 'write')
    .map(call => (call.args[0] as DraftStash).sessionId)
}

function heroDocument(sessionId = 'session-test') {
  const dom = new JSDOM(
    `<!doctype html><html lang="en"><head></head><body>
      <div data-phase="hero" id="phase-root">
        <div data-conversation-session="${sessionId}" id="session-body">
          <div data-composer-seat>
            <div id="input-bar">
              <div data-composer-card>
                <div data-input-scroll>
                  <div data-composer-input contenteditable="true" role="textbox"></div>
                </div>
                <div><input type="file" multiple hidden></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </body></html>`,
    { url: 'http://localhost/' },
  )
  const document = dom.window.document
  const root = document.querySelector<HTMLElement>('[data-phase="hero"]')
  const editor = document.querySelector<HTMLElement>('[data-composer-input]')
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')
  const card = document.querySelector<HTMLElement>('[data-composer-card]')
  assert.ok(root !== null && editor !== null && input !== null && card !== null)
  return { dom, document, root, editor, input, card }
}

function installFileTransfer(dom: JSDOM): void {
  class TestDataTransfer {
    readonly files: File[] = []
    readonly items = {
      add: (file: File) => {
        this.files.push(file)
      },
    }
  }
  Object.defineProperty(dom.window, 'DataTransfer', {
    configurable: true,
    value: TestDataTransfer,
  })
}

function trackInputFiles(input: HTMLInputElement): File[] {
  const files: File[] = []
  Object.defineProperty(input, 'files', {
    configurable: true,
    get: () => files,
    set: (value: FileList) => {
      files.splice(0, files.length, ...Array.from(value))
    },
  })
  return files
}

test('typed text is snapshotted under the hero session id', async () => {
  const { dom, document, editor } = heroDocument()
  const { memory, writes } = createStore()
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(160)

  editor.textContent = 'hello draft'
  editor.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  await wait(360)

  assert.equal(writes.length, 1)
  assert.equal(writes[0]?.sessionId, 'session-test')
  assert.equal(writes[0]?.text, 'hello draft')
  dispose()
})

test('pasted files are snapshotted synchronously', async () => {
  const { dom, document, editor } = heroDocument()
  const { memory, writes } = createStore()
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(160)

  const file = new dom.window.File(['abc'], 'notes.txt', { type: 'text/plain' })
  const event = new dom.window.Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { files: [file] } })
  editor.dispatchEvent(event)
  await wait(360)

  assert.equal(writes.length, 1)
  assert.equal(writes[0]?.files.length, 1)
  assert.equal(writes[0]?.files[0]?.name, 'notes.txt')
  dispose()
})

test('pointerdown does not rewrite an unchanged draft', async () => {
  const { dom, document, editor } = heroDocument()
  const { memory, writes } = createStore()
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(160)

  editor.textContent = 'stable draft'
  editor.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  await wait(360)
  assert.equal(writes.length, 1)

  document.body.dispatchEvent(new dom.window.Event('pointerdown', { bubbles: true }))
  await wait(80)
  assert.equal(writes.length, 1)
  dispose()
})

test('a removed attachment is not resurrected by the next snapshot', async () => {
  const { dom, document, input } = heroDocument()
  const { memory, writes, data } = createStore()
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(160)

  const first = new dom.window.File(['a'], 'first.txt', { type: 'text/plain' })
  const second = new dom.window.File(['b'], 'second.txt', { type: 'text/plain' })
  const third = new dom.window.File(['c'], 'third.txt', { type: 'text/plain' })

  Object.defineProperty(input, 'files', { configurable: true, value: [first, second] })
  input.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await wait(360)
  assert.deepEqual(writes.at(-1)?.files.map(file => file.name), ['first.txt', 'second.txt'])

  Object.defineProperty(input, 'files', { configurable: true, value: [second] })
  input.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await wait(360)
  assert.deepEqual(writes.at(-1)?.files.map(file => file.name), ['second.txt'])
  assert.deepEqual(data.get('session-test')?.files.map(file => file.name), ['second.txt'])

  Object.defineProperty(input, 'files', { configurable: true, value: [second, third] })
  input.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await wait(360)
  assert.deepEqual(writes.at(-1)?.files.map(file => file.name), ['second.txt', 'third.txt'])
  dispose()
})

test('teardown flushes pending text and leaves the draft readable', async () => {
  const { dom, document, editor } = heroDocument()
  const { memory, calls, data } = createStore()
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(160)

  editor.textContent = 'pending draft'
  editor.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  dispose()
  await wait(80)

  assert.deepEqual(storeMutations(calls), ['write'])
  assert.equal(data.get('session-test')?.text, 'pending draft')
})

test('teardown does not delete while a draft write is in flight', async () => {
  let releaseWrite = (): void => {}
  const writeGate = new Promise<void>(resolve => {
    releaseWrite = resolve
  })
  const { dom, document, editor } = heroDocument()
  const { memory, calls, data } = createStore({}, { writeGate })
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(160)

  editor.textContent = 'in-flight draft'
  editor.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  await wait(320)
  assert.deepEqual(storeMutations(calls), ['write'])

  dispose()
  await wait(40)
  assert.deepEqual(storeMutations(calls), ['write'])

  releaseWrite()
  await wait(40)
  assert.deepEqual(storeMutations(calls), ['write'])
  assert.equal(data.get('session-test')?.text, 'in-flight draft')
})

test('teardown keeps a draft whose save already completed', async () => {
  const { dom, document, editor } = heroDocument()
  const { memory, calls, data } = createStore()
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(160)

  editor.textContent = 'saved draft'
  editor.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  await wait(360)
  assert.deepEqual(storeMutations(calls), ['write'])

  dispose()
  await wait(80)

  assert.deepEqual(storeMutations(calls), ['write'])
  assert.equal(data.get('session-test')?.text, 'saved draft')
})

test('teardown removes the current draft snapshot', async () => {
  const { document } = heroDocument()
  const { memory, calls } = createStore({ stash: stashOf('session-test', 'kept draft') })
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)

  dispose()
  await wait(80)

  assert.deepEqual(storeMutations(calls), ['remove'])
})

test('an empty composer offers the remembered draft and restores its text', async () => {
  const { document, editor } = heroDocument()
  const { memory, removed } = createStore({ stash: stashOf('session-test', 'remembered text') })
  const inserted: string[] = []
  document.execCommand = ((_command: string, _ui: boolean, value: string) => {
    inserted.push(value)
    editor.textContent = value
    return true
  }) as Document['execCommand']
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)

  const chip = document.querySelector<HTMLElement>('[data-dsc-draft-memory]')
  assert.ok(chip)
  assert.equal(chip.getAttribute('data-state'), 'full')
  assert.match(chip.textContent ?? '', /Restore draft/)
  assert.match(chip.textContent ?? '', /text/)

  const restore = chip.querySelector<HTMLButtonElement>('[data-dsc-draft-action="restore"]')
  assert.ok(restore)
  restore.click()
  await wait(120)

  assert.deepEqual(inserted, ['remembered text'])
  assert.equal(editor.textContent, 'remembered text')
  assert.deepEqual(removed, ['session-test'])
  assert.equal(document.querySelector('[data-dsc-draft-memory]'), null)
  dispose()
})

test('clearing draft memory removes the live chip immediately', async () => {
  const { dom, document } = heroDocument()
  const { memory } = createStore({ stash: stashOf('session-test', 'remembered text') })
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)
  assert.ok(document.querySelector('[data-dsc-draft-memory]'))

  document.dispatchEvent(new dom.window.Event(DRAFT_MEMORY_CLEARED_EVENT))

  assert.equal(document.querySelector('[data-dsc-draft-memory]'), null)
  dispose()
})

test('a text restore that cannot be replayed stays visible as a copy fallback', async () => {
  const { document } = heroDocument()
  const { memory, removed } = createStore({ stash: stashOf('session-test', 'fragile draft') })
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)

  const restore = document.querySelector<HTMLButtonElement>('[data-dsc-draft-action="restore"]')
  assert.ok(restore)
  restore.click()
  await wait(1400)

  const chip = document.querySelector<HTMLElement>('[data-dsc-draft-memory]')
  assert.ok(chip)
  const fallback = chip.querySelector<HTMLElement>('[data-dsc-draft-fallback]')
  assert.ok(fallback)
  assert.equal(fallback.querySelector('pre')?.textContent, 'fragile draft')
  assert.deepEqual(removed, [])
  dispose()
})

test('host-restored text with remembered attachments offers the attachments only', async () => {
  const { document, editor, input } = heroDocument()
  const file = draftFile('photo.png')
  const { memory } = createStore({ stash: stashOf('session-test', 'host text', [file]) })
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)
  editor.textContent = 'host text'
  await wait(120)

  const chip = document.querySelector<HTMLElement>('[data-dsc-draft-memory]')
  assert.ok(chip)
  assert.equal(chip.getAttribute('data-state'), 'attachments')
  assert.match(chip.textContent ?? '', /1 attachment/)

  const restore = chip.querySelector<HTMLButtonElement>('[data-dsc-draft-action="restore"]')
  assert.ok(restore)
  restore.click()
  await wait(160)

  // The host restored the text itself; the chip must only add the attachments.
  assert.equal(editor.textContent, 'host text')

  // jsdom has no DataTransfer, so the file replay reports unavailability and
  // keeps the snapshot for the next visit.
  assert.equal(input.disabled, false)
  assert.equal(document.querySelector('[data-dsc-draft-memory]')?.getAttribute('data-state'), 'unavailable')
  assert.match(document.querySelector('[data-dsc-draft-memory]')?.textContent ?? '', /Attachments unavailable/)
  dispose()
})

test('discarding an attachments offer preserves the newer remembered text', async () => {
  const { document, editor } = heroDocument()
  const file = draftFile('photo.png')
  const { memory, data, removed } = createStore({ stash: stashOf('session-test', 'newer remembered text', [file]) })
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)
  editor.textContent = 'host draft'
  await wait(120)

  const chip = document.querySelector<HTMLElement>('[data-dsc-draft-memory]')
  assert.equal(chip?.getAttribute('data-state'), 'attachments')
  const discard = document.querySelector<HTMLButtonElement>('[data-dsc-draft-action="discard"]')
  assert.ok(discard)
  discard.click()
  await wait(80)

  assert.deepEqual(removed, [])
  assert.equal(editor.textContent, 'host draft')
  assert.equal(data.get('session-test')?.text, 'newer remembered text')
  assert.deepEqual(data.get('session-test')?.files, [])
  dispose()
})

test('restoring an attachments offer keeps the newer remembered text', async () => {
  const { dom, document, editor, input } = heroDocument()
  installFileTransfer(dom)
  const replayedFiles = trackInputFiles(input)
  const file = draftFile('photo.png')
  const { memory, data, removed } = createStore({ stash: stashOf('session-test', 'newer remembered text', [file]) })
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)
  editor.textContent = 'host draft'
  await wait(120)

  const restore = document.querySelector<HTMLButtonElement>('[data-dsc-draft-action="restore"]')
  assert.ok(restore)
  restore.click()
  await wait(160)

  assert.deepEqual(replayedFiles.map(item => item.name), ['photo.png'])
  assert.equal(editor.textContent, 'host draft')
  assert.deepEqual(removed, [])
  assert.equal(data.get('session-test')?.text, 'newer remembered text')
  assert.deepEqual(data.get('session-test')?.files, [])
  dispose()
})

test('an attachments offer does not replay text if the composer empties before restore', async () => {
  const { dom, document, editor, input } = heroDocument()
  installFileTransfer(dom)
  const replayedFiles = trackInputFiles(input)
  const file = draftFile('photo.png')
  const { memory, data } = createStore({ stash: stashOf('session-test', 'kept text', [file]) })
  const inserted: string[] = []
  document.execCommand = ((_command: string, _ui: boolean, value: string) => {
    inserted.push(value)
    editor.textContent = value
    return true
  }) as Document['execCommand']
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)
  editor.textContent = 'host text'
  await wait(120)

  const restore = document.querySelector<HTMLButtonElement>('[data-dsc-draft-action="restore"]')
  assert.ok(restore)
  editor.textContent = ''
  restore.click()
  await wait(160)

  assert.deepEqual(inserted, [])
  assert.deepEqual(replayedFiles.map(item => item.name), ['photo.png'])
  assert.equal(data.get('session-test')?.text, 'kept text')
  assert.deepEqual(data.get('session-test')?.files, [])
  dispose()
})

test('a restore that races a session change does not inject files into the new session', async () => {
  const { dom, document, editor, input } = heroDocument('session-a')
  installFileTransfer(dom)
  const replayedFiles = trackInputFiles(input)
  const sourceFile = new dom.window.File(['old'], 'old-draft.txt', { type: 'text/plain' })
  const remembered: DraftFile = {
    name: sourceFile.name,
    type: sourceFile.type,
    lastModified: sourceFile.lastModified,
    size: sourceFile.size,
    blob: sourceFile,
  }
  const { memory, calls } = createStore({ stash: stashOf('session-a', 'host text', [remembered]) })
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)

  editor.textContent = 'host text'
  await wait(120)
  const restore = document.querySelector<HTMLButtonElement>('[data-dsc-draft-action="restore"]')
  assert.ok(restore)

  document.querySelector('[data-conversation-session]')?.setAttribute('data-conversation-session', 'session-b')
  restore.click()
  await wait(80)

  assert.deepEqual(replayedFiles, [])
  assert.equal(writtenSessions(calls).includes('session-b'), false)
  dispose()
})

test('a restore that races a session change does not replay text into the new session', async () => {
  const { document, editor } = heroDocument('session-a')
  const { memory, calls } = createStore({ stash: stashOf('session-a', 'remembered text') })
  const inserted: string[] = []
  document.execCommand = ((_command: string, _ui: boolean, value: string) => {
    inserted.push(value)
    editor.textContent = value
    return true
  }) as Document['execCommand']
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)

  const restore = document.querySelector<HTMLButtonElement>('[data-dsc-draft-action="restore"]')
  assert.ok(restore)
  document.querySelector('[data-conversation-session]')?.setAttribute('data-conversation-session', 'session-b')
  restore.click()
  await wait(80)

  assert.deepEqual(inserted, [])
  assert.equal(editor.textContent, '')
  assert.equal(writtenSessions(calls).includes('session-b'), false)
  dispose()
})

test('a different session offers its most recent snapshot', async () => {
  const { document } = heroDocument()
  const other = stashOf('session-other', 'older draft', [], Date.now() - 30_000)
  const { memory } = createStore({ latest: other })
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)

  const chip = document.querySelector<HTMLElement>('[data-dsc-draft-memory]')
  assert.ok(chip)
  assert.equal(chip.getAttribute('data-state'), 'previous')
  assert.match(chip.textContent ?? '', /Restore last draft/)
  dispose()
})

test('discarding a previous snapshot hides it without deleting it', async () => {
  const { document } = heroDocument()
  const other = stashOf('session-other', 'older draft')
  const { memory, removed, data } = createStore({ latest: other })
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)

  const discard = document.querySelector<HTMLButtonElement>('[data-dsc-draft-action="discard"]')
  assert.ok(discard)
  discard.click()
  await wait(80)

  assert.equal(document.querySelector('[data-dsc-draft-memory]'), null)
  assert.deepEqual(removed, [])
  assert.ok(data.has('session-other'))
  dispose()
})

test('the snapshot is cleared once the same session becomes active', async () => {
  const { document, root } = heroDocument()
  const { memory, removed } = createStore({ stash: stashOf('session-test', 'sent draft') })
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)

  root.setAttribute('data-phase', 'active')
  await wait(200)

  assert.deepEqual(removed, ['session-test'])
  assert.equal(document.querySelector('[data-dsc-draft-memory]'), null)
  dispose()
})

test('disposing removes the chip and stops capturing', async () => {
  const { dom, document, editor } = heroDocument()
  const { memory, writes } = createStore({ stash: stashOf('session-test', 'kept draft') })
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(180)
  assert.ok(document.querySelector('[data-dsc-draft-memory]'))

  dispose()
  assert.equal(document.querySelector('[data-dsc-draft-memory]'), null)

  editor.textContent = 'after teardown'
  editor.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  await wait(320)
  assert.deepEqual(writes, [])
})

test('disposing disconnects the composer surface observer', async () => {
  const { dom, document } = heroDocument()
  const view = dom.window as unknown as { MutationObserver: typeof MutationObserver }
  const Original = view.MutationObserver
  let constructed = 0
  let live = 0
  class Counting extends Original {
    private disconnected = false
    constructor(callback: MutationCallback) {
      super(callback)
      constructed += 1
      live += 1
    }
    disconnect() {
      if (this.disconnected) return
      this.disconnected = true
      live -= 1
      super.disconnect()
    }
  }
  view.MutationObserver = Counting
  const { memory } = createStore()
  const dispose = mountComposerMemory({ document, store: memory })
  await wait(160)
  assert.equal(constructed, 1)
  assert.equal(live, 1)

  dispose()
  await wait(80)
  assert.equal(live, 0)
})

test('store helpers clamp and prune snapshots', () => {
  const now = Date.now()
  assert.equal(stashIsEmpty(stashOf('s', '   ')), true)
  assert.equal(stashIsEmpty(stashOf('s', '', [draftFile('a')])), false)

  const oversized = normalizeStash(stashOf('s', 'x'.repeat(80_000), [
    draftFile('small', 10),
    { ...draftFile('huge', 1), size: 40 * 1024 * 1024, lastModified: 2 },
  ]), now)
  assert.ok(oversized)
  assert.equal(oversized.text.length, 64 * 1024)
  assert.equal(oversized.files.length, 1)
  assert.equal(oversized.files[0]?.name, 'small')

  const manyFiles = Array.from({ length: DRAFT_MAX_FILES + 3 }, (_, index) => draftFile(`f${index}`, 2, index))
  const capped = normalizeStash(stashOf('s', 'text', manyFiles), now)
  assert.ok(capped)
  assert.equal(capped.files.length, DRAFT_MAX_FILES)

  const stale = stashOf('old', 'text', [], now - DRAFT_TTL_MS - 1)
  const fresh = Array.from({ length: 10 }, (_, index) => stashOf(`s${index}`, 'text', [], now - index * 1000))
  const plan = prunePlan([stale, ...fresh], now)
  assert.ok(plan.includes('old'))
  assert.equal(plan.length, 1 + (fresh.length - 8))
  assert.equal(new Set(plan).size, plan.length)
})

interface FakeRequest {
  result?: unknown
  error?: Error | null
  onsuccess?: (() => void) | null
  onerror?: (() => void) | null
  onupgradeneeded?: (() => void) | null
  onblocked?: (() => void) | null
}

/** Enough IndexedDB for the draft store: one store, one index, async requests. */
function fakeIndexedDb(rows: Map<string, DraftStash>): IDBFactory {
  const transaction = () => {
    let pending = 0
    let completed = false
    const tx = {
      oncomplete: null as (() => void) | null,
      onerror: null as (() => void) | null,
      onabort: null as (() => void) | null,
    } as {
      oncomplete: (() => void) | null
      onerror: (() => void) | null
      onabort: (() => void) | null
      objectStore: (name: string) => unknown
    }
    const complete = () => {
      if (completed) return
      setTimeout(() => {
        if (completed || pending !== 0) return
        completed = true
        tx.oncomplete?.()
      }, 0)
    }
    const settle = (request: FakeRequest, value: unknown) => {
      pending += 1
      setTimeout(() => {
        request.result = value
        request.onsuccess?.()
        pending -= 1
        if (pending === 0) complete()
      }, 0)
    }
    const store = {
      get(key: string) {
        const request: FakeRequest = {}
        settle(request, rows.get(key))
        return request
      },
      put(value: DraftStash) {
        const request: FakeRequest = {}
        rows.set(value.sessionId, value)
        settle(request, value.sessionId)
        return request
      },
      delete(key: string) {
        const request: FakeRequest = {}
        rows.delete(key)
        settle(request, undefined)
        return request
      },
      clear() {
        const request: FakeRequest = {}
        rows.clear()
        settle(request, undefined)
        return request
      },
      getAll() {
        const request: FakeRequest = {}
        settle(request, [...rows.values()])
        return request
      },
      index() {
        return {
          openCursor() {
            const request: FakeRequest = {}
            const ordered = [...rows.values()].sort((left, right) => right.updatedAt - left.updatedAt)
            let position = 0
            const emit = () => {
              pending += 1
              setTimeout(() => {
                const stash = ordered[position]
                if (stash === undefined) {
                  request.result = null
                  request.onsuccess?.()
                  pending -= 1
                  if (pending === 0) complete()
                  return
                }
                position += 1
                request.result = {
                  value: stash,
                  delete: () => rows.delete(stash.sessionId),
                  continue: () => emit(),
                }
                request.onsuccess?.()
                pending -= 1
                if (pending === 0) complete()
              }, 0)
            }
            emit()
            return request
          },
        }
      },
    }
    tx.objectStore = () => store
    return tx
  }
  const database = {
    objectStoreNames: { contains: () => true },
    createObjectStore: () => { throw new Error('not used') },
    transaction,
    close: () => {},
  }
  return {
    open() {
      const request: FakeRequest = {}
      setTimeout(() => {
        request.result = database
        request.onsuccess?.()
      }, 0)
      return request
    },
  } as unknown as IDBFactory
}

test('draft store prunes expired rows on open and read', async () => {
  const now = 1_000_000
  const rows = new Map<string, DraftStash>()
  rows.set('stale', stashOf('stale', 'old', [], now - DRAFT_TTL_MS - 1))
  rows.set('live', stashOf('live', 'new', [], now - 1000))
  const memory = await openDraftMemory(fakeIndexedDb(rows), () => now)
  assert.ok(memory)
  assert.equal(rows.has('stale'), false)
  assert.equal((await memory.latest())?.sessionId, 'live')

  rows.set('expired', stashOf('expired', 'old', [], now - DRAFT_TTL_MS - 1))
  assert.equal(await memory.read('expired'), undefined)
  assert.equal(rows.has('expired'), false)
})

test('latest skips every expired row and retires them', async () => {
  const now = 1_000_000
  const rows = new Map<string, DraftStash>()
  const memory = await openDraftMemory(fakeIndexedDb(rows), () => now)
  assert.ok(memory)
  rows.set('e1', stashOf('e1', 'old', [], now - DRAFT_TTL_MS - 1))
  rows.set('e2', stashOf('e2', 'older', [], now - DRAFT_TTL_MS - 2))
  assert.equal(await memory.latest(), undefined)
  assert.equal(rows.size, 0)
})

test('clear removes every draft and write keeps the entry cap', async () => {
  const now = 1_000_000
  const rows = new Map<string, DraftStash>()
  let clock = now
  const memory = await openDraftMemory(fakeIndexedDb(rows), () => clock)
  assert.ok(memory)

  for (let index = 0; index < DRAFT_MAX_ENTRIES + 1; index += 1) {
    await memory.write(stashOf(`s${index}`, 'text', [], now + index))
    clock += 1
  }
  assert.equal(rows.size, DRAFT_MAX_ENTRIES)
  assert.equal(rows.has('s0'), false)

  await memory.clear()
  assert.equal(rows.size, 0)
})

test('settings can inspect and clear the draft store without reading its contents', async () => {
  const rows = new Map<string, DraftStash>()
  rows.set('one', stashOf('one', 'first', [], 1))
  rows.set('two', stashOf('two', 'second', [], 2))
  const factory = fakeIndexedDb(rows)

  assert.deepEqual(await readDraftMemorySummary(factory), { count: 2 })
  assert.equal(await clearDraftMemory(factory), true)
  assert.equal(rows.size, 0)
  assert.deepEqual(await readDraftMemorySummary(factory), { count: 0 })
})
