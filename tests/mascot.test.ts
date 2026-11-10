import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { JSDOM } from 'jsdom'
import type { MascotReading, MascotSignalsPort, MascotState } from '../src/client/contracts/mascot.ts'
import { DEFAULT_FEATURE_FLAGS, FEATURE_TOGGLES } from '../src/client/contracts/settings.ts'
import { mountMascotSeat } from '../src/client/features/mascot/mascot-seat.ts'
import { createMascotSignals } from '../src/client/compat/mascot-signals.ts'
import { VISUAL_FEATURES } from '../src/client/features/index.ts'
import { mascotFeature } from '../src/client/features/mascot/mount.ts'
import { mascotManifest, resolveMascotAssets } from '../src/client/features/mascot/assets.ts'
import { createMascotPlayer } from '../src/client/features/mascot/player.ts'
import { freshMascotStage, MIN_SHOW_MS, SLEEP_AFTER_MS, stepMascotStage } from '../src/client/features/mascot/stage.ts'
import type { MascotAssetUrls } from '../src/client/features/mascot/assets.ts'
import type { RuntimeHostContext } from '../src/client/compat/host/context.ts'

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

function reading(level: MascotReading['level'], moment: MascotReading['moment'] = null, sessionId: string | null = 's1'): MascotReading {
  return { sessionId, level, moment }
}

test('stage keeps a state for a minimum time and promotes higher levels immediately', () => {
  const stage = freshMascotStage(0)
  assert.equal(stepMascotStage(stage, reading('idle'), 0).state, 'idle')

  const working = stepMascotStage(stage, reading('working'), 10)
  assert.equal(working.state, 'working')
  assert.equal(working.changed, true)

  /* Back to idle too soon: working keeps the seat and the timer defers the swap. */
  const held = stepMascotStage(stage, reading('idle'), 100)
  assert.equal(held.state, 'working')
  assert.equal(held.changed, false)
  assert.equal(held.nextAt, 10 + MIN_SHOW_MS)

  assert.equal(stepMascotStage(stage, reading('idle'), 10 + MIN_SHOW_MS).state, 'idle')
})

test('stage promotes thinking to working without waiting', () => {
  const stage = freshMascotStage(0)
  stepMascotStage(stage, reading('thinking'), 0)
  const step = stepMascotStage(stage, reading('working'), 50)
  assert.equal(step.state, 'working')
  assert.equal(step.changed, true)
})

test('stage falls asleep after a quiet minute and wakes on activity', () => {
  const stage = freshMascotStage(0)
  stepMascotStage(stage, reading('idle'), 0)
  assert.equal(stepMascotStage(stage, reading('idle'), SLEEP_AFTER_MS - 1).state, 'idle')
  assert.equal(stepMascotStage(stage, reading('idle'), SLEEP_AFTER_MS).state, 'sleeping')
  assert.equal(stepMascotStage(stage, reading('thinking'), SLEEP_AFTER_MS + 10).state, 'thinking')
})

test('stage holds an error moment for its holdMs and re-triggers on a new sequence', () => {
  const stage = freshMascotStage(0)
  const first = stepMascotStage(stage, reading('idle', { state: 'error', holdMs: 100, seq: 1 }), 10)
  assert.equal(first.state, 'error')
  assert.equal(stepMascotStage(stage, reading('idle', { state: 'error', holdMs: 100, seq: 1 }), 50).state, 'error')
  const after = stepMascotStage(stage, reading('idle', { state: 'error', holdMs: 100, seq: 1 }), 111)
  assert.equal(after.state, 'idle')

  const second = stepMascotStage(stage, reading('idle', { state: 'error', holdMs: 100, seq: 2 }), 120)
  assert.equal(second.state, 'error')
  assert.equal(second.changed, true)
})

