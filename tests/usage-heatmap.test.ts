import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { JSDOM } from 'jsdom'
import { apply } from '../src/client/index.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import {
  mountUsageSeat,
  USAGE_HEIGHT_ATTR,
  USAGE_SEAT_ATTR,
  usageHeightTier,
} from '../src/client/features/usage-heatmap/usage-seat.ts'
import { mountWhaleYield, WHALE_YIELD_ATTR } from '../src/client/features/usage-heatmap/whale-yield.ts'
import { CleanupScope } from '../src/client/core/cleanup.ts'
import { usageHeatmapFeature } from '../src/client/features/usage-heatmap/mount.ts'
import { createUsageSource } from '../src/client/features/usage-heatmap/source.ts'
import { copyOf } from '../src/client/features/usage-heatmap/copy.ts'
import { ioSlices, ringGradient, wholePercents, workspaceSlices } from '../src/client/features/usage-heatmap/Distribution.tsx'
import { UsageHeatmap } from '../src/client/features/usage-heatmap/Heatmap.tsx'
import { PULSE_DAYS, pulseView } from '../src/client/features/usage-heatmap/NarrowCard.tsx'
import { weekView } from '../src/client/features/usage-heatmap/WeekChart.tsx'
import { formatTokens, levelOf } from '../src/client/features/usage-heatmap/format.ts'
import { EMPTY_SESSION_USAGE, foldEvents, rawTokens } from '../src/host/usage/fold.ts'
import { buildSnapshot } from '../src/host/usage/snapshot.ts'
import type { SnapshotSession } from '../src/host/usage/snapshot.ts'
import { mountUsage, resolveUsageCachePath } from '../src/host/usage/service.ts'
import {
  localDayKey,
  readUsageSnapshot,
  sameUsageSnapshot,
  shiftDayKey,
  USAGE_PATH,
  USAGE_VERSION,
  USAGE_WEEKS,
} from '../src/shared/usage.ts'
import type { UsageDay, UsageSnapshot } from '../src/shared/usage.ts'

/** A fixed instant, so the window never depends on the day the suite runs. */
const NOON = new Date(2026, 10, 3, 12, 0, 0).getTime()

function dayAt(daysAgo: number): string {
  return shiftDayKey(localDayKey(NOON), -daysAgo)
}

function instantOf(day: string): number {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year ?? 1970, (month ?? 1) - 1, date ?? 1, 12).getTime()
}

interface SessionOptions {
  readonly cacheTokens?: number
  readonly outputTokens?: number
  readonly workspace?: string
}

function session(
  entries: readonly (readonly [string, number, number])[],
  options: SessionOptions = {},
): SnapshotSession {
  const days: Record<string, { tokens: number; prompts: number }> = {}
  let tokens = 0
  let prompts = 0
  for (const [day, dayTokens, dayPrompts] of entries) {
    days[day] = { tokens: dayTokens, prompts: dayPrompts }
    tokens += dayTokens
    prompts += dayPrompts
  }
  return {
    prompts,
    tokens,
    cacheTokens: options.cacheTokens ?? 0,
    outputTokens: options.outputTokens ?? 0,
    workspace: options.workspace ?? '',
    days,
  }
}

test('the fold counts a human prompt and the tokens one message reports', () => {
  const day = dayAt(0)
  const time = instantOf(day)
  const next = foldEvents(EMPTY_SESSION_USAGE, [
    { seq: 0, time, type: 'user/message', data: { source: { kind: 'user' } } },
    { seq: 1, time, type: 'assistant/message', data: { usage: { totalTokens: 120 } } },
    /* A tool result is a `user/message` too, and counts as no prompt. */
    { seq: 2, time, type: 'user/message', data: { source: { kind: 'tool' } } },
    { seq: 3, time, type: 'assistant/message', data: { usage: { inputTokens: 10, outputTokens: 5 } } },
  ])

  assert.equal(next.prompts, 1)
  assert.equal(next.tokens, 135)
  assert.equal(next.cacheTokens, 0)
  assert.equal(next.outputTokens, 5)
  assert.deepEqual(next.days[day], { tokens: 135, prompts: 1 })
})

test('the fold keeps cache and output inside the message total', () => {
  const next = foldEvents(EMPTY_SESSION_USAGE, [
    {
      seq: 0,
      time: NOON,
      type: 'assistant/message',
      data: { usage: { totalTokens: 155, outputTokens: 20, cacheReadTokens: 30, cacheWriteTokens: 5 } },
    },
    {
      seq: 1,
      time: NOON,
      type: 'assistant/message',
      /* A provider that over-reports output must not push input negative. */
      data: { usage: { totalTokens: 100, outputTokens: 200, cacheReadTokens: 50 } },
    },
  ])

  assert.equal(next.tokens, 255)
  assert.equal(next.cacheTokens, 35)
  assert.equal(next.outputTokens, 120)
})

test('the fold keeps its value when a pass counts nothing', () => {
  const state = session([['2026-11-03', 10, 1]])

  assert.equal(foldEvents(state, []), state)
  assert.equal(foldEvents(state, [{ seq: 0, time: NOON, type: 'assistant/message', data: {} }]), state)
})

test('rawTokens prefers the provider total and sums the parts otherwise', () => {
  assert.equal(rawTokens({ totalTokens: 900, inputTokens: 1 }), 900)
  assert.equal(rawTokens({ inputTokens: 10, outputTokens: 5, cacheReadTokens: 3, cacheWriteTokens: 2 }), 20)
  assert.equal(rawTokens({ inputTokens: -4, outputTokens: 2 }), 2)
  assert.equal(rawTokens({}), 0)
})

