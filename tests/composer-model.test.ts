import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act, createElement } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { createComposerModelSurface } from '../src/client/compat/host/composer.ts'
import { composerModelFeature } from '../src/client/features/composer-model/mount.ts'
import type {
  ComposerModelOptionsPort,
  ComposerModelPort,
  ModelEntry,
  ModelGroup,
  ModelMenuOptionsSnapshot,
  ModelSelection,
  ModelSnapshot,
} from '../src/client/contracts/composer-model.ts'
import type { AgentTeamSnapshot, ComposerAgentTeamPort } from '../src/client/contracts/composer-agent-team.ts'
import type { SettingsPort, SettingsSnapshot } from '../src/client/contracts/settings.ts'
import { loadModelCopy, stopModelCopy } from '../src/client/features/composer-model/model-copy.ts'
import { loadRateCatalog, stopRateCatalog } from '../src/client/features/composer-model/rate-data.ts'
import {
  DEFAULT_APPEARANCE,
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_MODEL_SETTINGS,
} from '../src/client/contracts/settings.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createDocument(html?: string) {
  const dom = new JSDOM(
    html ?? '<!doctype html><html><head></head><body><div data-composer-card><div data-slot="conversation.input.model"><button id="native-model">Native model</button></div></div></body></html>',
    { url: 'http://localhost/' },
  )
  Object.assign(globalThis, { window: dom.window, document: dom.window.document })
  Object.assign(globalThis, {
    fetch: async (input: string | URL | Request) => {
      const url = String(input)
      if (url.includes('model-descriptions.json')) {
        return new Response(JSON.stringify({
          version: 1,
          fallback: 'en',
          brands: { providers: {}, models: [], lockups: {} },
          families: [],
          tiers: [],
        }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      return new Response(JSON.stringify({ profiles: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    },
  })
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
  let themeDispose: (() => void) | undefined
  const logger: ThemeLogger = { error() {} }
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
    setThemeDispose(dispose: () => void) {
      themeDispose = dispose
    },
    dispose() {
      act(() => {
        themeDispose?.()
        themeDispose = undefined
        for (const disposer of disposers.splice(0).reverse()) disposer()
      })
    },
  }
}

function snapshotOf(groups: readonly ModelGroup[], current: ModelSelection | null): ModelSnapshot {
  const group = current === null ? undefined : groups.find(item => item.id === current.provider)
  const model = group?.models.find(item => item.id === current?.model)
  return {
    sessionId: 's1',
    phase: 'ready',
    groups,
    current,
    currentEntry: group === undefined || model === undefined ? null : { group, model },
    pending: null,
    error: null,
  }
}

function createPort(initialGroups: readonly ModelGroup[], initialCurrent: ModelSelection | null) {
  let snapshot = snapshotOf(initialGroups, initialCurrent)
  const listeners = new Set<() => void>()
  const selections: ModelSelection[] = []
  const port: ComposerModelPort = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async select(selection) {
      selections.push(selection)
      const group = snapshot.groups.find(item => item.id === selection.provider)
      const model = group?.models.find(item => item.id === selection.model)
      snapshot = snapshotOf(snapshot.groups, model === undefined || group === undefined
        ? snapshot.current
        : { provider: group.id, model: model.id })
      for (const listener of listeners) listener()
      return { ok: true }
    },
  }
  return { port, selections }
}

function createSettings(overrides: Partial<SettingsSnapshot> = {}) {
  let snapshot: SettingsSnapshot = {
    enabled: true,
    features: DEFAULT_FEATURE_FLAGS,
    ...DEFAULT_MODEL_SETTINGS,
    accent: DEFAULT_APPEARANCE.accent,
    radius: DEFAULT_APPEARANCE.radius,
    font: DEFAULT_APPEARANCE.font,
    ...overrides,
  }
  const listeners = new Set<() => void>()
  const port: SettingsPort = {
    getSnapshot: () => snapshot,
    getTransaction: () => ({ status: 'clean' }),
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async write(patch) {
      snapshot = { ...snapshot, ...patch }
      for (const listener of listeners) listener()
      return { status: 'applied' }
    },
  }
  return { port, update(patch: Partial<SettingsSnapshot>) {
    snapshot = { ...snapshot, ...patch }
    for (const listener of listeners) listener()
  } }
}

const official: ModelGroup = {
  id: 'deepseek-official',
  name: 'DeepSeek',
  models: [
    { id: 'deepseek-flash', name: 'DeepSeek V4.1 Flash', description: 'The fast one.' },
    { id: 'deepseek-pro', name: 'DeepSeek V4 Pro', description: 'The deeper one.' },
  ],
}

const zai: ModelGroup = {
  id: 'zai',
  name: 'Z.ai',
  models: [{ id: 'glm-5.3', name: 'GLM-5.3' }],
}

async function mountPicker(options: {
  readonly document: Document
  readonly harness: ReturnType<typeof createHarness>
  readonly port: ComposerModelPort
  readonly settings?: SettingsPort
  readonly agentTeam?: ComposerAgentTeamPort
  readonly modelOptions?: ComposerModelOptionsPort
}) {
  let dispose: (() => void) | undefined
  await act(async () => {
    dispose = activateTheme(options.harness.ctx, {
      document: options.document,
      features: [composerModelFeature],
      host: {
        composerModel: options.port,
        composerModelSurface: createComposerModelSurface(options.document),
        ...(options.settings === undefined ? {} : { settings: options.settings }),
        ...(options.agentTeam === undefined ? {} : { composerAgentTeam: options.agentTeam }),
        ...(options.modelOptions === undefined ? {} : { composerModelOptions: options.modelOptions }),
      },
      logger: options.harness.logger,
    })
  })
  if (dispose !== undefined) options.harness.setThemeDispose(dispose)
  return dispose
}

test('model picker replaces the host seat, selects a model without descriptions or 1017 tag, and restores native seat', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official], { provider: 'deepseek-official', model: 'deepseek-flash' })
  const dispose = await mountPicker({ document, harness, port: state.port })

  const native = document.querySelector<HTMLButtonElement>('#native-model')
  assert.ok(native)
  assert.equal(native.hidden, true)
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  assert.equal(trigger.querySelector('.dsc-model-trigger-label')?.textContent, 'DeepSeek V4.1 Flash')
  assert.equal(trigger.querySelector('.dsc-model-tag'), null)
  assert.doesNotMatch(trigger.textContent ?? '', /1017/u)
  assert.ok(document.querySelector('style[data-dsc-model-style]'))

  await act(async () => trigger.click())
  assert.equal(trigger.getAttribute('aria-expanded'), 'true')
  const rows = [...document.querySelectorAll<HTMLButtonElement>('.dsc-model-row')]
  assert.equal(rows.length, 2)
  assert.equal(rows[0]?.getAttribute('aria-selected'), 'true')
  assert.equal(document.querySelector('.dsc-model-desc'), null)
  assert.equal(document.querySelector('.dsc-model-tag'), null)
  assert.equal(rows[0]?.textContent, 'DeepSeek V4.1 Flash')
  assert.equal(rows[1]?.textContent, 'DeepSeek V4 Pro')

  await act(async () => rows[1]?.click())
  assert.deepEqual(state.selections, [{ provider: 'deepseek-official', model: 'deepseek-pro' }])
  assert.equal(document.querySelector('.dsc-model-popover'), null)

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-model-picker]'), null)
  assert.equal(native.hidden, false)
  assert.equal(document.querySelector('style[data-dsc-model-style]'), null)
})

