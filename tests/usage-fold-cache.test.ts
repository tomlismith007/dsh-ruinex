import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { localDayKey, readUsageSnapshot, USAGE_PATH, USAGE_VERSION } from '../src/shared/usage.ts'
import type { UsageSnapshot } from '../src/shared/usage.ts'
import { mountUsage } from '../src/host/usage/service.ts'
import { recordingPort } from './support/port-double.ts'
import type { RecordingPort } from './support/port-double.ts'

interface Route {
  readonly path: string
  readonly methods: readonly string[]
  readonly requestBody: string
  readonly fetch: (request: Request) => Promise<Response>
}

interface HostFixture {
  get(name: string): unknown
  inject(names: readonly string[], run: (context: HostFixture) => void): void
  effect(run: () => unknown): void
}

function hostHarness(services: Record<string, unknown>) {
  const registered: Route[] = []
  const disposers: (() => void)[] = []
  const context: HostFixture = {
    get: (name: string) => services[name],
    inject(names: readonly string[], run: (context: HostFixture) => void) {
      for (const name of names) if (services[name] === undefined) return
      run(context)
    },
    effect(run: () => unknown) {
      const disposer = run()
      if (typeof disposer === 'function') disposers.push(disposer as () => void)
    },
  }
  return {
    context,
    registered,
    dispose() {
      for (const disposer of disposers.splice(0).reverse()) disposer()
    },
  }
}

interface MutableLog {
  revision: string
  sizeBytes: number
  events: readonly unknown[]
  slowReads: boolean
}

interface SessionHandle {
  readonly inheritedEventCount?: unknown
  read(offset?: number, length?: number): Promise<{ readonly events?: readonly unknown[] }>
  close(): Promise<void>
}

interface SessionPersistence {
  list(options?: { readonly signal?: AbortSignal }): Promise<readonly {
    header?: { readonly id?: unknown; readonly cwd?: unknown }
    revision?: unknown
    sizeBytes?: unknown
  }[]>
  open(id: string, access: 'read'): Promise<SessionHandle>
}

function mutablePersisted(log: MutableLog) {
  const handles: RecordingPort<SessionHandle>[] = []
  const recorded = recordingPort<SessionPersistence>({
    list: async () => [
      {
        header: { id: 'session-1', cwd: 'D:\\dsh-deepclaude\\' },
        revision: log.revision,
        sizeBytes: log.sizeBytes,
      },
    ],
    open: async () => {
      const handle = recordingPort<SessionHandle>({
        inheritedEventCount: 0,
        read: async (offset = 0) => {
          if (log.slowReads) await new Promise(resolve => setTimeout(resolve, 20))
          return { events: log.events.slice(offset) }
        },
        close: async () => {},
      })
      handles.push(handle)
      return handle.port
    },
  })
  return {
    port: recorded.port,
    calls: recorded.calls,
    handles,
    readOffsets(): number[] {
      return handles
        .flatMap(handle => handle.calls)
        .filter(call => call.method === 'read')
        .map(call => typeof call.args[0] === 'number' ? call.args[0] : 0)
    },
  }
}

async function routeSnapshot(route: Route): Promise<UsageSnapshot> {
  const body = readUsageSnapshot(await (await route.fetch(new Request(`http://localhost${USAGE_PATH}`))).json())
  assert.ok(body)
  return body
}

async function settled(route: Route): Promise<UsageSnapshot> {
  let body = await routeSnapshot(route)
  for (let attempt = 0; attempt < 200 && body.pending !== 0; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 5))
    body = await routeSnapshot(route)
  }
  assert.equal(body.pending, 0)
  return body
}