test('the snapshot windows the days, keeps whole-history totals and ends the streak today', () => {
  const sessions = [
    session(
      [
        [dayAt(0), 400, 1],
        [dayAt(1), 200, 1],
        [dayAt(2), 0, 1],
      ],
      { cacheTokens: 600, outputTokens: 150, workspace: 'alpha' },
    ),
    session([[dayAt(200), 900, 1]], { cacheTokens: 100, outputTokens: 50, workspace: 'beta' }),
  ]
  const snapshot = buildSnapshot(sessions, { now: NOON, pending: 2 })

  assert.equal(snapshot.version, USAGE_VERSION)
  assert.equal(snapshot.pending, 2)
  assert.equal(snapshot.computedAt, NOON)
  /* The card draws the window only; the totals count every day ever folded. */
  assert.deepEqual(snapshot.days, [
    [dayAt(1), 200],
    [dayAt(0), 400],
  ])
  assert.equal(snapshot.totals.tokens, 1500)
  assert.equal(snapshot.totals.cacheTokens, 700)
  assert.equal(snapshot.totals.outputTokens, 200)
  assert.equal(snapshot.totals.prompts, 4)
  assert.equal(snapshot.totals.sessions, 2)
  assert.equal(snapshot.totals.activeDays, 4)
  /* Today and yesterday are active, and the day before that holds a prompt. */
  assert.equal(snapshot.totals.streak, 3)
  assert.deepEqual(snapshot.workspaces, [
    { name: 'beta', tokens: 900 },
    { name: 'alpha', tokens: 600 },
  ])
})

test('a snapshot a reader can see unchanged is not drawn again', () => {
  const body = buildSnapshot([session([[dayAt(0), 12, 1]])], { now: NOON, pending: 0 })
  const parsed = readUsageSnapshot(JSON.parse(JSON.stringify(body)))
  const legacy = JSON.parse(JSON.stringify(body)) as Record<string, unknown>
  delete legacy.recovery

  assert.deepEqual(parsed, body)
  assert.deepEqual(readUsageSnapshot(legacy), body)
  assert.equal(sameUsageSnapshot(body, { ...body, recovery: 'revisionChanged' }), false)
  assert.equal(readUsageSnapshot({ ...JSON.parse(JSON.stringify(body)), recovery: 'unknown' }), null)
  assert.equal(readUsageSnapshot({ ...JSON.parse(JSON.stringify(body)), version: 9 }), null)
  assert.equal(readUsageSnapshot({ ...JSON.parse(JSON.stringify(body)), days: [['2026-11-03', -1]] }), null)
  assert.equal(readUsageSnapshot({ ...JSON.parse(JSON.stringify(body)), totals: {} }), null)
  assert.equal(readUsageSnapshot({ ...JSON.parse(JSON.stringify(body)), workspaces: undefined }), null)
  assert.equal(
    readUsageSnapshot({
      ...JSON.parse(JSON.stringify(body)),
      workspaces: [
        { name: 'same', tokens: 1 },
        { name: 'same', tokens: 2 },
      ],
    }),
    null,
  )
  assert.equal(
    readUsageSnapshot({
      ...JSON.parse(JSON.stringify(body)),
      totals: { ...body.totals, cacheTokens: body.totals.tokens + 1 },
    }),
    null,
  )
})

interface Route {
  readonly path: string
  readonly methods: readonly string[]
  readonly requestBody: string
  readonly fetch: (request: Request) => Promise<Response>
}

/** Poll like the card does until the first pass has published. */
async function settled(route: Route): Promise<UsageSnapshot> {
  const request = () => route.fetch(new Request(`http://localhost${USAGE_PATH}`))
  let body = readUsageSnapshot(await (await request()).json())
  assert.ok(body)
  for (let attempt = 0; attempt < 200 && body.pending !== 0; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 5))
    const next = readUsageSnapshot(await (await request()).json())
    if (next !== null) body = next
  }
  assert.equal(body.pending, 0)
  return body
}

/** The slice of the Cordis host context `mountUsage` touches. */
interface HostFixture {
  get(name: string): unknown
  inject(names: readonly string[], run: (context: HostFixture) => void): void
  effect(run: () => unknown): void
}

function hostHarness(services: Record<string, unknown>) {
  const registered: Route[] = []
  const disposers: (() => void)[] = []
  const injected: string[][] = []
  const context: HostFixture = {
    get: (name: string) => services[name],
    inject(names: readonly string[], run: (context: HostFixture) => void) {
      injected.push([...names])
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
    injected,
    dispose() {
      for (const disposer of disposers.splice(0).reverse()) disposer()
    },
  }
}

function persisted(events: readonly unknown[]) {
  let opened = 0
  return {
    get opened() {
      return opened
    },
    list: async () => [
      { header: { id: 'session-1', cwd: 'D:\\dsh-ruinex\\' }, revision: 'rev-1', sizeBytes: 512 },
    ],
    open: async () => {
      opened += 1
      return {
        inheritedEventCount: 0,
        read: async (offset = 0) => ({ events: events.slice(offset) }),
        close: async () => {},
      }
    },
  }
}

test('the route folds a stored log into the snapshot the card draws', async () => {
  const day = dayAt(0)
  const time = instantOf(day)
  const store = persisted([
    { seq: 0, time, type: 'user/message', data: { source: { kind: 'user' } } },
    { seq: 1, time, type: 'assistant/message', data: { usage: { inputTokens: 10, outputTokens: 5 } } },
  ])
  const harness = hostHarness({
    sessionPersistence: store,
    connection: { fetch: { register: (route: Route) => harness.registered.push(route) } },
  })

  mountUsage(harness.context, { cachePath: null })

  assert.deepEqual(harness.injected, [['sessionPersistence', 'connection']])
  assert.equal(harness.registered.length, 1)
  const route = harness.registered[0]
  assert.ok(route)
  assert.equal(route.path, USAGE_PATH)
  assert.deepEqual(route.methods, ['GET'])
  assert.equal(route.requestBody, 'buffered')

  const response = await route.fetch(new Request(`http://localhost${USAGE_PATH}`))
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const first = readUsageSnapshot(await response.json())
  assert.ok(first)
  /* The cold start is marked busy until the first pass publishes. */
  assert.equal(first.pending, 1)
  assert.equal(first.totals.tokens, 0)
  const body = await settled(route)
  assert.equal(body.totals.tokens, 15)
  assert.equal(body.totals.cacheTokens, 0)
  assert.equal(body.totals.outputTokens, 5)
  assert.equal(body.totals.prompts, 1)
  assert.equal(body.totals.sessions, 1)
  assert.deepEqual(body.days, [[day, 15]])
  assert.deepEqual(body.workspaces, [{ name: 'dsh-ruinex', tokens: 15 }])

  /* A second poll reads the log it already folded, not the log again. */
  await route.fetch(new Request(`http://localhost${USAGE_PATH}`))
  assert.equal(store.opened, 1)

  harness.dispose()
})

test('a cold pass folds each changed session once and settles pending at zero', async () => {
  const day = dayAt(0)
  const time = instantOf(day)
  const ids = ['session-1', 'session-2', 'session-3', 'session-4']
  const opened = new Map<string, number>()
  const store = {
    list: async () =>
      ids.map((id, index) => ({
        header: { id, cwd: 'D:\\dsh-ruinex\\' },
        revision: `rev-${index + 1}`,
        sizeBytes: 512,
      })),
    open: async (id: string) => {
      opened.set(id, (opened.get(id) ?? 0) + 1)
      return {
        inheritedEventCount: 0,
        read: async (offset = 0) => ({
          events: [
            { seq: 0, time, type: 'user/message', data: { source: { kind: 'user' } } },
            { seq: 1, time, type: 'assistant/message', data: { usage: { inputTokens: 10, outputTokens: 5 } } },
          ].slice(offset),
        }),
        close: async () => {},
      }
    },
  }
  const harness = hostHarness({
    sessionPersistence: store,
    connection: { fetch: { register: (route: Route) => harness.registered.push(route) } },
  })

  mountUsage(harness.context, { cachePath: null })

  const route = harness.registered[0]
  assert.ok(route)
  const first = readUsageSnapshot(await (await route.fetch(new Request(`http://localhost${USAGE_PATH}`))).json())
  assert.ok(first)
  /* A cold start has no snapshot yet: the first answer is busy, not empty. */
  assert.equal(first.pending, 1)
  assert.equal(first.totals.sessions, 0)

  let body = first
  for (let attempt = 0; attempt < 200 && body.pending !== 0; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 5))
    const next = readUsageSnapshot(await (await route.fetch(new Request(`http://localhost${USAGE_PATH}`))).json())
    if (next !== null) body = next
  }
  assert.equal(body.pending, 0)
  assert.equal(body.totals.sessions, 4)
  assert.equal(body.totals.tokens, 60)
  /* Each lane folds a stride of the queue, so a session is never folded twice. */
  assert.deepEqual([...opened.entries()].sort(), ids.map(id => [id, 1]))

  harness.dispose()
})