test('a missing model host leaves the native picker visible', async () => {
  const document = createDocument('<!doctype html><html><head></head><body></body></html>')
  const harness = createHarness()
  await mountPicker({
    document,
    harness,
    port: createPort([official], null).port,
  })
  assert.equal(document.querySelector('[data-dsc-model-picker]'), null)
  assert.equal(document.querySelector('#native-model'), null)
  harness.dispose()
})

test('all provider groups render directly in one popover without search or a second catalog card', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([zai, official], { provider: 'zai', model: 'glm-5.3' })
  await mountPicker({ document, harness, port: state.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())

  assert.equal(document.querySelectorAll('.dsc-model-popover').length, 1)
  assert.equal(document.querySelector('.dsc-model-more'), null)
  assert.equal(document.querySelector('.dsc-model-search'), null)
  assert.equal(document.querySelector('.dsc-model-popover-catalog'), null)

  const groups = [...document.querySelectorAll<HTMLElement>('.dsc-model-group')]
  assert.deepEqual(groups.map(group => group.getAttribute('data-provider-group')), ['deepseek-official', 'zai'])

  const rows = [...document.querySelectorAll<HTMLButtonElement>('.dsc-model-row')]
  assert.equal(rows.length, 3)
  const selectedRow = document.querySelector<HTMLButtonElement>('[data-provider="zai"][data-model="glm-5.3"]')
  assert.ok(selectedRow)
  assert.equal(selectedRow.getAttribute('aria-selected'), 'true')

  // Re-clicking the active model closes without firing a redundant select.
  await act(async () => selectedRow.click())
  assert.equal(document.querySelector('.dsc-model-popover'), null)
  assert.equal(state.selections.length, 0)
  harness.dispose()
})

