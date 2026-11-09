import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { createHostServices } from '../src/client/compat/host-services.ts'
import type { RuntimeHostContext } from '../src/client/compat/host/context.ts'
import { composerModelFeature } from '../src/client/features/composer-model/mount.ts'
import type {
  ComposerModelPort, ComposerModelSurfacePort, ModelSnapshot,
} from '../src/client/contracts/composer-model.ts'
import { composerEffortFeature } from '../src/client/features/composer-effort/mount.ts'
import type {
  ComposerEffortPort, ComposerEffortSurfacePort, EffortSnapshot,
} from '../src/client/contracts/composer-effort.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const BUNDLE_BUDGET = 1.5 * 1024 * 1024
const bundlePath = resolve('lib/client.js')

function createDocument(html: string) {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, { url: 'http://localhost/' })
  Object.assign(globalThis, { window: dom.window, document: dom.window.document })
  const elementProto = dom.window.Element.prototype as unknown as {
    attachEvent?: (...args: unknown[]) => void
    detachEvent?: (...args: unknown[]) => void
  }
  if (elementProto.attachEvent === undefined) elementProto.attachEvent = () => {}
  if (elementProto.detachEvent === undefined) elementProto.detachEvent = () => {}
  return dom.window.document
}

function createHarness() {
  const disposers: (() => void)[] = []
  const logger: ThemeLogger = { error() {} }
  const ctx: ThemeHostContext = {
    effect(run) {
      const disposer = run()
      if (typeof disposer === 'function') disposers.push(disposer)
    },
    logger,
  }
  return { ctx, logger, dispose() { for (const disposer of disposers.splice(0).reverse()) disposer() } }
}

function modelPort(): ComposerModelPort {
  const selected = { id: 'a', provider: 'deepseek', name: 'DeepSeek Chat' }
  const snapshot: ModelSnapshot = {
    providers: [{ id: 'deepseek', name: 'DeepSeek', models: [selected, { id: 'b', provider: 'deepseek', name: 'DeepSeek Reasoner' }] }],
    selected,
  }
  return { getSnapshot: () => snapshot, subscribe: () => () => {}, select() {} }
}

function effortPort(): ComposerEffortPort {
  const snapshot: EffortSnapshot = {
    options: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }, { id: 'max', name: 'Max' }],
    selected: 'low',
  }
  return { getSnapshot: () => snapshot, subscribe: () => () => {}, select() {} }
}

function modelSurface(document: Document): ComposerModelSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector('[data-slot="conversation.input.model"]')
      if (host === null) return () => {}
      host.append(element)
      return () => element.remove()
    },
  }
}

function effortSurface(document: Document): ComposerEffortSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector('[data-slot="conversation.input.effort"]')
      if (host === null) return () => {}
      host.append(element)
      return () => element.remove()
    },
  }
}