test('a warm start answers from the fold cache before it refolds', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'dsc-usage-cache-'))
  const cachePath = join(directory, 'usage-v2.json')
  const day = dayAt(0)
  const time = instantOf(day)
  const events = [
    { seq: 0, time, type: 'user/message', data: { source: { kind: 'user' } } },
    { seq: 1, time, type: 'assistant/message', data: { usage: { inputTokens: 10, outputTokens: 5 } } },
  ]
  try {
    const firstStore = persisted(events)
    const first = hostHarness({
      sessionPersistence: firstStore,
      connection: { fetch: { register: (route: Route) => first.registered.push(route) } },
    })
    mountUsage(first.context, { cachePath })
    const firstRoute = first.registered[0]
    assert.ok(firstRoute)
    const firstBody = await settled(firstRoute)
    assert.equal(firstBody.totals.tokens, 15)
    assert.ok(existsSync(cachePath))
    first.dispose()

    /* The next host answers from the cache even when the log is unreadable. */
    let opened = 0
    const secondStore = {
      list: async () => [
        { header: { id: 'session-1', cwd: 'D:\\dsh-ruinex\\' }, revision: 'rev-1', sizeBytes: 512 },
      ],
      open: async () => {
        opened += 1
        throw new Error('the cached route should not need the log')
      },
    }
    const second = hostHarness({
      sessionPersistence: secondStore,
      connection: { fetch: { register: (route: Route) => second.registered.push(route) } },
    })
    mountUsage(second.context, { cachePath })
    const route = second.registered[0]
    assert.ok(route)
    const body = readUsageSnapshot(await (await route.fetch(new Request(`http://localhost${USAGE_PATH}`))).json())
    assert.equal(body?.totals.tokens, 15)
    /* A hydrated snapshot is complete as of the cache; refolding is background. */
    assert.equal(body?.pending, 0)
    assert.equal(opened, 0)
    second.dispose()
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('the fold cache resolves the harness home when DSH_HOME is absent', () => {
  const home = join(tmpdir(), 'dsc-home')
  const cacheOf = (root: string): string => join(root, 'cache', 'dsh-ruinex', `usage-v${USAGE_VERSION}.json`)

  /* The Desktop case: the host never exports DSH_HOME, so the cache must fall
     back to the harness default instead of being disabled. */
  assert.equal(resolveUsageCachePath({}, home), cacheOf(join(home, '.dsh')))

  /* A blank value is unset, as in the host's own home resolution. */
  assert.equal(resolveUsageCachePath({ DSH_HOME: '   ' }, home), cacheOf(join(home, '.dsh')))

  /* An explicit home wins, and a leading ~ expands against the OS home. */
  const explicit = join(tmpdir(), 'dsc-home-explicit')
  assert.equal(resolveUsageCachePath({ DSH_HOME: explicit }, home), cacheOf(explicit))
  assert.equal(resolveUsageCachePath({ DSH_HOME: join('~', 'custom') }, home), cacheOf(join(home, 'custom')))

  /* A relative value resolves against the host's working directory. */
  assert.equal(resolveUsageCachePath({ DSH_HOME: 'relative-home' }, home), cacheOf(resolve('relative-home')))
})

test('a host missing either service registers no route', () => {
  const harness = hostHarness({ connection: { fetch: { register: () => {} } } })

  mountUsage(harness.context, { cachePath: null })

  assert.equal(harness.registered.length, 0)
})

function heroDocument(): Document {
  return new JSDOM(
    `<!doctype html><html><body>
      <div class="an3WzG_composerStack an3WzG_composerHero">
        <div class="WOwLGG_root">
          <div class="WOwLGG_stack">
            <div class="WOwLGG_headline"></div>
            <div class="WOwLGG_body"></div>
          </div>
        </div>
      </div>
    </body></html>`,
    { url: 'http://localhost/', pretendToBeVisual: true },
  ).window.document
}

function settle(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 24))
}

