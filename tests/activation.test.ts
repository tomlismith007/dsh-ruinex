import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { apply } from '../src/client/index.ts'
import { activateTheme, createThemeController } from '../src/client/activation.ts'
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
        seen.push(env.host.settings !== undefined, env.host.sidebarGroups !== undefined)
      },
    }],
  })

  assert.deepEqual(seen, [true, false])
  assert.ok(calls.includes('configForms'))
  assert.ok(calls.includes('sessions'))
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