test('the manifest exposes five states and the generated clips are content-addressed', () => {
  const states = Object.keys(mascotManifest.states) as MascotState[]
  assert.deepEqual(states.sort(), ['error', 'idle', 'sleeping', 'thinking', 'working'])
  assert.equal(mascotManifest.cell.width, 192)
  assert.equal(mascotManifest.cell.height, 208)

  for (const state of states) {
    const entry = mascotManifest.states[state]
    const webp = readFileSync(join(ROOT, 'assets', 'mascot', entry.webp))
    const still = readFileSync(join(ROOT, 'assets', 'mascot', entry.still))
    assert.equal(entry.frames, 8)
    assert.ok(entry.durationMs > 0)
    assert.equal(webp.subarray(0, 4).toString('ascii'), 'RIFF')
    assert.equal(webp.subarray(8, 12).toString('ascii'), 'WEBP')
    assert.equal(webp.subarray(12, 16).toString('ascii'), 'VP8X')
    assert.equal((still[16] ?? 0) * 256 * 256 * 256 + (still[17] ?? 0) * 65536 + (still[18] ?? 0) * 256 + (still[19] ?? 0), 192)
    assert.equal((still[20] ?? 0) * 256 * 256 * 256 + (still[21] ?? 0) * 65536 + (still[22] ?? 0) * 256 + (still[23] ?? 0), 208)

    for (const [name, bytes] of [[entry.webp, webp], [entry.still, still]] as const) {
      const match = /^(?:[a-z]+)-([0-9a-f]{12})\.(?:webp|png)$/.exec(name)
      assert.ok(match, `${name} carries a content hash`)
      assert.equal(createHash('sha1').update(bytes).digest('hex').slice(0, 12), match[1])
    }
  }
})

test('asset references are package paths with the same content hashes', () => {
  const urls = resolveMascotAssets(reference => reference)
  for (const [state, entry] of Object.entries(mascotManifest.states)) {
    const assets = urls[state as MascotState]
    assert.ok(assets.webp.endsWith(entry.webp))
    assert.ok(assets.still.endsWith(entry.still))
    assert.ok(assets.webp.startsWith('plugins/dsh-deepclaude/assets/mascot/'))
  }
})

test('the feature stays off when the loader has no package-asset carrier', () => {
  const document = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' }).window.document
  const cleanups: (() => void)[] = []
  mascotFeature.install({
    document,
    logger: { error: () => {} },
    cleanup: { add: (disposer: () => void) => cleanups.push(disposer) },
    host: { mascotSignals: fakeSignals(reading('idle')) },
  } as unknown as Parameters<typeof mascotFeature.install>[0])
  assert.equal(document.querySelector('style[data-dsc-mascot-style]'), null)
  assert.equal(cleanups.length, 0)
})

test('the mascot feature is a default-on composer toggle', () => {
  assert.ok(VISUAL_FEATURES.some(feature => feature.id === 'mascot'))
  assert.equal(mascotFeature.id, 'mascot')
  assert.ok(FEATURE_TOGGLES.some(toggle => toggle.id === 'mascot' && toggle.group === 'composer'))
  assert.equal(DEFAULT_FEATURE_FLAGS.mascot, true)
})

function fakeSignals(initial: MascotReading): MascotSignalsPort & { emit(next: MascotReading): void } {
  let current = initial
  const listeners = new Set<() => void>()
  return {
    read: () => current,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    emit(next) {
      current = next
      for (const listener of [...listeners]) listener()
    },
  }
}

const ASSETS: MascotAssetUrls = {
  idle: { webp: 'idle.webp', still: 'idle.png' },
  working: { webp: 'working.webp', still: 'working.png' },
  thinking: { webp: 'thinking.webp', still: 'thinking.png' },
  sleeping: { webp: 'sleeping.webp', still: 'sleeping.png' },
  error: { webp: 'error.webp', still: 'error.png' },
}

function playerDocument(): Document {
  return new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost/',
    pretendToBeVisual: true,
  }).window.document
}

test('player swaps the clip, follows reduced motion and leaves on unmount', () => {
  const document = playerDocument()
  const signals = fakeSignals(reading('idle'))
  const player = createMascotPlayer({ document, signals, assets: ASSETS, reducedMotion: false })
  const seat = document.createElement('div')
  document.body.append(seat)
  player.mount(seat)

  const image = seat.querySelector('img')
  assert.ok(image)
  assert.equal(image.getAttribute('src'), 'idle.webp')
  assert.equal(seat.querySelector('.dsc-mascot')?.getAttribute('data-state'), 'idle')

  signals.emit(reading('working'))
  assert.equal(image.getAttribute('src'), 'working.webp')

  player.setReducedMotion(true)
  assert.equal(image.getAttribute('src'), 'working.png')

  player.setReducedMotion(false)
  assert.equal(image.getAttribute('src'), 'working.webp')

  player.unmount()
  assert.equal(seat.querySelector('img'), null)
  player.dispose()
})