test('the seat lands in the hero shell body and leaves with its teardown', async () => {
  const document = heroDocument()
  const seats: (HTMLElement | null)[] = []

  const dispose = mountUsageSeat(document, { onSeat: seat => seats.push(seat) }, error => {
    throw error
  })

  const body = document.querySelector('.WOwLGG_body')
  assert.ok(body)
  assert.ok(body.querySelector(`[${USAGE_SEAT_ATTR}]`))
  assert.deepEqual(seats.map(seat => seat !== null), [true])

  /* The host rebuilds the blank session: the hero leaves, then a new one arrives. */
  const hero = document.querySelector('.an3WzG_composerHero')
  hero?.remove()
  await settle()
  assert.equal(document.querySelector(`[${USAGE_SEAT_ATTR}]`), null)
  assert.equal(seats.at(-1), null)

  document.body.append(new JSDOM(heroDocument().body.innerHTML).window.document.body.firstElementChild as Node)
  await settle()
  const fresh = document.querySelector('.WOwLGG_body')
  assert.ok(fresh)
  assert.ok(fresh.querySelector(`[${USAGE_SEAT_ATTR}]`))
  assert.equal(seats.at(-1)?.getAttribute(USAGE_SEAT_ATTR), '')

  dispose()
  assert.equal(document.querySelector(`[${USAGE_SEAT_ATTR}]`), null)
})

test('the card mounts only after an accepted snapshot and leaves on failure', async () => {
  const document = heroDocument()
  const cleanup = new CleanupScope(() => {})
  const original = globalThis.fetch
  const scope = globalThis as { window?: Window | undefined }
  const previousWindow = scope.window
  const hadWindow = 'window' in scope
  scope.window = document.defaultView as Window
  const snapshot = buildSnapshot([session([[dayAt(0), 42, 1]])], { now: NOON, pending: 1 })
  let mode: 'missing' | 'ok' | 'fail' = 'missing'
  const errors: string[] = []
  globalThis.fetch = async () => {
    if (mode === 'ok') return new Response(JSON.stringify(snapshot), { status: 200 })
    return new Response('', { status: 404 })
  }
  try {
    usageHeatmapFeature.install({
      document,
      logger: { error(message: string, error?: unknown) { errors.push(`${message}: ${error instanceof Error ? error.message : String(error)}`) } },
      cleanup,
      host: {} as never,
    })

    /* A host without the route shows no card and no waiting shell. */
    await settle()
    assert.equal(document.querySelector('[data-dsc-usage-card]'), null)
    assert.equal(document.querySelector('[data-state="waiting"]'), null)

    mode = 'ok'
    await new Promise(resolve => setTimeout(resolve, 1600))
    assert.ok(document.querySelector(`[${USAGE_SEAT_ATTR}]`), `seat missing; errors=${errors.join(' | ')}`)
    assert.ok(document.querySelector('[data-dsc-usage-card]'), `card missing; errors=${errors.join(' | ')}`)

    /* The route disappearing after a successful read takes the card with it. */
    mode = 'fail'
    await new Promise(resolve => setTimeout(resolve, 1600))
    assert.equal(document.querySelector('[data-dsc-usage-card]'), null)
  } finally {
    globalThis.fetch = original
    if (hadWindow) scope.window = previousWindow
    else delete scope.window
    cleanup.dispose()
  }
})

test('the poller publishes an accepted snapshot and reports a stopped host once', async () => {
  const snapshot = buildSnapshot([session([[dayAt(0), 42, 1]])], { now: NOON, pending: 0 })
  const failures: string[] = []
  let ok = true
  const source = createUsageSource({
    path: USAGE_PATH,
    fetch: async () => {
      if (!ok) throw new Error('usage route answered 404')
      return new Response(JSON.stringify(snapshot), { status: 200 })
    },
    report: message => failures.push(message),
  })

  source.setActive(true)
  await settle()
  assert.equal(source.current()?.totals.tokens, 42)
  assert.deepEqual(failures, [])

  /* A host whose half is not mounted answers the same way on every poll. */
  ok = false
  for (let poll = 0; poll < 3; poll += 1) {
    source.setActive(false)
    source.setActive(true)
    await settle()
  }
  assert.deepEqual(failures, ['usage: snapshot request failed'])
  /* A failed source is invalid: the card unmounts until a retry succeeds. */
  assert.equal(source.current(), null)

  ok = true
  source.setActive(false)
  source.setActive(true)
  await settle()
  assert.equal(source.current()?.totals.tokens, 42)

  source.dispose()
})

test('a hidden document makes no request and a visible one polls again', async () => {
  const snapshot = buildSnapshot([session([[dayAt(0), 42, 1]])], { now: NOON, pending: 0 })
  const document = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost/',
  }).window.document
  let hidden = true
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  let requests = 0
  const source = createUsageSource({
    document,
    fetch: async () => {
      requests += 1
      return new Response(JSON.stringify(snapshot), { status: 200 })
    },
  })

  source.setActive(true)
  await settle()
  assert.equal(requests, 0)

  hidden = false
  const ViewEvent = document.defaultView?.Event ?? Event
  document.dispatchEvent(new ViewEvent('visibilitychange'))
  await settle()
  assert.equal(requests, 1)
  assert.equal(source.current()?.totals.tokens, 42)

  source.dispose()
})

