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

test('model picker replaces the host seat, selects a model, and restores the native seat', async () => {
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
  assert.ok(document.querySelector('style[data-dsc-model-style]'))

  await act(async () => trigger.click())
  assert.equal(trigger.getAttribute('aria-expanded'), 'true')
  const rows = [...document.querySelectorAll<HTMLButtonElement>('.dsc-model-row')]
  assert.equal(rows.length, 2)
  assert.equal(rows[0]?.getAttribute('aria-selected'), 'true')
  assert.match(rows[0]?.textContent ?? '', /The fast one\./u)
  assert.match(rows[1]?.textContent ?? '', /The deeper one\./u)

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

test('quick providers join the first level while the rest stay behind More models', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official, zai], { provider: 'deepseek-official', model: 'deepseek-flash' })
  const settings = createSettings({ quickProviders: ['zai'] })
  await mountPicker({ document, harness, port: state.port, settings: settings.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  assert.equal(document.querySelectorAll('.dsc-model-row').length, 3)
  assert.equal(document.querySelectorAll('.dsc-model-more').length, 0)
  harness.dispose()
})

test('More models opens the catalog, filters it, and resets its query on close', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official, zai], { provider: 'deepseek-official', model: 'deepseek-flash' })
  await mountPicker({ document, harness, port: state.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  const more = document.querySelector<HTMLButtonElement>('.dsc-model-more')
  assert.ok(more)
  await act(async () => {
    more.click()
    await new Promise(resolve => setTimeout(resolve, 0))
  })
  const search = document.querySelector<HTMLInputElement>('.dsc-model-search input')
  assert.ok(search)
  assert.equal(document.activeElement === search, true)
  assert.equal(document.querySelectorAll('.dsc-model-popover').length, 2)
  const catalogRows = () => [...document.querySelectorAll<HTMLButtonElement>('.dsc-model-popover-catalog .dsc-model-row')]
  assert.equal(catalogRows().length, 1)

  const { Simulate } = await import('react-dom/test-utils')
  await act(async () => Simulate.change(search, { target: { value: 'glm' } } as never))
  assert.deepEqual(catalogRows().map(row => row.textContent), ['GLM-5.3'])

  await act(async () => {
    document.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })
  assert.equal(document.querySelector<HTMLInputElement>('.dsc-model-search input')?.value, '')
  assert.ok(document.querySelector('.dsc-model-search input'))
  await act(async () => {
    document.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })
  assert.equal(document.querySelector('.dsc-model-popover'), null)

  await act(async () => trigger.click())
  const reopenedMore = document.querySelector<HTMLButtonElement>('.dsc-model-more')
  assert.ok(reopenedMore)
  await act(async () => {
    reopenedMore.click()
    await new Promise(resolve => setTimeout(resolve, 0))
  })
  assert.equal(document.querySelector<HTMLInputElement>('.dsc-model-search input')?.value, '')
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
  assert.equal(document.querySelector('.dsc-model-popover-primary'), null)
  await act(async () => new Promise(resolve => setTimeout(resolve, 60)))
  assert.ok(document.querySelector('.dsc-model-popover-primary'))
  assert.equal(document.activeElement, outside)

  const more = document.querySelector<HTMLButtonElement>('.dsc-model-more')
  assert.ok(more)
  await act(async () => Simulate.mouseEnter(more))
  await act(async () => new Promise(resolve => setTimeout(resolve, 110)))
  assert.ok(document.querySelector('.dsc-model-popover-catalog'))
  assert.equal(document.activeElement, outside)

  await act(async () => Simulate.mouseLeave(more))
  await act(async () => new Promise(resolve => setTimeout(resolve, 100)))
  assert.ok(document.querySelector('.dsc-model-popover-catalog'))
  await act(async () => new Promise(resolve => setTimeout(resolve, 70)))
  assert.equal(document.querySelector('.dsc-model-popover-catalog'), null)
  assert.equal(document.activeElement, outside)
  harness.dispose()
})