test('player falls back to the still frame when the clip fails', () => {
  const document = playerDocument()
  const signals = fakeSignals(reading('idle'))
  const player = createMascotPlayer({ document, signals, assets: ASSETS, reducedMotion: false })
  const seat = document.createElement('div')
  document.body.append(seat)
  player.mount(seat)
  const image = seat.querySelector('img')
  assert.ok(image)
  image.dispatchEvent(new document.defaultView!.Event('error'))
  assert.equal(image.getAttribute('src'), 'idle.png')
  player.dispose()
})

test('the seat stands above the composer card, stays on narrow windows, and cleans up', async () => {
  const dom = new JSDOM(
    '<!doctype html><html><body><div data-composer-card></div></body></html>',
    { url: 'http://localhost/', pretendToBeVisual: true },
  )
  const document = dom.window.document
  const view = dom.window
  Object.defineProperty(view, 'innerWidth', { value: 1440, configurable: true })
  Object.defineProperty(view, 'innerHeight', { value: 900, configurable: true })
  const card = document.querySelector('[data-composer-card]') as HTMLElement
  card.getBoundingClientRect = () => ({ left: 351, top: 580, right: 1121, bottom: 700, width: 770, height: 120, x: 351, y: 580, toJSON() { return {} } })

  const seats: (HTMLElement | null)[] = []
  const dispose = mountMascotSeat(document, error => { throw error }, seat => seats.push(seat))
  await new Promise(resolve => setTimeout(resolve, 24))

  const seat = document.querySelector<HTMLElement>('[data-dsc-mascot-seat]')
  assert.ok(seat)
  /* Right-aligned to the card, bottom four pixels overlapping its top edge. */
  assert.equal(seat.style.left, '1017px')
  assert.equal(seat.style.top, '480px')
  assert.equal(seat.style.getPropertyValue('--dsc-mascot-width'), '96px')
  assert.equal(seat.style.getPropertyValue('--dsc-mascot-height'), '104px')
  assert.deepEqual(seats.map(value => value !== null), [true])

  /* A narrow window and an open right panel keep the mascot; only the card matters. */
  Object.defineProperty(view, 'innerWidth', { value: 1024, configurable: true })
  card.getBoundingClientRect = () => ({ left: 127, top: 580, right: 897, bottom: 700, width: 770, height: 120, x: 127, y: 580, toJSON() { return {} } })
  view.dispatchEvent(new view.Event('resize'))
  await new Promise(resolve => setTimeout(resolve, 24))
  assert.equal(seat.style.left, '793px')
  assert.equal(seat.style.top, '480px')
  assert.ok(seat.isConnected)

  /* A hidden Composer (for example while the host's fullscreen right panel
     covers the centre) must take the mascot with it. */
  card.style.visibility = 'hidden'
  view.dispatchEvent(new view.Event('resize'))
  await new Promise(resolve => setTimeout(resolve, 24))
  assert.equal(document.querySelector('[data-dsc-mascot-seat]'), null)
  assert.equal(seats.at(-1), null)

  card.style.visibility = 'visible'
  view.dispatchEvent(new view.Event('resize'))
  await new Promise(resolve => setTimeout(resolve, 24))
  assert.ok(document.querySelector('[data-dsc-mascot-seat]'))

  /* No room above the card: hide rather than covering the header. */
  card.getBoundingClientRect = () => ({ left: 127, top: 96, right: 897, bottom: 216, width: 770, height: 120, x: 127, y: 96, toJSON() { return {} } })
  view.dispatchEvent(new view.Event('resize'))
  await new Promise(resolve => setTimeout(resolve, 24))
  assert.equal(document.querySelector('[data-dsc-mascot-seat]'), null)
  assert.equal(seats.at(-1), null)

  dispose()
  assert.equal(document.querySelector('[data-dsc-mascot-seat]'), null)
})