test('the card draws 26 weeks, two rings and seven bars from the host snapshot', () => {
  const snapshot: UsageSnapshot = buildSnapshot(
    [session([[dayAt(0), 1_000, 1], [dayAt(1), 250, 1]], { workspace: 'dsh-ruinex' })],
    { now: NOON, pending: 2 },
  )
  const markup = renderToStaticMarkup(createElement(UsageHeatmap, { snapshot, language: 'zh', now: NOON }))

  assert.equal(markup.match(/class="dsc-usage-cell"/g)?.length, USAGE_WEEKS * 7)
  assert.equal(markup.match(/class="dsc-usage-ring"/g)?.length, 2)
  assert.equal(markup.match(/class="dsc-usage-bar"/g)?.length, 7)
  assert.equal(markup.match(/class="dsc-usage-pulse-bar"/g)?.length, PULSE_DAYS)
  assert.equal(markup.match(/class="dsc-usage-bar-tip"/g)?.length, 7)
  assert.equal(markup.match(/role="group"/g)?.length, 7)
  const narrowMarkup = markup.match(/class="dsc-usage-narrow"[\s\S]*?<div class="dsc-usage-board"/)?.[0] ?? ''
  assert.match(narrowMarkup, /Token 用量/)
  assert.match(narrowMarkup, /近 28 天/)
  assert.match(narrowMarkup, /输入 \/ 输出/)
  assert.match(narrowMarkup, /缓存读取/)
  assert.doesNotMatch(narrowMarkup, /按工作区/)
  assert.doesNotMatch(narrowMarkup, /dsh-ruinex/)
  assert.doesNotMatch(markup, /class="dsc-usage-values"/)
  assert.match(markup, /data-state="counting"/)
  assert.match(markup, /1\.3k/)
  assert.match(markup, /data-level="4"/)
  assert.match(markup, /data-level="1"/)
  assert.match(markup, /Token 分布/)
  assert.match(markup, /按工作区/)
  assert.match(markup, /输入 \/ 输出/)
  assert.match(markup, /近 7 天 Token/)
  assert.match(markup, /累计 1\.3k · 活跃 2 天 · 连续 2 天/)
  assert.match(markup, /class="dsc-usage-summary"/)
  assert.match(markup, /Token 热力图/)
  assert.match(markup, /统计中/)
  assert.match(markup, /今天/)

  const waiting = renderToStaticMarkup(
    createElement(UsageHeatmap, { snapshot: null, language: 'en', now: NOON }),
  )
  assert.match(waiting, /data-state="waiting"/)
  assert.match(waiting, /Token distribution/)
  assert.match(waiting, /Total — · —d active · —d streak/)
  assert.match(waiting, /Token heatmap/)
  assert.doesNotMatch(waiting, /class="dsc-usage-bar-tip"/)
  const waitingAxis = waiting.match(/class="dsc-usage-axis"[\s\S]*?<\/div>/)?.[0] ?? ''
  assert.doesNotMatch(waitingAxis, /<span>[^<]+<\/span>/)
  const waitingLines = waiting.match(/class="dsc-usage-gridlines"[\s\S]*?<\/div>/)?.[0] ?? ''
  assert.equal(waitingLines.match(/<span/g)?.length, 1)
})

test('the card names the recount that recovered an invalid fold offset', () => {
  const snapshot = buildSnapshot(
    [session([[dayAt(0), 42, 1]])],
    { now: NOON, pending: 0, recovery: 'revisionChanged' },
  )
  const markup = renderToStaticMarkup(createElement(UsageHeatmap, { snapshot, language: 'zh', now: NOON }))

  assert.match(markup, /data-state="recovered"/)
  assert.match(markup, /data-recovery="revisionChanged"/)
  assert.match(markup, /已重新统计/)
  assert.doesNotMatch(markup, /统计中/)
})

test('the card arms one reveal on the first snapshot and none while waiting', () => {
  const snapshot: UsageSnapshot = buildSnapshot(
    [session([[dayAt(0), 1_000, 1], [dayAt(1), 250, 1]], { workspace: 'dsh-ruinex' })],
    { now: NOON, pending: 2 },
  )
  const markup = renderToStaticMarkup(createElement(UsageHeatmap, { snapshot, language: 'zh', now: NOON }))

  assert.equal(markup.match(/--dsc-ring-fill:conic-gradient\(from -90deg/g)?.length, 2)
  assert.doesNotMatch(markup, /class="dsc-usage-ring"[^>]*style="[^"]*background:/)
  assert.equal(markup.match(/animation-delay:80ms/g)?.length, 1)
  assert.equal(markup.match(/animation-delay:350ms/g)?.length, 1)
  assert.equal(markup.match(/animation-delay:120ms/g)?.length, 7)
  assert.equal(markup.match(/animation-delay:320ms/g)?.length, 7)

  const waiting = renderToStaticMarkup(
    createElement(UsageHeatmap, { snapshot: null, language: 'zh', now: NOON }),
  )
  assert.doesNotMatch(waiting, /--dsc-ring-fill/)
  assert.doesNotMatch(waiting, /animation-delay/)
})

test('the rings fold long workspaces into other and keep cache out of input and output', () => {
  const snapshot: UsageSnapshot = buildSnapshot(
    [
      session([[dayAt(0), 100, 1]], { workspace: 'a', cacheTokens: 40, outputTokens: 20 }),
      session([[dayAt(0), 50, 1]], { workspace: 'b' }),
      session([[dayAt(0), 30, 1]], { workspace: 'c' }),
      session([[dayAt(0), 10, 1]], { workspace: 'd' }),
    ],
    { now: NOON, pending: 0 },
  )
  const copy = copyOf('zh')
  const workspaces = workspaceSlices(snapshot, copy)
  const io = ioSlices(snapshot, copy)

  assert.deepEqual(
    workspaces.map(slice => [slice.label, slice.percent]),
    [['a', 53], ['b', 26], ['c', 16], ['其他', 5]],
  )
  assert.deepEqual(
    io.map(slice => [slice.label, slice.percent]),
    [['输入', 87], ['输出', 13]],
  )
  assert.match(ringGradient(io), /conic-gradient/)
  assert.match(ringGradient(io), /var\(--dsc-chart-1\)/)
  assert.deepEqual(wholePercents([1, 1, 1]), [34, 33, 33])
})

test('the pulse view builds 28 days, classifies peak tiers and keeps 7-day totals honest', () => {
  const days: UsageDay[] = [
    [dayAt(20), 200],
    [dayAt(14), 100],
    [dayAt(10), 40],
  ]
  const view = pulseView(days, NOON, 'zh')

  assert.equal(view.bars.length, PULSE_DAYS)
  assert.equal(view.total, 340)
  assert.equal(view.weekTotal, 0)
  assert.equal(view.peakDay, dayAt(20))
  assert.equal(view.peakTokens, 200)
  assert.equal(view.bars[PULSE_DAYS - 1]?.today, true)
  assert.equal(view.bars[PULSE_DAYS - 1]?.tier, 'zero')
  assert.equal(view.bars.find(bar => bar.day === dayAt(20))?.tier, 'peak')
  assert.equal(view.bars.find(bar => bar.day === dayAt(14))?.tier, 'mid')
  assert.equal(view.bars.find(bar => bar.day === dayAt(10))?.tier, 'base')
})

