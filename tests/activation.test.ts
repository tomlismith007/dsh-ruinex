import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { apply } from '../src/client/index.ts'
import { activateTheme, createThemeController, normalizeActivationOptions } from '../src/client/activation.ts'
import { BASE_FEATURES, FEATURES } from '../src/client/features/index.ts'
import type { ThemeFeature, ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'

function createDocument() {
  return new JSDOM('<!doctype html><html><body><main id="host"></main></body></html>', {
    url: 'http://localhost/',
  }).window.document
}

interface Harness {
  readonly ctx: ThemeHostContext
  readonly logger: ThemeLogger
  readonly errors: unknown[]
  dispose(): void
}

function createHarness(): Harness {
  const disposers: (() => void)[] = []
  const errors: unknown[] = []
  const logger: ThemeLogger = {
    error(message, error) {
      errors.push({ message, error })
    },
  }
  const ctx: ThemeHostContext = {
    effect(run) {
      const disposer = run()
      if (typeof disposer === 'function') disposers.push(disposer)
    },
    logger,
  }
  return {
    ctx,
    logger,
    errors,
    dispose() {
      for (const disposer of disposers.splice(0).reverse()) disposer()
    },
  }
}

test('activation publishes both root markers and teardown restores the stock document', () => {
  const document = createDocument()
  const harness = createHarness()
  document.body.setAttribute('data-ds-dark-theme', 'true')
  const hostNode = document.querySelector('#host')

  apply(harness.ctx, { document, logger: harness.logger })

  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')
  assert.equal(document.body.getAttribute('data-dsc-theme'), 'true')
  assert.equal(document.body.getAttribute('data-ds-dark-theme'), 'true')
  assert.equal(document.querySelector('#host'), hostNode)

  harness.dispose()

  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
  assert.equal(document.body.hasAttribute('data-dsc-theme'), false)
  assert.equal(document.body.getAttribute('data-ds-dark-theme'), 'true')
  assert.equal(document.querySelector('#host'), hostNode)
})

test('a failing feature does not prevent later features from installing and cleaning up', () => {
  const document = createDocument()
  const harness = createHarness()
  const events: string[] = []
  const features: ThemeFeature[] = [
    {
      id: 'failing',
      install() {
        events.push('failing')
        throw new Error('boom')
      },
    },
    {
      id: 'working',
      install(env) {
        events.push('working')
        env.cleanup.add(() => {
          events.push('working:stop')
        })
      },
    },
  ]

  const dispose = activateTheme(harness.ctx, { document, features, logger: harness.logger })

  assert.deepEqual(events, ['failing', 'working'])
  assert.equal(harness.errors.length, 1)
  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')

  dispose()

  assert.deepEqual(events, ['failing', 'working', 'working:stop'])
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
})

test('feature cleanup runs before the root markers are removed', () => {
  const document = createDocument()
  const harness = createHarness()
  let markerDuringCleanup = false
  const dispose = activateTheme(harness.ctx, {
    document,
    features: [{
      id: 'cleanup-order',
      install(env) {
        env.cleanup.add(() => {
          markerDuringCleanup = document.body.hasAttribute('data-dsh-deepclaude')
        })
      },
    }],
    logger: harness.logger,
  })

  dispose()

  assert.equal(markerDuringCleanup, true)
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
})

test('overlapping activations keep the root markers until the last teardown', () => {
  const document = createDocument()
  const harness = createHarness()
  const first = activateTheme(harness.ctx, { document, logger: harness.logger })
  const second = activateTheme(harness.ctx, { document, logger: harness.logger })

  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')
  first()
  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')
  second()
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
})

test('a settings change swaps only the features that changed', () => {
  const document = createDocument()
  const harness = createHarness()
  const events: string[] = []
  const feature = (id: string): ThemeFeature => ({
    id,
    install(env) {
      events.push(`install:${id}`)
      env.cleanup.add(() => {
        events.push(`dispose:${id}`)
      })
    },
  })
  const controller = createThemeController(harness.ctx, { document, logger: harness.logger })

  controller.setFeatures([feature('a'), feature('b')])
  controller.setFeatures([feature('b'), feature('c')])

  assert.deepEqual(events, ['install:a', 'install:b', 'dispose:a', 'install:c'])

  controller.dispose()

  assert.deepEqual(events, ['install:a', 'install:b', 'dispose:a', 'install:c', 'dispose:c', 'dispose:b'])
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
})

test('a failed install is retried the next time it is selected', () => {
  const document = createDocument()
  const harness = createHarness()
  let attempts = 0
  const flaky: ThemeFeature = {
    id: 'flaky',
    install(env) {
      attempts += 1
      if (attempts === 1) throw new Error('boom')
      env.cleanup.add(() => {})
    },
  }
  const controller = createThemeController(harness.ctx, { document, logger: harness.logger })

  controller.setFeatures([flaky])
  assert.equal(attempts, 1)
  assert.equal(harness.errors.length, 1)

  controller.setFeatures([flaky])
  assert.equal(attempts, 2)

  controller.dispose()
})

test('feature swaps keep the document markers until the controller is disposed', () => {
  const document = createDocument()
  const harness = createHarness()
  const controller = createThemeController(harness.ctx, { document, logger: harness.logger })

  controller.setFeatures([{ id: 'one', install() {} }])
  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')

  controller.setFeatures([])
  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')

  controller.dispose()
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
})

test('apply treats registry base features as the lifetime layer', () => {
  const document = createDocument()
  const harness = createHarness()
  const events: string[] = []
  const features: ThemeFeature[] = ['base-tokens', 'host-build', 'settings', 'visual'].map(id => ({
    id,
    install() {
      events.push(id)
    },
  }))

  apply(harness.ctx, { document, logger: harness.logger, features })

  assert.deepEqual(events, ['base-tokens', 'host-build', 'settings', 'visual'])
  assert.deepEqual(FEATURES.slice(0, BASE_FEATURES.length), BASE_FEATURES)
  harness.dispose()
})

test('optional services resolve lazily without being injected', () => {
  const document = createDocument()
  const harness = createHarness()
  const calls: string[] = []
  const form = {
    getSnapshot: () => ({ value: {} }),
    subscribe: () => () => {},
    set: () => true,
  }
  const ctx: ThemeHostContext = {
    effect: harness.ctx.effect,
    logger: harness.logger,
    get(name) {
      calls.push(name)
      return name === 'configForms' ? { get: () => form } : undefined
    },
  }
  const seen: boolean[] = []

  apply(ctx, {
    document,
    logger: harness.logger,
    features: [{
      id: 'probe',
      install(env) {
        seen.push(env.host.settings !== undefined, env.host.sidebarFooterActions !== undefined)
      },
    }],
  })

  assert.deepEqual(seen, [true, false])
  assert.ok(calls.includes('configForms'))
  assert.ok(calls.includes('slots'))
  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')
  harness.dispose()
})

test('teardown is idempotent', () => {
  const document = createDocument()
  const harness = createHarness()
  let stops = 0
  const dispose = activateTheme(harness.ctx, {
    document,
    features: [{
      id: 'one',
      install(env) {
        env.cleanup.add(() => {
          stops += 1
        })
      },
    }],
    logger: harness.logger,
  })

  dispose()
  dispose()

  assert.equal(stops, 1)
  assert.equal(document.body.hasAttribute('data-dsc-theme'), false)
})

function createSyncedConfigProxy(values: Record<string, unknown>): Record<string, unknown> {
  const refs = new Map<string, { get(): unknown; subscribe(listener: () => void): () => void }>()
  const ref = (field: string) => {
    let existing = refs.get(field)
    if (existing === undefined) {
      existing = {
        get: () => values[field],
        subscribe: () => () => {},
      }
      refs.set(field, existing)
    }
    return existing
  }
  return new Proxy({}, {
    set: () => false,
    defineProperty: () => false,
    deleteProperty: () => false,
    get: (_target, property) => typeof property === 'string' ? ref(property) : undefined,
    has: (_target, property) => typeof property === 'string' && Object.hasOwn(values, property),
    ownKeys: () => Object.keys(values),
    getOwnPropertyDescriptor: (_target, property) => typeof property === 'string' && Object.hasOwn(values, property)
      ? { configurable: true, enumerable: true, value: ref(property) }
      : undefined,
  })
}

test('normalizeActivationOptions rejects DSH 0.2.3+ synced-config Proxy and plain host configs', () => {
  const syncedConfig = createSyncedConfigProxy({
    enabled: true,
    features: { 'sidebar-settings-gear': true },
    modelOrder: 'id',
  })
  assert.deepEqual(normalizeActivationOptions(syncedConfig), {})

  assert.deepEqual(normalizeActivationOptions({
    enabled: true,
    features: { 'sidebar-settings-gear': true, 'header-band': true },
  }), {})

  const document = createDocument()
  const harness = createHarness()
  const features: ThemeFeature[] = [{ id: 'probe', install() {} }]
  const host = {}
  assert.deepEqual(normalizeActivationOptions({ document, features, host, logger: harness.logger }), {
    document,
    features,
    host,
    logger: harness.logger,
  })
})

test('apply ignores a DSH 0.2.3+ synced-config Proxy passed as its second argument', () => {
  const document = createDocument()
  const harness = createHarness()
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', { value: document, configurable: true, writable: true })

  // Keep only non-React visual features on in this Node/JSDOM unit test so no
  // ReactDOM async scheduler work outlives the synchronous test boundary.
  const form = {
    getSnapshot: () => ({
      value: {
        enabled: true,
        features: {
          'sidebar-settings-gear': false,
          'conversation-header': false,
          'composer-effort': false,
          'composer-model': false,
          'composer-permission': false,
          'composer-context': false,
          'usage-heatmap': false,
        },
      },
    }),
    subscribe: () => () => {},
    set: () => true,
  }
  const calls: string[] = []
  const ctx: ThemeHostContext = {
    effect: harness.ctx.effect,
    logger: harness.logger,
    get(name) {
      calls.push(name)
      return name === 'configForms' ? { get: () => form } : undefined
    },
  }
  const syncedConfig = createSyncedConfigProxy({
    enabled: true,
    features: { 'sidebar-settings-gear': true },
    modelOrder: 'id',
  })

  try {
    apply(ctx, syncedConfig)

    assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')
    assert.equal(document.body.getAttribute('data-dsc-theme'), 'true')
    assert.ok(document.querySelector('style[data-dsc-base-tokens]'))
    assert.ok(document.querySelector('style[data-dsc-theme-tokens]'))
    assert.ok(calls.includes('configForms'))
    assert.deepEqual(harness.errors, [])
  } finally {
    harness.dispose()
    if (previousDocument === undefined) delete (globalThis as { document?: Document }).document
    else Object.defineProperty(globalThis, 'document', previousDocument)
  }

  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
  assert.equal(document.body.hasAttribute('data-dsc-theme'), false)
})

test('apply ignores a plain host config object whose features field is a boolean map', () => {
  const document = createDocument()
  const harness = createHarness()
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', { value: document, configurable: true, writable: true })

  const form = {
    getSnapshot: () => ({ value: { enabled: false, features: { 'conversation-header': false } } }),
    subscribe: () => () => {},
    set: () => true,
  }
  const ctx: ThemeHostContext = {
    effect: harness.ctx.effect,
    logger: harness.logger,
    get: name => name === 'configForms' ? { get: () => form } : undefined,
  }

  try {
    apply(ctx, {
      enabled: true,
      features: { 'sidebar-settings-gear': true, 'header-band': true },
    })

    assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')
    assert.ok(document.querySelector('style[data-dsc-base-tokens]'))
    assert.deepEqual(harness.errors, [])
  } finally {
    harness.dispose()
    if (previousDocument === undefined) delete (globalThis as { document?: Document }).document
    else Object.defineProperty(globalThis, 'document', previousDocument)
  }
})

test('apply registers the DeepClaude settings section and reconciles toggles when configForms arrives late', () => {
  const document = createDocument()
  const harness = createHarness()
  const registeredSections: string[] = []
  const featureEvents: string[] = []
  let configForms: { get(id: string): unknown } | undefined
  let deliverConfigForms: (() => void) | null = null
  const scopeDisposers: (() => void)[] = []

  const slots = {
    entriesOfSlot: () => [],
    subscribe: () => () => {},
    inject(_name: string, register: () => unknown) {
      const stop = register() as (() => void) | undefined
      return () => { stop?.() }
    },
    register(options: Record<string, unknown>) {
      const id = String(options.id ?? '')
      registeredSections.push(id)
      return () => {
        const index = registeredSections.indexOf(id)
        if (index >= 0) registeredSections.splice(index, 1)
      }
    },
  }

  const ctx = {
    effect: harness.ctx.effect,
    logger: harness.logger,
    get(name: string) {
      if (name === 'slots') return slots
      if (name === 'configForms') return configForms
      return undefined
    },
    inject(dependencies: readonly string[], run: (scope: Record<string, unknown>) => unknown) {
      if (!dependencies.includes('configForms')) return () => {}
      deliverConfigForms = () => {
        const scope = {
          get: (name: string) => name === 'configForms' ? configForms : undefined,
          effect(fn: () => () => void) {
            const stop = fn()
            if (typeof stop === 'function') scopeDisposers.push(stop)
          },
        }
        run(scope)
      }
      return {
        dispose() {
          for (const stop of scopeDisposers.splice(0).reverse()) stop()
        },
      }
    },
  } as unknown as ThemeHostContext

  const probeFeature: ThemeFeature = {
    id: 'sidebar-settings-gear',
    install(env) {
      featureEvents.push('install:sidebar-settings-gear')
      env.cleanup.add(() => { featureEvents.push('dispose:sidebar-settings-gear') })
    },
  }
  const settingsFeature = BASE_FEATURES.find(feature => feature.id === 'settings')
  assert.ok(settingsFeature)

  apply(ctx, {
    document,
    logger: harness.logger,
    features: [settingsFeature, probeFeature],
  })

  // Before configForms arrives: visual feature runs with default flags, section waits.
  assert.deepEqual(registeredSections, [])
  assert.deepEqual(featureEvents, ['install:sidebar-settings-gear'])
  assert.ok(deliverConfigForms !== null)

  // configForms arrives with persisted `sidebar-settings-gear: false`.
  const form = {
    getSnapshot: () => ({ value: { enabled: true, features: { 'sidebar-settings-gear': false } } }),
    subscribe: () => () => {},
    set: () => true,
  }
  configForms = { get: id => id === 'ui-skin-deepclaude' ? form : undefined }
  ;(deliverConfigForms as () => void)()

  assert.deepEqual(registeredSections, ['dsh-deepclaude'])
  assert.deepEqual(featureEvents, ['install:sidebar-settings-gear', 'dispose:sidebar-settings-gear'])
  assert.deepEqual(harness.errors, [])

  harness.dispose()
  assert.deepEqual(registeredSections, [])
})

test('apply survives Cordis 4.2 uninjected property traps on ctx and remote.session', () => {
  const document = createDocument()
  const harness = createHarness()
  const registeredSections: string[] = []
  const form = {
    getSnapshot: () => ({ value: { enabled: true } }),
    subscribe: () => () => {},
    set: () => true,
  }
  const slots = {
    entriesOfSlot: () => [],
    subscribe: () => () => {},
    inject: (_name: string, register: () => unknown) => register(),
    register(options: Record<string, unknown>) {
      const id = String(options.id ?? '')
      registeredSections.push(id)
      return () => {
        const index = registeredSections.indexOf(id)
        if (index >= 0) registeredSections.splice(index, 1)
      }
    },
  }
  const remote = new Proxy({}, {
    get(_target, property) {
      if (property === 'session') throw new Error('cannot get property "remote.session" without inject')
      return undefined
    },
  })
  const base = {
    effect: harness.ctx.effect,
    logger: harness.logger,
    inject: () => () => {},
    on: () => () => {},
    get(name: string) {
      if (name === 'slots') return slots
      if (name === 'configForms') return { get: (id: string) => id === 'ui-skin-deepclaude' ? form : undefined }
      if (name === 'remote') return remote
      return undefined
    },
  }
  const ctx = new Proxy(base, {
    get(target, property, receiver) {
      if (property in target) return Reflect.get(target, property, receiver)
      throw new Error(`cannot get property "${String(property)}" without inject`)
    },
  }) as unknown as ThemeHostContext

  const settingsFeature = BASE_FEATURES.find(feature => feature.id === 'settings')
  assert.ok(settingsFeature)

  apply(ctx, {
    document,
    logger: harness.logger,
    features: [settingsFeature],
  })

  assert.ok(document.querySelector('style[data-dsc-settings-style]'))
  assert.deepEqual(registeredSections, ['dsh-deepclaude'])
  assert.deepEqual(harness.errors, [])

  harness.dispose()
  assert.deepEqual(registeredSections, [])
})