test('search changes travel the catalog card over 300 ms', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official, zai], { provider: 'deepseek-official', model: 'deepseek-flash' })
  const cardAnimations: { frames: Keyframe[]; options: KeyframeAnimationOptions; playState: AnimationPlayState; cancel(): void }[] = []
  const proto = document.defaultView!.Element.prototype as Element & {
    animate?: (frames: Keyframe[], options: number | KeyframeAnimationOptions) => Animation
  }
  proto.getBoundingClientRect = function () {
    const rows = this.querySelectorAll?.('.dsc-model-row').length ?? 0
    const height = this.classList?.contains('dsc-model-popover') === true ? 34 + rows * 30 : 27
    return {
      x: 0,
      y: 0,
      top: 0,
      right: 320,
      bottom: height,
      left: 0,
      width: 320,
      height,
      toJSON: () => ({}),
    } as DOMRect
  }
  proto.animate = function (frames: Keyframe[], options: number | KeyframeAnimationOptions) {
    const animation = {
      frames,
      options: typeof options === 'number' ? { duration: options } : options,
      playState: 'running' as AnimationPlayState,
      onfinish: null as Animation['onfinish'],
      cancel() {
        this.playState = 'idle'
      },
    }
    cardAnimations.push(animation)
    return animation as unknown as Animation
  }

  await mountPicker({ document, harness, port: state.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  const more = document.querySelector<HTMLButtonElement>('.dsc-model-more')
  assert.ok(more)
  await act(async () => more.click())
  await act(async () => new Promise(resolve => setTimeout(resolve, 0)))
  const search = document.querySelector<HTMLInputElement>('.dsc-model-search input')
  assert.ok(search)
  const { Simulate } = await import('react-dom/test-utils')
  await act(async () => Simulate.change(search, { target: { value: 'zzzz' } } as never))

  assert.equal(cardAnimations.length, 1)
  assert.equal(cardAnimations[0]?.options.duration, 300)
  assert.match(String(cardAnimations[0]?.frames[0]?.height), /^\d+(?:\.\d+)?px$/)
  assert.match(String(cardAnimations[0]?.frames[1]?.height), /^\d+(?:\.\d+)?px$/)
  harness.dispose()
})

test('the two-card gap counts as inside and IME composition does not trigger list keys', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official, zai], { provider: 'deepseek-official', model: 'deepseek-flash' })
  const proto = document.defaultView!.Element.prototype
  proto.getBoundingClientRect = function () {
    const catalog = this.classList?.contains('dsc-model-popover-catalog') === true
    return {
      x: catalog ? 210 : 100,
      y: catalog ? 50 : 50,
      top: 50,
      right: catalog ? 300 : 200,
      bottom: 200,
      left: catalog ? 210 : 100,
      width: catalog ? 90 : 100,
      height: 150,
      toJSON: () => ({}),
    } as DOMRect
  }
  await mountPicker({ document, harness, port: state.port })
  const { Simulate } = await import('react-dom/test-utils')
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  const more = document.querySelector<HTMLButtonElement>('.dsc-model-more')
  assert.ok(more)
  await act(async () => {
    more.click()
    await new Promise(resolve => setTimeout(resolve, 0))
  })
  const search = document.querySelector<HTMLInputElement>('.dsc-model-search input')
  const primary = document.querySelector<HTMLElement>('.dsc-model-popover-primary')
  assert.ok(search)
  assert.ok(primary)

  await act(async () => {
    search.dispatchEvent(new document.defaultView!.MouseEvent('pointermove', {
      bubbles: true,
      clientX: 205,
      clientY: 100,
    }))
    Simulate.mouseLeave(more)
  })
  await act(async () => new Promise(resolve => setTimeout(resolve, 220)))
  assert.ok(document.querySelector('.dsc-model-popover-catalog'), 'the pointer still sits in the gap')

  await act(async () => {
    search.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', {
      bubbles: true,
      key: 'Enter',
      isComposing: true,
    }))
    await Promise.resolve()
  })
  assert.deepEqual(state.selections, [])
  assert.ok(document.querySelector('.dsc-model-popover-catalog'))

  await act(async () => {
    search.dispatchEvent(new document.defaultView!.MouseEvent('pointermove', {
      bubbles: true,
      clientX: 600,
      clientY: 400,
    }))
    Simulate.mouseLeave(primary)
  })
  await act(async () => new Promise(resolve => setTimeout(resolve, 180)))
  assert.equal(document.querySelector('.dsc-model-popover-catalog'), null)
  assert.ok(document.querySelector('.dsc-model-popover-primary'))
  harness.dispose()
})

test('typing a printable character on the first level opens the search with that character', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official, zai], { provider: 'deepseek-official', model: 'deepseek-flash' })
  await mountPicker({ document, harness, port: state.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  const row = document.querySelector<HTMLButtonElement>('.dsc-model-row')
  assert.ok(row)
  await act(async () => {
    row.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', { key: 'g', bubbles: true }))
    await new Promise(resolve => setTimeout(resolve, 0))
  })
  assert.equal(document.querySelector<HTMLInputElement>('.dsc-model-search input')?.value, 'g')
  harness.dispose()
})