test('the week view fills quiet days, finds the peak and rounds the axis', () => {
  const days: UsageDay[] = [[dayAt(4), 10], [dayAt(0), 20]]
  const view = weekView(days, NOON, 'zh')

  assert.equal(view.bars.length, 7)
  assert.equal(view.total, 30)
  assert.equal(view.average, 4)
  assert.equal(view.activeDays, 2)
  assert.equal(view.peakDay, dayAt(0))
  assert.equal(view.peakTokens, 20)
  assert.equal(view.bars[6]?.today, true)
  assert.equal(view.bars[6]?.dateLabel, '11/03')
  assert.equal(view.bars[6]?.weekday, '二')
  assert.equal(view.bars[6]?.percent, 100)
  assert.equal(view.step, 5)
  assert.deepEqual(view.ticks, [20, 15, 10, 5, 0])
  assert.equal(view.max, 20)
  assert.equal(weekView([], NOON, 'zh').max, 1)
  assert.equal(weekView([[dayAt(0), 124_800_000]], NOON, 'en').max, 125_000_000)
  assert.equal(weekView([], NOON, 'en').bars[6]?.weekday, 'Tue')
})

test('the axis labels every step and rules the top reading', () => {
  const days: UsageDay[] = [[dayAt(1), 298_208_993], [dayAt(0), 193_471_289]]
  const view = weekView(days, NOON, 'zh')

  assert.equal(view.max, 300_000_000)
  assert.equal(view.step, 100_000_000)
  assert.deepEqual(view.ticks, [300_000_000, 200_000_000, 100_000_000, 0])

  const snapshot = buildSnapshot(
    [session([[dayAt(1), 298_208_993, 1], [dayAt(0), 193_471_289, 1]])],
    { now: NOON, pending: 0 },
  )
  const markup = renderToStaticMarkup(createElement(UsageHeatmap, { snapshot, language: 'zh', now: NOON }))
  assert.match(
    markup,
    /class="dsc-usage-axis"[^>]*><span>300M<\/span><span>200M<\/span><span>100M<\/span><span>0<\/span>/,
  )
  const gridlines = markup.match(/class="dsc-usage-gridlines"[\s\S]*?<\/div>/)?.[0] ?? ''
  assert.equal(gridlines.match(/<span/g)?.length, 4)
  assert.match(gridlines, /style="top:0%"/)
  assert.match(gridlines, /style="top:100%"/)
})

test('a 2.5 step keeps its half-way labels apart', () => {
  const view = weekView([[dayAt(0), 11]], NOON, 'zh')

  assert.equal(view.max, 12.5)
  assert.equal(view.step, 2.5)
  assert.deepEqual(view.ticks, [12.5, 10, 7.5, 5, 2.5, 0])

  const snapshot = buildSnapshot([session([[dayAt(0), 11, 1]])], { now: NOON, pending: 0 })
  const markup = renderToStaticMarkup(createElement(UsageHeatmap, { snapshot, language: 'zh', now: NOON }))
  assert.match(
    markup,
    /<span>12\.5<\/span><span>10<\/span><span>7\.5<\/span><span>5<\/span><span>2\.5<\/span><span>0<\/span>/,
  )
})

test('the theme mounts the card stylesheet and leaves the hero alone without a hero', () => {
  const document = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'http://localhost/',
  }).window.document
  const disposers: (() => void)[] = []
  const logger: ThemeLogger = { error() {} }
  const ctx: ThemeHostContext = {
    effect(run) {
      const disposer = run()
      if (typeof disposer === 'function') disposers.push(disposer)
    },
    logger,
  }

  apply(ctx, { document, logger })

  const style = document.querySelector('style[data-dsc-usage-style]')
  assert.ok(style)
  assert.match(style.textContent ?? '', /\[data-dsc-usage-seat\]/)
  assert.match(style.textContent ?? '', /\.dsc-usage-cell/)
  // The seat is the Composer column and the card starts on its leading edge,
  // so the card cannot drift to a centred width of its own.
  assert.match(
    style.textContent ?? '',
    /\[data-dsc-usage-seat\] \{[^}]*width: min\(var\(--dsc-composer-width\), calc\(100% \+ 16px\)\);[^}]*align-self: center;[^}]*container-type: inline-size;/,
  )
  assert.match(style.textContent ?? '', /\.dsc-usage \{[^}]*width: 100%;[^}]*box-shadow: var\(--dsc-usage-shadow\);/)
  assert.match(
    style.textContent ?? '',
    /\.dsc-usage-board \{[^}]*grid-template-columns: minmax\(0, 1\.36fr\) minmax\(0, 1fr\);/,
  )
  assert.match(
    style.textContent ?? '',
    /\.dsc-usage-grid \{[^}]*grid-template-columns: auto repeat\(var\(--dsc-usage-weeks\), minmax\(0, var\(--dsc-usage-cell\)\)\);/,
  )
  assert.match(
    style.textContent ?? '',
    /@container \(max-width: 640px\) \{[\s\S]*?width: min\(100%, clamp\(256px, 60cqi, 344px\)\);[\s\S]*?\.dsc-usage-board \{[^}]*display: none;[\s\S]*?\.dsc-usage-narrow \{[^}]*display: flex;/,
  )
  assert.match(
    style.textContent ?? '',
    /\.dsc-usage-pulse-bars \{[^}]*grid-template-columns: repeat\(28, minmax\(0, 1fr\)\);[^}]*gap: 2px;/,
  )
  assert.doesNotMatch(style.textContent ?? '', /@media \(max-width: 560px\)/)
  assert.match(
    style.textContent ?? '',
    /\[data-dsc-usage-seat\]\[data-dsc-usage-height="compact"\] \.dsc-usage-main,[\s\S]*?display: none;/,
  )
  assert.match(
    style.textContent ?? '',
    /\[data-dsc-usage-seat\]\[data-dsc-usage-height="summary"\] \.dsc-usage-board \{[^}]*display: none;[\s\S]*?\[data-dsc-usage-seat\]\[data-dsc-usage-height="summary"\] \.dsc-usage-narrow \{[^}]*display: none;[\s\S]*?\[data-dsc-usage-seat\]\[data-dsc-usage-height="summary"\] \.dsc-usage-summary \{[^}]*display: flex;/,
  )
  assert.match(
    style.textContent ?? '',
    /@container \(max-width: 330px\) \{[\s\S]*?\.dsc-usage-board \{[^}]*display: none;[\s\S]*?\.dsc-usage-narrow \{[^}]*display: none;[\s\S]*?\.dsc-usage-summary \{[^}]*display: flex;/,
  )
  assert.match(style.textContent ?? '', /\.dsc-usage-ring \{[^}]*clip-path: circle\(50%\);/)
  assert.match(style.textContent ?? '', /\.dsc-usage-bar-tip \{[^}]*opacity: 0;/)
  assert.match(style.textContent ?? '', /\.dsc-usage-gridlines span \{[^}]*border-top: 1px solid var\(--dsc-border\);/)
  assert.match(
    style.textContent ?? '',
    /\.dsc-usage-gridlines span:last-child \{[^}]*border-top-color: var\(--dsc-border-strong\);/,
  )
  assert.doesNotMatch(style.textContent ?? '', /\.dsc-usage-gridlines span:first-child/)
  assert.match(
    style.textContent ?? '',
    /@property --dsc-ring-sweep \{[^}]*syntax: '<percentage>';[^}]*initial-value: 100%;/,
  )
  assert.match(
    style.textContent ?? '',
    /\.dsc-usage:not\(\[data-state="waiting"\]\) \.dsc-usage-ring::before \{[^}]*background: var\(--dsc-ring-fill\);[^}]*mask-image: conic-gradient\(from -90deg, black 0 var\(--dsc-ring-sweep\), transparent var\(--dsc-ring-sweep\) 100%\);/,
  )
  assert.match(style.textContent ?? '', /@keyframes dsc-usage-ring-sweep/)
  assert.match(style.textContent ?? '', /@keyframes dsc-usage-bar-rise/)
  assert.match(style.textContent ?? '', /@keyframes dsc-usage-cell-in/)
  assert.match(style.textContent ?? '', /\.dsc-usage-bar \{[^}]*transform-origin: bottom;/)
  const motion = (style.textContent ?? '').slice(
    (style.textContent ?? '').indexOf('@media (prefers-reduced-motion: no-preference)'),
  )
  assert.match(motion, /dsc-usage-ring-sweep 720ms cubic-bezier\(0\.22, 1, 0\.36, 1\) both/)
  assert.match(motion, /dsc-usage-bar-rise 520ms cubic-bezier\(0\.22, 1, 0\.36, 1\) both/)
  assert.match(motion, /dsc-usage-cell-in 180ms ease-out both/)
  assert.match(motion, /animation-delay: 70ms/)
  assert.match(style.textContent ?? '', /\[data-dsc-usage-seat\]\[data-dsc-whale-yield\] \.dsc-usage \{[^}]*opacity: 0\.08;/)
  assert.match(style.textContent ?? '', /\[data-dsc-usage-seat\]\[data-dsc-whale-yield\]:hover \.dsc-usage \{[^}]*opacity: 1;/)
  assert.match(style.textContent ?? '', /\[data-dsc-usage-seat\]\[data-dsc-whale-yield\]:focus-within \.dsc-usage \{[^}]*opacity: 1;/)
  assert.match(motion, /\[data-dsc-usage-seat\] \.dsc-usage \{[^}]*transition:/)
  assert.doesNotMatch(style.textContent ?? '', /\.dsc-usage-values/)
  assert.equal(document.querySelector(`[${USAGE_SEAT_ATTR}]`), null)

  for (const disposer of disposers.splice(0).reverse()) disposer()
  assert.equal(document.querySelector('style[data-dsc-usage-style]'), null)
})

