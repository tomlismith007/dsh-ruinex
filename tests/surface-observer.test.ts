import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createSurfaceObserver } from '../src/client/compat/surface-observer.ts'

class TrackingObserver {
  static constructed = 0
  static live = 0
  static latest: TrackingObserver | null = null
  private disconnected = false
  private readonly callback: MutationCallback

  constructor(callback: MutationCallback) {
    this.callback = callback
    TrackingObserver.constructed += 1
    TrackingObserver.live += 1
    TrackingObserver.latest = this
  }

  observe(): void {}

  disconnect(): void {
    if (this.disconnected) return
    this.disconnected = true
    TrackingObserver.live -= 1
  }

  fire(): void {
    this.callback([], this as unknown as MutationObserver)
  }
}

function documentOf(): Document {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
  Object.defineProperty(dom.window, 'MutationObserver', { configurable: true, value: TrackingObserver })
  return dom.window.document
}

async function flush(): Promise<void> {
  await new Promise<void>(resolve => queueMicrotask(resolve))
}

test('surface leases share one observer and drop it after the last subscriber', async () => {
  const document = documentOf()
  const first = createSurfaceObserver(document, () => {})
  const second = createSurfaceObserver(document, () => {})
  assert.ok(first)
  assert.ok(second)
  assert.equal(TrackingObserver.constructed, 1)
  assert.equal(TrackingObserver.live, 1)

  const seen: string[] = []
  const stopFirst = first.subscribe(() => seen.push('first'))
  second.subscribe(() => seen.push('second'))
  TrackingObserver.latest?.fire()
  await flush()
  assert.deepEqual(seen, ['first', 'second'])

  stopFirst()
  seen.length = 0
  TrackingObserver.latest?.fire()
  await flush()
  assert.deepEqual(seen, ['second'])

  first.dispose()
  assert.equal(TrackingObserver.live, 1)
  second.dispose()
  assert.equal(TrackingObserver.live, 0)
  assert.equal(TrackingObserver.constructed, 1)
})