test('the seat stands on the hero workspace row, not on the card below it', async () => {
  const dom = new JSDOM(
    '<!doctype html><html><body><div class="an3WzG_heroWorkspaceRow"></div><div data-composer-card></div></body></html>',
    { url: 'http://localhost/', pretendToBeVisual: true },
  )
  const document = dom.window.document
  const view = dom.window
  Object.defineProperty(view, 'innerWidth', { value: 1440, configurable: true })
  Object.defineProperty(view, 'innerHeight', { value: 900, configurable: true })
  const card = document.querySelector('[data-composer-card]') as HTMLElement
  const row = document.querySelector('[class*="_heroWorkspaceRow"]') as HTMLElement
  card.getBoundingClientRect = () => ({ left: 351, top: 580, right: 1121, bottom: 700, width: 770, height: 120, x: 351, y: 580, toJSON() { return {} } })
  /* The hero row is the composer's real top edge: the branch/worktree chips
     sit there, above the card, and the mascot must not paint across them. */
  row.getBoundingClientRect = () => ({ left: 351, top: 520, right: 1121, bottom: 547, width: 770, height: 27, x: 351, y: 520, toJSON() { return {} } })

  const seats: (HTMLElement | null)[] = []
  const dispose = mountMascotSeat(document, error => { throw error }, seat => seats.push(seat))
  await new Promise(resolve => setTimeout(resolve, 24))

  const seat = document.querySelector<HTMLElement>('[data-dsc-mascot-seat]')
  assert.ok(seat)
  /* Right-aligned to the row, overlapping the row's top edge by four pixels. */
  assert.equal(seat.style.left, '1017px')
  assert.equal(seat.style.top, '420px')

  /* A row the host has not laid out yet keeps the card as the edge. */
  row.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON() { return {} } })
  view.dispatchEvent(new view.Event('resize'))
  await new Promise(resolve => setTimeout(resolve, 24))
  assert.equal(seat.style.top, '480px')

  dispose()
})

/* The seat reads the browser globals the plugin runs with; Node has none of
   them, so a test that exercises its observer installs the window's own. */
function installGlobals(dom: JSDOM): () => void {
  const scope = globalThis as unknown as Record<string, unknown>
  const names = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node'] as const
  const saved = names.map(name => [name, scope[name]] as const)
  scope.window = dom.window
  scope.document = dom.window.document
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.HTMLElement = dom.window.HTMLElement
  scope.Node = dom.window.Node
  return () => { for (const [name, value] of saved) scope[name] = value }
}

test('the seat follows a shell track animation that moves the composer without resizing it', async () => {
  /* A side panel opens by re-writing the shell frame's grid tracks. The composer
     keeps its width, so neither the card nor the row resizes, and the frame's
     track attributes are the only sign that the layout is moving. */
  const dom = new JSDOM(
    '<!doctype html><html><body><div data-slot="root"><div id="frame" style="display:grid;grid-template-columns:0px 1fr 0px">'
    + '<div class="mP3x-q_centerCol"><div class="mP3x-q_heroWorkspaceRow"></div><div data-composer-card></div></div></div></div></body></html>',
    { url: 'http://localhost/', pretendToBeVisual: true },
  )
  const document = dom.window.document
  const view = dom.window
  Object.defineProperty(view, 'innerWidth', { value: 1440, configurable: true })
  Object.defineProperty(view, 'innerHeight', { value: 900, configurable: true })
  const frame = document.querySelector('#frame') as HTMLElement
  const card = document.querySelector('[data-composer-card]') as HTMLElement
  const row = document.querySelector('[class*="_heroWorkspaceRow"]') as HTMLElement
  card.getBoundingClientRect = () => ({ left: 351, top: 580, right: 1121, bottom: 700, width: 770, height: 120, x: 351, y: 580, toJSON() { return {} } })
  let rowRight = 1121
  row.getBoundingClientRect = () => ({ left: rowRight - 770, top: 520, right: rowRight, bottom: 547, width: 770, height: 27, x: rowRight - 770, y: 520, toJSON() { return {} } })

  const restore = installGlobals(dom)
  try {
    const seats: (HTMLElement | null)[] = []
    const dispose = mountMascotSeat(document, error => { throw error }, seat => seats.push(seat))
    await new Promise(resolve => setTimeout(resolve, 24))

    const seat = document.querySelector<HTMLElement>('[data-dsc-mascot-seat]')
    assert.ok(seat)
    assert.equal(seat.style.left, '1017px')

    /* The sidebar track opens: 282 px less room on the left, so the centred card
       slides 141 px right while keeping its width. No click, scroll or resize
       follows the toggle; the seat has to follow it on its own. */
    frame.setAttribute('data-animating', '')
    rowRight = 1262
    await new Promise(resolve => setTimeout(resolve, 24))
    assert.equal(seat.style.left, '1158px')

    /* Closing the track must return the seat to where it started. */
    frame.removeAttribute('data-animating')
    rowRight = 1121
    await new Promise(resolve => setTimeout(resolve, 24))
    assert.equal(seat.style.left, '1017px')

    dispose()
  } finally {
    restore()
  }
})

