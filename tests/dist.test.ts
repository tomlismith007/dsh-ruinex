import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import vm from 'node:vm'
import { JSDOM } from 'jsdom'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import * as ReactDOMClient from 'react-dom/client'
import * as JSXRuntime from 'react/jsx-runtime'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'

const bundlePath = resolve('lib/client.js')
const manifest = JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as {
  dsh?: { client?: { inject?: string[] } }
}

interface LoadedModule {
  apply(
    ctx: ThemeHostContext,
    options?: { document?: Document; host?: Record<string, unknown>; logger?: ThemeLogger } | Record<string, unknown>,
  ): void
  inject: string[]
}

interface LoaderEntry {
  id?: string
  factory?: (require: (id: string) => unknown) => unknown
}

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

test('built client bundle registers the public activation entry', { skip: !existsSync(bundlePath) }, () => {
  const code = readFileSync(bundlePath, 'utf8')
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    pretendToBeVisual: true,
    url: 'https://example.test/',
  })
  const { window } = dom
  const { document } = window
  let loaded: LoaderEntry | undefined
  ;(window as unknown as { __ModuleLoader__: { load(entry: LoaderEntry): void } }).__ModuleLoader__ = {
    load(entry: LoaderEntry) {
      loaded = entry
    },
  }

  const requestFrame = window.requestAnimationFrame?.bind(window)
    ?? ((callback: FrameRequestCallback) => window.setTimeout(() => callback(Date.now()), 16))
  const cancelFrame = window.cancelAnimationFrame?.bind(window)
    ?? ((handle: number) => window.clearTimeout(handle))
  const matchMedia = window.matchMedia?.bind(window)
    ?? ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => false,
    }))

  vm.runInNewContext(code, {
    window,
    document,
    navigator: window.navigator,
    location: window.location,
    console,
    queueMicrotask,
    setTimeout: window.setTimeout.bind(window),
    clearTimeout: window.clearTimeout.bind(window),
    setInterval: window.setInterval.bind(window),
    clearInterval: window.clearInterval.bind(window),
    requestAnimationFrame: requestFrame,
    cancelAnimationFrame: cancelFrame,
    MutationObserver: window.MutationObserver,
    ResizeObserver: ResizeObserverStub,
    AbortController: window.AbortController,
    Element: window.Element,
    HTMLElement: window.HTMLElement,
    Node: window.Node,
    Event: window.Event,
    MouseEvent: window.MouseEvent,
    KeyboardEvent: window.KeyboardEvent,
    getComputedStyle: window.getComputedStyle.bind(window),
    matchMedia,
    performance: window.performance,
  })

  assert.ok(loaded)
  assert.equal(loaded.id, 'dsh-deepclaude')
  const factory = loaded.factory
  if (factory === undefined) throw new Error('client bundle did not expose a factory')

  const module = factory((id) => {
    if (id === 'react') return React
    if (id === 'react-dom') return ReactDOM
    if (id === 'react-dom/client') return ReactDOMClient
    if (id === 'react/jsx-runtime') return JSXRuntime
    throw new Error(`unexpected external module request: ${id}`)
  }) as LoadedModule
  const disposers: (() => void)[] = []
  const errors: { message: string; error: unknown }[] = []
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
  }

  module.apply(ctx, { document, host: {}, logger })

  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')
  assert.ok(document.querySelector('style[data-dsc-base-tokens]'))
  assert.deepEqual([...module.inject], ['slots', 'theme', 'locale'])
  assert.deepEqual(manifest.dsh?.client?.inject, [...module.inject])
  const windowErrors = errors.filter(({ message, error }) =>
    `${message} ${error instanceof Error ? error.message : String(error)}`.includes('window is not defined'),
  )
  assert.deepEqual(windowErrors, [], 'features must not fail because the bundle window is missing')
  assert.deepEqual(errors, [], 'features must install without runtime errors')

  for (const disposer of disposers.splice(0).reverse()) disposer()
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
  assert.equal(document.body.hasAttribute('data-dsc-theme'), false)

  // DSH 0.2.3+ passes a SyncedConfigActivation Proxy whose `get` trap returns a
  // ref object for every string key, including `document`, `host`, `logger`, and `features`.
  const syncedValues: Record<string, unknown> = {
    enabled: true,
    features: { 'sidebar-settings-gear': true },
  }
  const syncedConfig = new Proxy({}, {
    get: (_target, property) => typeof property === 'string'
      ? { get: () => syncedValues[property], subscribe: () => () => {} }
      : undefined,
    has: (_target, property) => typeof property === 'string' && Object.hasOwn(syncedValues, property),
    ownKeys: () => Object.keys(syncedValues),
    getOwnPropertyDescriptor: (_target, property) => typeof property === 'string' && Object.hasOwn(syncedValues, property)
      ? { configurable: true, enumerable: true, value: { get: () => syncedValues[property], subscribe: () => () => {} } }
      : undefined,
  })
  const syncedForm = {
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
  const syncedCtx: ThemeHostContext = {
    effect(run) {
      const disposer = run()
      if (typeof disposer === 'function') disposers.push(disposer)
    },
    logger,
    get: name => name === 'configForms' ? { get: () => syncedForm } : undefined,
  }

  module.apply(syncedCtx, syncedConfig)

  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')
  assert.ok(document.querySelector('style[data-dsc-base-tokens]'))
  assert.ok(document.querySelector('style[data-dsc-theme-tokens]'))
  assert.deepEqual(errors, [], 'synced-config activation must install without runtime errors')

  for (const disposer of disposers.splice(0).reverse()) disposer()
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
  assert.equal(document.body.hasAttribute('data-dsc-theme'), false)
})