function whaleHeroDom(options: { whale?: boolean; reducedMotion?: boolean } = {}) {
  const dom = new JSDOM(
    `<!doctype html><html><body>
      <div class="outside"></div>
      <div data-conversation-content="" data-content-phase="hero">
        <div class="whale-layer">
          ${options.whale === false ? '' : '<canvas data-home-whale="" aria-hidden="true"></canvas>'}
          <div data-conversation-scroll="">
            <div data-composer-seat="">
              <div class="an3WzG_composerStack an3WzG_composerHero">
                <div class="WOwLGG_root">
                  <div class="WOwLGG_stack">
                    <div class="WOwLGG_headline">Hello</div>
                    <div class="WOwLGG_body">
                      <div ${USAGE_SEAT_ATTR}="">
                        <section class="dsc-usage" data-dsc-usage-card="">
                          <div class="card-inner">Usage</div>
                        </section>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="blank-band"></div>
                <div class="an3WzG_heroWorkspaceRow"><button type="button">Workspace</button></div>
                <div data-composer-card=""><textarea></textarea></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </body></html>`,
    { url: 'http://localhost/', pretendToBeVisual: true },
  )
  let reduced = options.reducedMotion === true
  const listeners = new Set<() => void>()
  dom.window.matchMedia = ((query: string) => ({
    get matches() {
      return query.includes('prefers-reduced-motion') ? reduced : false
    },
    media: query,
    addEventListener(_type: string, listener: () => void) { listeners.add(listener) },
    removeEventListener(_type: string, listener: () => void) { listeners.delete(listener) },
  })) as unknown as typeof dom.window.matchMedia
  return {
    dom,
    document: dom.window.document,
    setReducedMotion(next: boolean) {
      reduced = next
      for (const listener of listeners) listener()
    },
  }
}

function clickOn(target: Element, button = 0): void {
  const view = target.ownerDocument.defaultView
  assert.ok(view)
  target.dispatchEvent(new view.MouseEvent('click', { bubbles: true, cancelable: true, button }))
}

test('the usage card yields during a blank-space whale click and restores after the window', async () => {
  const { document } = whaleHeroDom()
  const seat = document.querySelector<HTMLElement>(`[${USAGE_SEAT_ATTR}]`)
  const blank = document.querySelector('.blank-band')
  const card = document.querySelector('.card-inner')
  const frame = document.querySelector('.whale-layer')
  const button = document.querySelector('button')
  const composer = document.querySelector('[data-composer-card]')
  const outside = document.querySelector('.outside')
  assert.ok(seat && blank && card && frame && button && composer && outside)

  let hostFrameClicks = 0
  frame.addEventListener('click', () => { hostFrameClicks += 1 })

  const dispose = mountWhaleYield(document, seat, { durationMs: 60 })

  /* Clicking inside the usage card stops before the host whale frame and never yields. */
  clickOn(card)
  assert.equal(hostFrameClicks, 0)
  assert.equal(seat.hasAttribute(WHALE_YIELD_ATTR), false)

  /* Controls, composer card, secondary buttons and outside clicks never yield. */
  clickOn(button)
  clickOn(composer)
  clickOn(blank, 2)
  clickOn(outside)
  assert.equal(seat.hasAttribute(WHALE_YIELD_ATTR), false)

  /* A primary blank-space click reaches the host frame and yields the card. */
  const beforeBlank = hostFrameClicks
  clickOn(blank)
  assert.equal(hostFrameClicks, beforeBlank + 1)
  assert.equal(seat.hasAttribute(WHALE_YIELD_ATTR), true)

  /* Repeated clicks during playback do not extend the yield window. */
  await new Promise(resolve => setTimeout(resolve, 35))
  clickOn(blank)
  await new Promise(resolve => setTimeout(resolve, 40))
  assert.equal(seat.hasAttribute(WHALE_YIELD_ATTR), false)

  dispose()
})