test('the seat observes the column that carries the composer', async () => {
  /* The shell animates grid tracks, so the column around the composer is the one
     box that resizes frame by frame while a panel opens or closes. JSDOM has no
     ResizeObserver: stand one in and check the seat asks it for that column. */
  const dom = new JSDOM(
    '<!doctype html><html><body><div data-slot="root"><div id="frame">'
    + '<div id="column" class="mP3x-q_centerCol"><div class="mP3x-q_heroWorkspaceRow"></div><div data-composer-card></div></div></div></div></body></html>',
    { url: 'http://localhost/', pretendToBeVisual: true },
  )
  const document = dom.window.document
  const view = dom.window
  Object.defineProperty(view, 'innerWidth', { value: 1440, configurable: true })
  Object.defineProperty(view, 'innerHeight', { value: 900, configurable: true })
  const column = document.querySelector('#column') as HTMLElement
  const card = document.querySelector('[data-composer-card]') as HTMLElement
  const row = document.querySelector('[class*="_heroWorkspaceRow"]') as HTMLElement
  card.getBoundingClientRect = () => ({ left: 351, top: 580, right: 1121, bottom: 700, width: 770, height: 120, x: 351, y: 580, toJSON() { return {} } })
  let rowRight = 1121
  row.getBoundingClientRect = () => ({ left: rowRight - 770, top: 520, right: rowRight, bottom: 547, width: 770, height: 27, x: rowRight - 770, y: 520, toJSON() { return {} } })

  const observed = new Set<Element>()
  const callbacks: (() => void)[] = []
  class FakeResizeObserver {
    constructor(callback: () => void) { callbacks.push(callback) }
    observe(node: Element): void { observed.add(node) }
    unobserve(node: Element): void { observed.delete(node) }
    disconnect(): void { callbacks.length = 0 }
  }
  const restore = installGlobals(dom)
  const scope = globalThis as unknown as Record<string, unknown>
  const previousObserver = scope.ResizeObserver
  scope.ResizeObserver = FakeResizeObserver
  try {
    const dispose = mountMascotSeat(document, error => { throw error }, () => {})
    await new Promise(resolve => setTimeout(resolve, 24))
    assert.ok(observed.has(column))
    const seat = document.querySelector<HTMLElement>('[data-dsc-mascot-seat]')
    assert.ok(seat)
    assert.equal(seat.style.left, '1017px')

    /* The track resized: the seat re-measures from the observer alone. */
    rowRight = 1262
    for (const callback of callbacks) callback()
    await new Promise(resolve => setTimeout(resolve, 24))
    assert.equal(seat.style.left, '1158px')

    dispose()
  } finally {
    scope.ResizeObserver = previousObserver
    restore()
  }
})

function fakeStore<T>(initial: T): {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
  set(value: T): void
} {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => value,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(next) {
      value = next
      for (const listener of [...listeners]) listener()
    },
  }
}