test('built client bundle stays within budget and adds no forbidden registration', { skip: !existsSync(bundlePath) }, () => {
  const code = readFileSync(bundlePath, 'utf8')
  assert.ok(Buffer.byteLength(code) < BUNDLE_BUDGET, `bundle is ${Buffer.byteLength(code)} bytes`)
  for (const needle of ['sidebarRightTabs.register', '.registerTab(', '.registerFileViewer(', 'urlTarget']) {
    assert.equal(code.includes(needle), false, `bundle contains forbidden registration: ${needle}`)
  }
  const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as {
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
  const dependencies = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
  assert.deepEqual(dependencies.filter(name => /playwright/i.test(name)), [])
})

test('the dsh engine range admits a host patch without pinning one build', () => {
  const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as {
    engines?: Record<string, string>
  }
  const range = pkg.engines?.dsh ?? ''
  assert.match(range, /^>=\d[^\s]* <\d[^\s]*$/, `engines.dsh must be a bounded range, not one build: ${range}`)
})

test('each host surface owns at most one observer and disconnects it', () => {
  const document = createDocument(`
    <aside data-slot="sidebar"><div><button data-row-key="session:s1">Alpha</button></div></aside>
    <main data-slot="main.conversation"></main>
    <header data-slot="conversation.header"></header>
  `)
  const view = document.defaultView as unknown as { MutationObserver: unknown }
  class TrackingObserver {
    static constructed = 0
    static live = 0
    private disconnected = false
    constructor(_callback: MutationCallback) {
      TrackingObserver.constructed += 1
      TrackingObserver.live += 1
    }
    observe() {}
    disconnect() {
      if (this.disconnected) return
      this.disconnected = true
      TrackingObserver.live -= 1
    }
  }
  Object.defineProperty(view, 'MutationObserver', { configurable: true, value: TrackingObserver })

  const sessions = {
    ids: ['s1'],
    byId: { s1: { displayTitle: 'Alpha', updatedAt: 1 } },
  }
  const workspaces = { items: [] as { workspaceId: string; title: string; path: string; sessionIds: readonly string[] }[] }
  const context: RuntimeHostContext = {
    sessions: { list: { getSnapshot: () => sessions, subscribe: () => () => {} } },
    workspaces: { list: { getSnapshot: () => workspaces, subscribe: () => () => {} } },
  }
  const services = createHostServices(context, document)
  assert.ok(services.sidebarGroupsSurface)
  assert.ok(services.conversationHeader)
  assert.ok(services.conversationNotices)
  assert.ok(services.conversationScroll)
  assert.ok(services.composerHostSurfaces)
  assert.equal(TrackingObserver.constructed, 0, 'observers must be lazy')

  const disposeGroupA = services.sidebarGroupsSurface.subscribe(() => {})
  const disposeGroupB = services.sidebarGroupsSurface.subscribe(() => {})
  assert.equal(TrackingObserver.constructed, 1, 'two listeners share one scope observer')
  const disposeHeader = services.conversationHeader.subscribe(() => {})
  const disposeNotices = services.conversationNotices.subscribe(() => {})
  const disposeScroll = services.conversationScroll.subscribe(() => {})
  const disposeComposerHost = services.composerHostSurfaces.subscribe(() => {})
  assert.equal(TrackingObserver.constructed, 5)
  assert.equal(TrackingObserver.live, 5)

  disposeGroupA()
  assert.equal(TrackingObserver.live, 5)
  disposeGroupB()
  assert.equal(TrackingObserver.live, 4)
  disposeHeader()
  disposeNotices()
  disposeScroll()
  disposeComposerHost()
  assert.equal(TrackingObserver.live, 0)
  assert.equal(TrackingObserver.constructed, 5)
})

test('model menu opens within the 50 ms interaction target', async t => {
  const document = createDocument('<div data-slot="conversation.input.model"></div>')
  const harness = createHarness()
  let dispose: (() => void) | undefined
  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [composerModelFeature],
      host: { composerModel: modelPort(), composerModelSurface: modelSurface(document) },
      logger: harness.logger,
    })
  })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)

  await act(async () => trigger.click())
  await act(async () => trigger.click())

  const started = performance.now()
  await act(async () => trigger.click())
  const elapsed = performance.now() - started
  assert.equal(trigger.getAttribute('aria-expanded'), 'true')
  t.diagnostic(`model menu open: ${elapsed.toFixed(1)} ms (jsdom proxy)`)
  assert.ok(elapsed < 50, `model menu open took ${elapsed.toFixed(1)} ms in jsdom`)
  act(() => dispose?.())
})

test('Effort surface mounts within the 50 ms open target after warm-up', async t => {
  const warmDocument = createDocument('<div data-slot="conversation.input.effort"></div>')
  const warmHarness = createHarness()
  let warmDispose: (() => void) | undefined
  await act(async () => {
    warmDispose = activateTheme(warmHarness.ctx, {
      document: warmDocument,
      features: [composerEffortFeature],
      host: { composerEffort: effortPort(), composerEffortSurface: effortSurface(warmDocument) },
      logger: warmHarness.logger,
    })
  })
  act(() => warmDispose?.())

  // Three warm mounts, median compared against the budget: one sample under a
  // loaded `node --test` process measures garbage collection, not the surface.
  const samples: number[] = []
  for (let run = 0; run < 3; run += 1) {
    const document = createDocument('<div data-slot="conversation.input.effort"></div>')
    const harness = createHarness()
    let dispose: (() => void) | undefined
    const started = performance.now()
    await act(async () => {
      dispose = activateTheme(harness.ctx, {
        document,
        features: [composerEffortFeature],
        host: { composerEffort: effortPort(), composerEffortSurface: effortSurface(document) },
        logger: harness.logger,
      })
    })
    samples.push(performance.now() - started)
    assert.ok(document.querySelector('.dsc-effort-trigger'), 'Effort control mounted')
    act(() => dispose?.())
  }
  const median = samples.slice().sort((left, right) => left - right)[1] ?? 0
  t.diagnostic(
    `Effort surface mount: ${samples.map(sample => sample.toFixed(1)).join(' / ')} ms (jsdom proxy, median ${median.toFixed(1)})`,
  )
  assert.ok(median < 50, `Effort surface mount median took ${median.toFixed(1)} ms in jsdom`)
})