test('whale yield stays inert without a host whale canvas or under reduced motion', () => {
  const withoutWhale = whaleHeroDom({ whale: false })
  const seatA = withoutWhale.document.querySelector<HTMLElement>(`[${USAGE_SEAT_ATTR}]`)
  const blankA = withoutWhale.document.querySelector('.blank-band')
  assert.ok(seatA && blankA)
  const disposeA = mountWhaleYield(withoutWhale.document, seatA, { durationMs: 60 })
  clickOn(blankA)
  assert.equal(seatA.hasAttribute(WHALE_YIELD_ATTR), false)
  disposeA()

  const reduced = whaleHeroDom({ reducedMotion: true })
  const seatB = reduced.document.querySelector<HTMLElement>(`[${USAGE_SEAT_ATTR}]`)
  const blankB = reduced.document.querySelector('.blank-band')
  assert.ok(seatB && blankB)
  const disposeB = mountWhaleYield(reduced.document, seatB, { durationMs: 60 })
  clickOn(blankB)
  assert.equal(seatB.hasAttribute(WHALE_YIELD_ATTR), false)

  /* Enabling reduced motion mid-yield restores the card immediately. */
  reduced.setReducedMotion(false)
  clickOn(blankB)
  assert.equal(seatB.hasAttribute(WHALE_YIELD_ATTR), true)
  reduced.setReducedMotion(true)
  assert.equal(seatB.hasAttribute(WHALE_YIELD_ATTR), false)

  /* Teardown clears an active yield immediately. */
  reduced.setReducedMotion(false)
  clickOn(blankB)
  assert.equal(seatB.hasAttribute(WHALE_YIELD_ATTR), true)
  disposeB()
  assert.equal(seatB.hasAttribute(WHALE_YIELD_ATTR), false)
})

test('levelOf keeps a quiet day empty and the busiest day on the top step', () => {
  assert.equal(levelOf(0, 100), 0)
  assert.equal(levelOf(1, 100), 1)
  assert.equal(levelOf(100, 100), 4)
  assert.equal(formatTokens(0), '0')
  assert.equal(formatTokens(963_600), '963.6k')
  assert.equal(formatTokens(1_200_000), '1.2M')
  assert.equal(formatTokens(1_800_000_000), '1.8B')
})

test('usage seat tracks free hero height into full, compact, tight and summary tiers', async () => {
  assert.equal(usageHeightTier(420), 'full')
  assert.equal(usageHeightTier(320), 'compact')
  assert.equal(usageHeightTier(230), 'tight')
  assert.equal(usageHeightTier(180), 'summary')

  const dom = new JSDOM(
    `<!doctype html><html><body>
      <div data-conversation-scroll="">
        <div data-composer-seat="">
          <div class="an3WzG_composerHero">
            <div class="WOwLGG_root">
              <div class="WOwLGG_stack">
                <div class="WOwLGG_headline">Hello</div>
                <div class="WOwLGG_body"></div>
              </div>
            </div>
            <div class="an3WzG_heroWorkspaceRow"></div>
            <div data-composer-card=""></div>
          </div>
        </div>
      </div>
    </body></html>`,
    { url: 'http://localhost/', pretendToBeVisual: true },
  )
  const { document } = dom.window
  const scroll = document.querySelector<HTMLElement>('[data-conversation-scroll]')!
  const headline = document.querySelector<HTMLElement>('.WOwLGG_headline')!
  const workspaceRow = document.querySelector<HTMLElement>('.an3WzG_heroWorkspaceRow')!
  const composerCard = document.querySelector<HTMLElement>('[data-composer-card]')!

  let scrollHeight = 640
  const pinHeight = (el: HTMLElement, read: () => number) => {
    el.getBoundingClientRect = () => ({
      width: 770,
      height: read(),
      top: 0,
      left: 0,
      right: 770,
      bottom: read(),
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
  }
  pinHeight(scroll, () => scrollHeight)
  pinHeight(headline, () => 28)
  pinHeight(workspaceRow, () => 24)
  pinHeight(composerCard, () => 110)

  const callbacks: (() => void)[] = []
  ;(dom.window as unknown as { ResizeObserver?: unknown }).ResizeObserver = class {
    constructor(cb: () => void) {
      callbacks.push(cb)
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  let seat: HTMLElement | null = null
  const dispose = mountUsageSeat(document, { onSeat(next) { seat = next } }, () => {})
  assert.ok(seat)
  const mountedSeat = seat as HTMLElement
  // 640 - (24 + 110) - (28 + 26) = 452 -> full
  assert.equal(mountedSeat.getAttribute(USAGE_HEIGHT_ATTR), 'full')

  // 500 - 134 - 54 = 312 -> compact (single 7-day bar chart)
  scrollHeight = 500
  for (const cb of callbacks) cb()
  await new Promise(resolve => setTimeout(resolve, 30))
  assert.equal(mountedSeat.getAttribute(USAGE_HEIGHT_ATTR), 'compact')

  // 420 - 134 - 54 = 232 -> tight (tighter 7-day bar chart)
  scrollHeight = 420
  for (const cb of callbacks) cb()
  await new Promise(resolve => setTimeout(resolve, 30))
  assert.equal(mountedSeat.getAttribute(USAGE_HEIGHT_ATTR), 'tight')

  // 360 - 134 - 54 = 172 -> summary strip
  scrollHeight = 360
  for (const cb of callbacks) cb()
  await new Promise(resolve => setTimeout(resolve, 30))
  assert.equal(mountedSeat.getAttribute(USAGE_HEIGHT_ATTR), 'summary')

  dispose()
  assert.equal(mountedSeat.hasAttribute(USAGE_HEIGHT_ATTR), false)
})