async function waitForRead(store: ReturnType<typeof mutablePersisted>, previousLength: number): Promise<void> {
  for (let attempt = 0; attempt < 200 && store.readOffsets().length === previousLength; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  assert.ok(store.readOffsets().length > previousLength)
}

function noon(): number {
  return new Date(2026, 10, 3, 12, 0, 0).getTime()
}

function mount(store: ReturnType<typeof mutablePersisted>, cachePath: string | null = null) {
  const harness = hostHarness({
    sessionPersistence: store.port,
    connection: { fetch: { register: (route: Route) => harness.registered.push(route) } },
  })
  mountUsage(harness.context, { cachePath })
  const route = harness.registered[0]
  assert.ok(route)
  return { harness, route }
}

function cacheSession(day: string, revision: string, size?: number) {
  return {
    version: USAGE_VERSION,
    sessions: {
      'session-1': {
        revision,
        ...(size === undefined ? {} : { size }),
        consumed: 2,
        usage: {
          prompts: 1,
          tokens: 20,
          cacheTokens: 0,
          outputTokens: 0,
          days: { [day]: { tokens: 20, prompts: 1 } },
        },
        workspace: 'dsh-deepclaude',
      },
    },
  }
}

test('a changed revision refolds from zero and announces the recovery', async () => {
  const time = noon()
  const day = localDayKey(time)
  const log: MutableLog = {
    revision: 'rev-1',
    sizeBytes: 512,
    events: [
      { seq: 0, time, type: 'user/message', data: { source: { kind: 'user' } } },
      { seq: 1, time, type: 'assistant/message', data: { usage: { totalTokens: 20 } } },
    ],
    slowReads: false,
  }
  const store = mutablePersisted(log)
  const { harness, route } = mount(store)

  const first = await settled(route)
  assert.equal(first.totals.tokens, 20)
  assert.equal(first.totals.prompts, 1)

  const readsBefore = store.readOffsets().length
  log.revision = 'rev-2'
  log.sizeBytes = 900
  log.events = [
    { seq: 0, time, type: 'assistant/message', data: { usage: { totalTokens: 5 } } },
    { seq: 1, time, type: 'assistant/message', data: { usage: { totalTokens: 5 } } },
    { seq: 2, time, type: 'assistant/message', data: { usage: { totalTokens: 5 } } },
    { seq: 3, time, type: 'assistant/message', data: { usage: { totalTokens: 5 } } },
  ]
  log.slowReads = true

  const during = await routeSnapshot(route)
  await waitForRead(store, readsBefore)
  assert.equal(store.readOffsets().at(-1), 0)
  assert.equal(during.pending, 1)

  const body = await settled(route)
  assert.equal(body.totals.tokens, 20)
  assert.equal(body.totals.prompts, 0)
  assert.equal(body.recovery, 'revisionChanged')
  assert.deepEqual(body.days, [[day, 20]])
  assert.deepEqual(store.handles.at(-1)?.calls.map(call => call.method), ['read', 'close'])

  const quiet = await routeSnapshot(route)
  assert.equal(quiet.recovery, null)

  harness.dispose()
})

test('a same-revision log that shrank refolds from zero', async () => {
  const time = noon()
  const day = localDayKey(time)
  const log: MutableLog = {
    revision: 'rev-1',
    sizeBytes: 512,
    events: [
      { seq: 0, time, type: 'user/message', data: { source: { kind: 'user' } } },
      { seq: 1, time, type: 'assistant/message', data: { usage: { totalTokens: 20 } } },
    ],
    slowReads: false,
  }
  const store = mutablePersisted(log)
  const { harness, route } = mount(store)

  const first = await settled(route)
  assert.equal(first.totals.tokens, 20)

  const readsBefore = store.readOffsets().length
  log.sizeBytes = 128
  log.events = [
    { seq: 0, time, type: 'assistant/message', data: { usage: { totalTokens: 7 } } },
  ]
  log.slowReads = true

  const during = await routeSnapshot(route)
  await waitForRead(store, readsBefore)
  assert.equal(store.readOffsets().at(-1), 0)
  assert.equal(during.pending, 1)

  const body = await settled(route)
  assert.equal(body.totals.tokens, 7)
  assert.equal(body.totals.prompts, 0)
  assert.equal(body.recovery, 'offsetOutOfRange')
  assert.deepEqual(body.days, [[day, 7]])
  assert.deepEqual(store.handles.at(-1)?.calls.map(call => call.method), ['read', 'close'])

  harness.dispose()
})

test('a legacy cache without a size stays readable and rechecks its offset', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'dsc-usage-legacy-'))
  const cachePath = join(directory, 'usage-v2.json')
  const time = noon()
  const day = localDayKey(time)
  const log: MutableLog = {
    revision: 'rev-1',
    sizeBytes: 512,
    events: [
      { seq: 0, time, type: 'user/message', data: { source: { kind: 'user' } } },
      { seq: 1, time, type: 'assistant/message', data: { usage: { totalTokens: 20 } } },
    ],
    slowReads: false,
  }
  try {
    await writeFile(cachePath, JSON.stringify(cacheSession(day, 'rev-1')))
    const store = mutablePersisted(log)
    const { harness, route } = mount(store, cachePath)

    const first = await routeSnapshot(route)
    assert.equal(first.totals.tokens, 20)
    assert.equal(first.pending, 1)

    const body = await settled(route)
    assert.equal(body.totals.tokens, 20)
    assert.equal(body.recovery, 'offsetOutOfRange')
    assert.equal(store.readOffsets().at(-1), 0)

    harness.dispose()
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('a cache entry from another revision is visible but never trusted', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'dsc-usage-revision-'))
  const cachePath = join(directory, 'usage-v2.json')
  const time = noon()
  const day = localDayKey(time)
  const log: MutableLog = {
    revision: 'rev-2',
    sizeBytes: 900,
    events: [
      { seq: 0, time, type: 'assistant/message', data: { usage: { totalTokens: 5 } } },
      { seq: 1, time, type: 'assistant/message', data: { usage: { totalTokens: 5 } } },
      { seq: 2, time, type: 'assistant/message', data: { usage: { totalTokens: 5 } } },
    ],
    slowReads: false,
  }
  try {
    await writeFile(cachePath, JSON.stringify(cacheSession(day, 'rev-1', 512)))
    const store = mutablePersisted(log)
    const { harness, route } = mount(store, cachePath)

    const first = await routeSnapshot(route)
    assert.equal(first.totals.tokens, 20)
    assert.equal(first.pending, 1)

    const body = await settled(route)
    assert.equal(body.totals.tokens, 15)
    assert.equal(body.totals.prompts, 0)
    assert.equal(body.recovery, 'revisionChanged')
    assert.equal(store.readOffsets().at(-1), 0)

    harness.dispose()
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