test('hover opens after 100 ms, keeps a close grace period, and never steals focus', async () => {
  const document = createDocument(
    '<!doctype html><html><head></head><body>'
      + '<button id="outside">Outside</button>'
      + '<div data-composer-card><div data-slot="conversation.input.model"><button id="native-model">Native model</button></div></div>'
      + '</body></html>',
  )
  const harness = createHarness()
  const state = createPort([official, zai], { provider: 'deepseek-official', model: 'deepseek-flash' })
  await mountPicker({ document, harness, port: state.port })
  const { Simulate } = await import('react-dom/test-utils')
  const outside = document.querySelector<HTMLButtonElement>('#outside')
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(outside)
  assert.ok(trigger)
  outside.focus()

  await act(async () => Simulate.mouseEnter(trigger))
  await act(async () => new Promise(resolve => setTimeout(resolve, 60)))
  assert.equal(document.querySelector('.dsc-model-popover'), null)
  await act(async () => new Promise(resolve => setTimeout(resolve, 60)))
  assert.ok(document.querySelector('.dsc-model-popover'))
  assert.equal(document.activeElement, outside)

  await act(async () => Simulate.mouseLeave(trigger))
  await act(async () => new Promise(resolve => setTimeout(resolve, 80)))
  assert.ok(document.querySelector('.dsc-model-popover'))
  await act(async () => new Promise(resolve => setTimeout(resolve, 100)))
  assert.equal(document.querySelector('.dsc-model-popover'), null)
  assert.equal(document.activeElement, outside)
  harness.dispose()
})

test('Escape closes the menu unless IME composition is active', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official, zai], { provider: 'deepseek-official', model: 'deepseek-flash' })
  await mountPicker({ document, harness, port: state.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  assert.ok(document.querySelector('.dsc-model-popover'))

  await act(async () => {
    document.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', {
      bubbles: true,
      key: 'Escape',
      isComposing: true,
    }))
  })
  assert.ok(document.querySelector('.dsc-model-popover'))

  await act(async () => {
    document.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', {
      bubbles: true,
      key: 'Escape',
    }))
  })
  assert.equal(document.querySelector('.dsc-model-popover'), null)
  assert.equal(document.activeElement, trigger)
  harness.dispose()
})

test('provider groups collapse and reopen only while the picker stays open', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official, zai], { provider: 'deepseek-official', model: 'deepseek-flash' })
  await mountPicker({ document, harness, port: state.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  const toggle = document.querySelector<HTMLButtonElement>('.dsc-model-group-toggle')
  assert.ok(toggle)
  assert.equal(toggle.getAttribute('aria-expanded'), 'true')
  await act(async () => toggle.click())
  assert.equal(toggle.getAttribute('aria-expanded'), 'false')
  assert.equal(document.querySelectorAll('.dsc-model-row').length, 1)

  await act(async () => trigger.click())
  assert.equal(document.querySelector('.dsc-model-popover'), null)
  await act(async () => trigger.click())
  assert.equal(document.querySelectorAll('.dsc-model-row').length, 3)
  harness.dispose()
})