test('provider groups collapse and reopen only while the picker stays open', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official, zai], { provider: 'deepseek-official', model: 'deepseek-flash' })
  const settings = createSettings({ quickProviders: ['zai'] })
  await mountPicker({ document, harness, port: state.port, settings: settings.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  const toggle = document.querySelector<HTMLButtonElement>('.dsc-model-group-toggle')
  assert.ok(toggle)
  assert.equal(toggle.getAttribute('aria-expanded'), 'true')
  await act(async () => toggle.click())
  assert.equal(toggle.getAttribute('aria-expanded'), 'false')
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

test('a matching peak-rate profile renders a live badge on both menu levels', async () => {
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
  const rate = document.querySelector<HTMLElement>('.dsc-model-popover-primary .dsc-model-rate')
  assert.ok(rate)
  assert.equal(rate.getAttribute('role'), 'img')
  assert.match(rate.getAttribute('aria-label') ?? '', /Peak rate|Off-peak rate|Promotion/)
  harness.dispose()
  stopRateCatalog()
})

test('brand-claimed rows receive data-brand and drop subtitles on unclaimed models once rules load', async () => {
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
    settings: createSettings({ quickProviders: ['custom-gateway'] }).port,
  })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())
  const claimedRow = document.querySelector<HTMLButtonElement>('[data-model="deepseek-flash"]')
  const unclaimedRow = document.querySelector<HTMLButtonElement>('[data-model="custom-flash"]')
  assert.ok(claimedRow)
  assert.ok(unclaimedRow)
  assert.equal(claimedRow.getAttribute('data-brand'), 'deepseek')
  assert.equal(claimedRow.querySelector('.dsc-model-anonymous'), null)
  assert.equal(claimedRow.querySelector('.dsc-model-desc')?.textContent, 'Tier flash line')
  assert.equal(unclaimedRow.getAttribute('data-brand'), null)
  assert.equal(unclaimedRow.querySelector('.dsc-model-desc'), null)
  assert.ok(unclaimedRow.querySelector('.dsc-model-anonymous svg'))
  assert.equal(unclaimedRow.querySelector('.dsc-model-name')?.getAttribute('aria-label'), 'Custom Flash')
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

test('SwappingLabel preserves single trigger textContent across switches and SearchField clear keeps focus', async () => {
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
  const more = document.querySelector<HTMLButtonElement>('.dsc-model-more')
  assert.ok(more)
  await act(async () => {
    more.click()
    await new Promise(resolve => setTimeout(resolve, 0))
  })
  const search = document.querySelector<HTMLInputElement>('.dsc-model-search-input')
  assert.ok(search)
  const { Simulate } = await import('react-dom/test-utils')
  await act(async () => Simulate.change(search, { target: { value: 'glm' } } as never))
  assert.equal(search.value, 'glm')
  const clear = document.querySelector<HTMLButtonElement>('.dsc-model-search-clear')
  assert.ok(clear)
  await act(async () => clear.click())
  assert.equal(search.value, '')
  assert.equal(document.activeElement, search)
  harness.dispose()
})

test('opening Level 2 preserves Level-1 descriptions and the single-rule outside provider row', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([official, zai], { provider: 'zai', model: 'glm-5.3' })
  await mountPicker({ document, harness, port: state.port })
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-model-trigger')
  assert.ok(trigger)
  await act(async () => trigger.click())

  const primary = document.querySelector<HTMLElement>('.dsc-model-popover-primary')
  assert.ok(primary)
  assert.equal(primary.querySelectorAll('.dsc-model-rule').length, 1)
  assert.equal(primary.querySelector('.dsc-model-rule-name')?.textContent, 'Z.ai')
  assert.equal(primary.querySelectorAll('.dsc-model-desc').length, 2)
  const zaiRow = primary.querySelector<HTMLButtonElement>('[data-provider="zai"][data-model="glm-5.3"]')
  assert.ok(zaiRow)

  const more = document.querySelector<HTMLButtonElement>('.dsc-model-more')
  assert.ok(more)
  await act(async () => {
    more.click()
    await new Promise(resolve => setTimeout(resolve, 0))
  })

  assert.ok(document.querySelector('.dsc-model-popover-catalog'))
  assert.equal(primary.querySelectorAll('.dsc-model-desc').length, 2)
  assert.ok(primary.querySelector('[data-provider="zai"][data-model="glm-5.3"]'))
  assert.equal(primary.querySelectorAll('.dsc-model-rule').length, 1)

  await act(async () => {
    primary.querySelector<HTMLButtonElement>('[data-provider="zai"][data-model="glm-5.3"]')?.click()
  })
  assert.equal(document.querySelector('.dsc-model-popover'), null)
  assert.equal(state.selections.length, 0)
  harness.dispose()
})