test('signals map session status, turn activity and error feed entries', () => {
  const document = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' }).window.document
  document.body.setAttribute('data-conversation-session', 's1')

  const status = fakeStore(new Map<string, { running?: boolean; pendingInteraction?: { kind: string } }>([
    ['s1', { running: true }],
  ]))
  const list = fakeStore({ ids: ['s1'], byId: { s1: { running: true } } })
  const feed = fakeStore<unknown>({ entries: [] })
  const chat = fakeStore<unknown>(null)

  const context = {
    uiSession: { sessionStatus: status, currentSessionId: 's1' },
    sessions: {
      list,
      binding: (id: string) => id === 's1' ? { eventSource: feed } : null,
    },
    uiConversation: {
      binding: (id: string) => id === 's1' ? { target: () => ({ getSnapshot: () => chat.getSnapshot(), subscribe: chat.subscribe }) } : null,
    },
  } as unknown as RuntimeHostContext

  const signals = createMascotSignals(context, document)
  assert.equal(signals.read().level, 'thinking')

  status.set(new Map([['s1', { running: true, pendingInteraction: { kind: 'approval' } }]]))
  assert.equal(signals.read().level, 'thinking')
  status.set(new Map([['s1', { running: true }]]))

  chat.set({
    timeline: {
      turnOrder: [1],
      turns: new Map([[1, {
        turn: 1,
        status: 'open',
        steps: [{ status: 'running', data: new Map([['assistant-step', { blocks: [{ kind: 'reasoning' }] }]]) }],
      }]]),
    },
  })
  assert.equal(signals.read().level, 'thinking')

  chat.set({
    timeline: {
      turnOrder: [1],
      turns: new Map([[1, {
        turn: 1,
        status: 'open',
        steps: [{ status: 'running', data: new Map([['assistant-step', { blocks: [{ kind: 'text' }] }]]) }],
      }]]),
    },
  })
  assert.equal(signals.read().level, 'working')

  chat.set({ timeline: { turnOrder: [1], turns: new Map([[1, { turn: 1, status: 'open', steps: [] }]]) }, legacy: { runningCalls: [{ turn: 1 }] } })
  assert.equal(signals.read().level, 'working')

  feed.set({ entries: [], change: { kind: 'append', entries: [{ type: 'event', event: { type: 'tool/result', data: { message: { isError: true }, error: { name: 'Error' } } } }] } })
  const error = signals.read()
  assert.equal(error.moment?.state, 'error')
  assert.equal(error.moment?.holdMs, 4_800)
  const seq = error.moment?.seq

  feed.set({ entries: [], change: { kind: 'replace', entries: [{ type: 'event', event: { type: 'tool/result', data: { message: { isError: true }, error: { name: 'Error' } } } }] } })
  assert.equal(signals.read().moment?.seq, seq)

  feed.set({ entries: [], change: { kind: 'append', entries: [{ type: 'event', event: { type: 'tool/result', data: { message: { isError: true }, error: { name: 'AbortError' } } } }] } })
  assert.equal(signals.read().moment?.seq, seq)

  feed.set({ entries: [], change: { kind: 'append', entries: [{ type: 'event', event: { type: 'turn/end', data: { reason: { kind: 'error' } } } }] } })
  assert.ok((signals.read().moment?.seq ?? 0) > (seq ?? 0))
})

test('signals count only top-level running sessions on the hero page', () => {
  const document = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' }).window.document
  const status = fakeStore(new Map<string, { running?: boolean }>())
  const list = fakeStore({
    ids: ['top', 'child'],
    byId: { top: { running: true, origin: 'user' }, child: { running: true, origin: 'subagent' } },
  })
  const signals = createMascotSignals({
    uiSession: { sessionStatus: status, currentSessionId: null },
    sessions: { list },
  } as unknown as RuntimeHostContext, document)
  assert.equal(signals.read().level, 'working')
})

test('the mascot assets and sources are present on disk', () => {
  assert.ok(existsSync(join(ROOT, 'docs', 'gifs', 'mascot.json')))
  for (const entry of Object.values(mascotManifest.states)) {
    assert.ok(existsSync(join(ROOT, 'assets', 'mascot', entry.webp)))
    assert.ok(existsSync(join(ROOT, 'assets', 'mascot', entry.still)))
  }
})