test('the Agent Teams switch uses a separate confirmation modal', async () => {
  const document = createDocument()
  const harness = createHarness()
  const model = createPort([official], { provider: 'deepseek-official', model: 'deepseek-flash' })
  const listeners = new Set<() => void>()
  const writes: boolean[] = []
  let teamState: AgentTeamSnapshot = {
    available: true,
    enabled: false,
    disabled: false,
    requiresConfirmation: true,
  }
  const agentTeam: ComposerAgentTeamPort = {
    getSnapshot: () => teamState,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async setEnabled(enabled) {
      writes.push(enabled)
      teamState = { ...teamState, enabled }
      for (const listener of listeners) listener()
      return { ok: true }
    },
  }
  await mountPicker({ document, harness, port: model.port, agentTeam })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  const toggle = document.querySelector<HTMLButtonElement>('.dsc-model-team-switch')
  assert.ok(toggle)
  assert.equal(toggle.getAttribute('aria-checked'), 'false')
  await act(async () => {
    toggle.click()
    await Promise.resolve()
  })
  assert.deepEqual(writes, [true])

  const enabled = document.querySelector<HTMLButtonElement>('.dsc-model-team-switch')
  assert.ok(enabled)
  await act(async () => enabled.click())
  assert.ok(document.querySelector('.dsc-model-dialog'))
  assert.equal(document.querySelector('.dsc-model-popover'), null)
  const cancel = document.querySelector<HTMLButtonElement>('.dsc-model-dialog-actions button')
  assert.ok(cancel)
  await act(async () => cancel.click())
  assert.equal(document.querySelector('.dsc-model-dialog'), null)
  assert.equal(document.activeElement === trigger, true)

  await act(async () => trigger.click())
  const toggleAgain = document.querySelector<HTMLButtonElement>('.dsc-model-team-switch')
  assert.ok(toggleAgain)
  await act(async () => toggleAgain.click())
  const confirm = document.querySelector<HTMLButtonElement>('.dsc-model-dialog-primary')
  assert.ok(confirm)
  await act(async () => {
    confirm.click()
    await Promise.resolve()
  })
  assert.deepEqual(writes, [true, false])
  assert.equal(document.querySelector('.dsc-model-dialog'), null)
  harness.dispose()
})

test('the model surface chooses the main composer, not a docked subagent card', () => {
  const document = createDocument(
    '<!doctype html><html><body>'
      + '<div data-sidebar-chat><div data-composer-card><div data-slot="conversation.input.model" id="side"></div></div></div>'
      + '<div data-composer-card><div data-slot="conversation.input.model" id="main"></div></div>'
      + '</body></html>',
  )
  const element = document.createElement('span')
  const stop = createComposerModelSurface(document).mount(element)
  assert.equal(element.parentElement?.id, 'main')
  assert.equal(document.querySelector('#side')?.hasChildNodes(), false)
  stop()
})

test('the model surface leaves a subagent-only composer untouched', () => {
  const document = createDocument(
    '<!doctype html><html><body>'
      + '<div data-sidebar-chat><div data-composer-card><div data-slot="conversation.input.model" id="side"></div></div></div>'
      + '</body></html>',
  )
  const element = document.createElement('span')
  const stop = createComposerModelSurface(document).mount(element)
  assert.equal(element.parentElement, null)
  assert.equal(document.querySelector('#side')?.hasChildNodes(), false)
  stop()
})

test('the trigger announces the complete model name', async () => {
  const document = createDocument()
  const harness = createHarness()
  const model: ModelEntry = { id: 'workbuddy-ai/deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash · WorkBuddy AI' }
  const group: ModelGroup = { id: 'magpie', name: 'Magpie', models: [model] }
  const state = createPort([group], { provider: 'magpie', model: model.id })
  await mountPicker({ document, harness, port: state.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  assert.equal(trigger.querySelector('.dsc-model-trigger-label')?.textContent, 'DeepSeek V4.1 Flash · WorkBuddy AI')
  assert.equal(trigger.title, model.name)
  assert.equal(trigger.getAttribute('aria-label'), `Select model, currently ${model.name}`)
  harness.dispose()
})

test('a matching peak-rate profile renders a live inline badge', async () => {
  const document = createDocument()
  const harness = createHarness()
  const profile = {
    id: 'deepseek-v4',
    provider: 'DeepSeek',
    model: 'deepseek-v4',
    peakBadge: '2×',
    offPeakBadge: '1×',
    schedule: {
      timeZone: 'UTC',
      peakDays: [0, 1, 2, 3, 4, 5, 6],
      peakWindows: [{ start: '00:00', end: '00:00' }],
    },
  }
  Object.assign(globalThis, {
    fetch: async () => new Response(JSON.stringify({ profiles: [profile] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  })
  stopRateCatalog()
  await act(async () => {
    loadRateCatalog()
    await new Promise(resolve => setTimeout(resolve, 10))
  })
  const state = createPort([official, zai], { provider: 'deepseek-official', model: 'deepseek-flash' })
  await mountPicker({ document, harness, port: state.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  const rate = document.querySelector<HTMLElement>('.dsc-model-popover .dsc-model-rate')
  assert.ok(rate)
  assert.equal(rate.getAttribute('role'), 'img')
  assert.match(rate.getAttribute('aria-label') ?? '', /Peak rate|Off-peak rate|Promotion/)
  harness.dispose()
  stopRateCatalog()
})

test('brand-claimed rows render symbol-only marks and plain text names without descriptions or wordmark SVGs', async () => {
  const document = createDocument()
  const harness = createHarness()
  Object.assign(globalThis, {
    fetch: async (input: string | URL | Request) => {
      const url = String(input)
      if (url.includes('model-descriptions.json')) {
        return new Response(JSON.stringify({
          version: 1,
          fallback: 'en',
          brands: {
            providers: {},
            models: [{ match: 'deepseek', brand: 'deepseek' }],
            lockups: {},
          },
          families: [],
          tiers: [{ match: 'flash', text: { en: 'Tier flash line' } }],
        }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      return new Response(JSON.stringify({ profiles: [] }), { status: 200, headers: { 'content-type': 'application/json' } })
    },
  })
  stopModelCopy()
  await act(async () => {
    loadModelCopy()
    await new Promise(resolve => setTimeout(resolve, 10))
  })
  const custom: ModelGroup = {
    id: 'custom-gateway',
    name: 'Gateway',
    models: [
      { id: 'deepseek-flash', name: 'DeepSeek V4.1 Flash', description: 'Claimed description' },
      { id: 'custom-flash', name: 'Custom Flash', description: 'Unclaimed host line' },
    ],
  }
  const state = createPort([custom], { provider: 'custom-gateway', model: 'deepseek-flash' })
  await mountPicker({
    document,
    harness,
    port: state.port,
    settings: createSettings().port,
  })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  const claimedRow = document.querySelector<HTMLButtonElement>('[data-model="deepseek-flash"]')
  const unclaimedRow = document.querySelector<HTMLButtonElement>('[data-model="custom-flash"]')
  assert.ok(claimedRow)
  assert.ok(unclaimedRow)
  assert.equal(claimedRow.getAttribute('data-brand'), 'deepseek')
  assert.equal(claimedRow.querySelector('.dsc-model-mark-anonymous'), null)
  assert.ok(claimedRow.querySelector('.dsc-model-mark svg'))
  assert.equal(claimedRow.querySelector('.dsh-combine-text'), null)
  assert.equal(claimedRow.querySelector('.dsc-model-desc'), null)
  assert.equal(claimedRow.querySelector('.dsc-model-name')?.textContent, 'DeepSeek V4.1 Flash')
  assert.equal(claimedRow.textContent, 'DeepSeek V4.1 Flash')

  assert.equal(unclaimedRow.getAttribute('data-brand'), null)
  assert.equal(unclaimedRow.querySelector('.dsc-model-desc'), null)
  assert.ok(unclaimedRow.querySelector('.dsc-model-mark-anonymous svg'))
  assert.equal(unclaimedRow.querySelector('.dsc-model-name')?.textContent, 'Custom Flash')
  assert.equal(unclaimedRow.textContent, 'Custom Flash')
  harness.dispose()
  stopModelCopy()
})

test('mounted picker publishes data-dsc-model on document.body and clears it on teardown', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official], { provider: 'deepseek-official', model: 'deepseek-flash' })
  await mountPicker({ document, harness, port: state.port })
  assert.equal(document.body.getAttribute('data-dsc-model'), 'deepseek-official/deepseek-flash')

  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  const proRow = document.querySelector<HTMLButtonElement>('[data-model="deepseek-pro"]')
  assert.ok(proRow)
  await act(async () => proRow.click())
  assert.equal(document.body.getAttribute('data-dsc-model'), 'deepseek-official/deepseek-pro')

  harness.dispose()
  assert.equal(document.body.getAttribute('data-dsc-model'), null)
})

test('third-party model options render via PluginOptionRow, isolate errors, and surface toast feedback', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official], { provider: 'deepseek-official', model: 'deepseek-flash' })
  const receivedProps: Record<string, unknown>[] = []
  function GoodOption(props: Record<string, unknown>) {
    receivedProps.push(props)
    return createElement('div', { className: 'test-plugin-option' },
      createElement('button', {
        type: 'button',
        className: 'test-open-pane',
        onClick: () => (props.openPane as () => void)(),
      }, 'Open'),
      createElement('button', {
        type: 'button',
        className: 'test-report-failure',
        onClick: () => (props.reportFailure as (message: string) => void)('Custom failure'),
      }, 'Fail'),
      createElement('button', {
        type: 'button',
        className: 'test-dismiss',
        onClick: () => (props.dismiss as () => void)(),
      }, 'Dismiss'),
    )
  }
  function BrokenOption() {
    throw new Error('Option crash')
  }
  const snapshot: ModelMenuOptionsSnapshot = {
    sessionId: 'sess-9',
    entries: [
      { id: 'broken-option', component: BrokenOption, props: {} },
      {
        id: 'good-option',
        component: GoodOption,
        props: { extraFlag: true },
        t: key => `translated:${key}`,
      },
    ],
  }
  const modelOptions: ComposerModelOptionsPort = {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
  }
  const warn = console.warn
  console.warn = () => {}
  try {
    await mountPicker({ document, harness, port: state.port, modelOptions })
    const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
    assert.ok(trigger)
    await act(async () => trigger.click())

    assert.ok(document.querySelector('[data-option-id="good-option"] .test-plugin-option'))
    assert.equal(receivedProps[0]?.sessionId, 'sess-9')
    assert.equal(receivedProps[0]?.extraFlag, true)
    assert.equal((receivedProps[0]?.t as (k: string) => string)('hello'), 'translated:hello')

    await act(async () => {
      document.querySelector<HTMLButtonElement>('.test-open-pane')?.click()
    })
    assert.match(document.querySelector('.dsc-model-toast')?.textContent ?? '', /settings pane|设置面板/)

    await act(async () => {
      document.querySelector<HTMLButtonElement>('.test-report-failure')?.click()
    })
    assert.equal(document.querySelector('.dsc-model-toast')?.textContent, 'Custom failure')

    await act(async () => {
      document.querySelector<HTMLButtonElement>('.test-dismiss')?.click()
    })
    assert.equal(document.querySelector('.dsc-model-popover'), null)
  } finally {
    console.warn = warn
    harness.dispose()
  }
})

test('FloatingTooltip appears on RateBadge hover and closes on leave', async () => {
  const document = createDocument()
  const harness = createHarness()
  const profile = {
    id: 'deepseek-v4',
    provider: 'DeepSeek',
    model: 'deepseek-v4',
    peakBadge: '2×',
    offPeakBadge: '1×',
    schedule: {
      timeZone: 'UTC',
      peakDays: [0, 1, 2, 3, 4, 5, 6],
      peakWindows: [{ start: '00:00', end: '00:00' }],
    },
  }
  Object.assign(globalThis, {
    fetch: async () => new Response(JSON.stringify({ profiles: [profile] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  })
  stopRateCatalog()
  await act(async () => {
    loadRateCatalog()
    await new Promise(resolve => setTimeout(resolve, 10))
  })
  const state = createPort([official], { provider: 'deepseek-official', model: 'deepseek-flash' })
  await mountPicker({ document, harness, port: state.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  const rate = document.querySelector<HTMLElement>('.dsc-model-rate')
  assert.ok(rate)
  await act(async () => {
    rate.dispatchEvent(new document.defaultView!.MouseEvent('mouseover', { bubbles: true }))
    await new Promise(resolve => setTimeout(resolve, 110))
  })
  const tooltip = document.body.querySelector<HTMLElement>('.dsc-model-tooltip[role="tooltip"][data-portal="true"]')
  assert.ok(tooltip)
  assert.match(tooltip.textContent ?? '', /Peak rate|Off-peak rate|Promotion/)

  await act(async () => {
    rate.dispatchEvent(new document.defaultView!.MouseEvent('mouseout', { bubbles: true }))
  })
  assert.equal(document.body.querySelector('.dsc-model-tooltip'), null)
  harness.dispose()
  stopRateCatalog()
})

test('SwappingLabel preserves single trigger textContent across model switches', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official, zai], { provider: 'deepseek-official', model: 'deepseek-flash' })
  await mountPicker({ document, harness, port: state.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  assert.equal(trigger.querySelector('.dsc-model-trigger-label')?.textContent, 'DeepSeek V4.1 Flash')

  await act(async () => trigger.click())
  const proRow = document.querySelector<HTMLButtonElement>('[data-model="deepseek-pro"]')
  assert.ok(proRow)
  await act(async () => proRow.click())
  assert.equal(trigger.querySelector('.dsc-model-trigger-label')?.textContent, 'DeepSeek V4 Pro')

  await act(async () => trigger.click())
  const glmRow = document.querySelector<HTMLButtonElement>('[data-provider="zai"][data-model="glm-5.3"]')
  assert.ok(glmRow)
  await act(async () => glmRow.click())
  assert.equal(trigger.querySelector('.dsc-model-trigger-label')?.textContent, 'GLM-5.3')
  harness.dispose()
})
