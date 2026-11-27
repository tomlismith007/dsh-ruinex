import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createHostServices } from '../src/client/compat/host-services.ts'
import type { RuntimeHostContext } from '../src/client/compat/host/context.ts'
import { DEFAULT_APPEARANCE, DEFAULT_FEATURE_FLAGS } from '../src/client/contracts/settings.ts'

test('host services adapt settings and search catalogs without writing session state', async () => {
  const document = new JSDOM(
    '<!doctype html><html><head></head><body><aside data-slot="sidebar"><button id="new-session">新会话</button></aside><section data-slot="settings.section"></section></body></html>',
  ).window.document
  const writes: [string, unknown][] = []
  const opened: string[] = []
  const panels: string[] = []
  const form = {
    value: { enabled: true },
    getSnapshot() {
      return { value: this.value }
    },
    subscribe() {
      return () => {}
    },
    set(field: string, value: unknown) {
      writes.push([field, value])
      this.value = { ...this.value, [field]: value }
      return true
    },
  }
  const sessions = {
    ids: ['s1', 's2'],
    byId: {
      s1: { displayTitle: 'Alpha session', updatedAt: 20, running: true },
      s2: { displayTitle: 'Beta session', updatedAt: 10 },
    },
  }
  const workspaces = {
    items: [{ workspaceId: 'w1', title: 'Alpha project', path: 'C:/alpha', sessionIds: ['s1'] }],
  }
  const context: RuntimeHostContext = {
    configForms: { get: id => id === 'ui-skin-deepclaude' ? form : undefined },
    sessions: { list: { getSnapshot: () => sessions, subscribe: () => () => {} } },
    workspaces: { list: { getSnapshot: () => workspaces, subscribe: () => () => {} } },
    uiWorkspace: {
      openSession(id) { opened.push(`session:${id}`) },
      openWorkspace(id) { opened.push(`project:${id}`) },
    },
    layout: {
      beginNavigation() {},
      selectPanel(id) { panels.push(id) },
    },
  }

  const services = createHostServices(context, document)
  assert.ok(services.settings)
  assert.ok(services.settingsSurface)
  assert.ok(services.search)
  assert.ok(services.searchSurface)
  assert.ok(services.sidebarGroups)
  assert.ok(services.sidebarGroupsSurface)

  assert.equal(services.settings.getSnapshot(), services.settings.getSnapshot())
  assert.equal(services.settings.getSnapshot().enabled, true)
  assert.equal(services.settings.getSnapshot().features['sidebar-search'], true)
  await services.settings.write({ enabled: false })
  assert.deepEqual(writes, [['enabled', false]])

  const snapshot = services.search.getSnapshot()
  assert.deepEqual(snapshot.recent.map(item => item.id), ['s1', 's2'])
  assert.deepEqual(snapshot.items.map(item => item.kind), ['session', 'session', 'project'])
  assert.deepEqual(services.sidebarGroups.getSnapshot().sessions.map(session => session.status), ['working', 'ended'])

  services.search.open(snapshot.items[0]!)
  services.search.open(snapshot.items[2]!)
  assert.deepEqual(opened, ['session:s1', 'project:w1'])

  const entryHost = document.querySelector('[data-slot="sidebar"]')
  const settingsHost = document.querySelector('[data-slot="settings.section"]')
  assert.ok(entryHost)
  assert.ok(settingsHost)
  const disposeEntry = services.searchSurface.mountEntry(() => {})
  const settingsElement = document.createElement('div')
  const disposeSettings = services.settingsSurface.mount(settingsElement)
  const searchEntry = entryHost.querySelector('[data-dsc-search-entry]')
  assert.ok(searchEntry)
  assert.equal(document.querySelector('#new-session')?.nextElementSibling, searchEntry)
  assert.equal(settingsElement.parentElement, settingsHost)
  disposeEntry()
  disposeSettings()
  assert.equal(entryHost.querySelector('[data-dsc-search-entry]'), null)
  assert.equal(settingsElement.parentElement, null)
})

test('the settings fallback mounts into a visible host and reports once without one', () => {
  const document = new JSDOM('<!doctype html><html><body></body></html>').window.document
  const errors: unknown[][] = []
  const original = console.error
  console.error = (...args: unknown[]) => { errors.push(args) }
  try {
    const services = createHostServices({
      configForms: { get: () => ({ getSnapshot: () => ({ value: {} }), subscribe: () => () => {}, set: () => true }) },
    }, document)
    assert.ok(services.settingsSurface)
    const detached = document.createElement('div')
    const disposeDetached = services.settingsSurface.mount(detached)
    assert.equal(detached.isConnected, false)
    assert.equal(errors.length, 1)

    const host = document.createElement('section')
    host.setAttribute('data-slot', 'settings.section')
    document.body.append(host)
    const mounted = document.createElement('div')
    const disposeMounted = services.settingsSurface.mount(mounted)
    assert.equal(mounted.parentElement, host)
    disposeMounted()
    assert.equal(mounted.isConnected, false)
    disposeDetached()
  } finally {
    console.error = original
  }
})

test('settings survive a reload through the host config form', async () => {
  const form = {
    value: { enabled: true } as Record<string, unknown>,
    getSnapshot() {
      return { value: this.value }
    },
    subscribe() {
      return () => {}
    },
    set(field: string, value: unknown) {
      this.value = { ...this.value, [field]: value }
      return true
    },
  }
  const context: RuntimeHostContext = {
    configForms: { get: id => id === 'ui-skin-deepclaude' ? form : undefined },
  }
  const first = new JSDOM('<!doctype html><html><body></body></html>').window.document
  const before = createHostServices(context, first)
  assert.ok(before.settings)
  assert.equal((await before.settings.write({
    accent: '#123456',
    radius: 12,
    font: 'Inter',
    features: { ...DEFAULT_FEATURE_FLAGS, 'sidebar-search': false },
  })).status, 'applied')

  const second = new JSDOM('<!doctype html><html><body></body></html>').window.document
  const after = createHostServices(context, second)
  assert.ok(after.settings)
  const snapshot = after.settings.getSnapshot()
  assert.equal(snapshot.accent, '#123456')
  assert.equal(snapshot.radius, 12)
  assert.equal(snapshot.font, 'Inter')
  assert.equal(snapshot.features['sidebar-search'], false)
})

test('a rejected host write keeps the last persisted snapshot and reports once', async () => {
  const document = new JSDOM('<!doctype html><html><body></body></html>').window.document
  const form = {
    getSnapshot() {
      return { value: {} }
    },
    subscribe() {
      return () => {}
    },
    set() {
      return false
    },
  }
  const errors: unknown[][] = []
  const original = console.error
  console.error = (...args: unknown[]) => { errors.push(args) }
  try {
    const services = createHostServices({
      configForms: { get: id => id === 'ui-skin-deepclaude' ? form : undefined },
    }, document)
    assert.ok(services.settings)
    assert.equal((await services.settings.write({ enabled: false, accent: '#123456' })).status, 'rolledBack')
    assert.equal((await services.settings.write({ enabled: false })).status, 'rolledBack')
    const snapshot = services.settings.getSnapshot()
    assert.equal(snapshot.enabled, true)
    assert.notEqual(snapshot.accent, '#123456')
    assert.equal(errors.length, 1)
  } finally {
    console.error = original
  }
})

test('a partial settings write restores every field it already changed', async () => {
  const document = new JSDOM('<!doctype html><html><body></body></html>').window.document
  const writes: [string, unknown][] = []
  const form = {
    value: { enabled: true } as Record<string, unknown>,
    getSnapshot() {
      return { value: this.value }
    },
    subscribe() {
      return () => {}
    },
    set(field: string, value: unknown) {
      writes.push([field, value])
      this.value = { ...this.value, [field]: value }
      if (field === 'accent' && value === '#123456') throw new Error('accent is unavailable')
      return true
    },
  }
  const services = createHostServices({
    configForms: { get: id => id === 'ui-skin-deepclaude' ? form : undefined },
  }, document)
  assert.ok(services.settings)

  const outcome = await services.settings.write({ enabled: false, accent: '#123456' })

  assert.equal(outcome.status, 'rolledBack')
  assert.deepEqual(writes, [
    ['enabled', false],
    ['accent', '#123456'],
    ['accent', DEFAULT_APPEARANCE.accent],
    ['enabled', true],
  ])
  assert.equal(form.value.enabled, true)
  assert.equal(form.value.accent, DEFAULT_APPEARANCE.accent)
  assert.equal(services.settings.getSnapshot().enabled, true)
  assert.equal(services.settings.getSnapshot().accent, DEFAULT_APPEARANCE.accent)
})

test('a failed rollback exposes both sides of a settings divergence', async () => {
  const document = new JSDOM('<!doctype html><html><body></body></html>').window.document
  const form = {
    value: { enabled: true } as Record<string, unknown>,
    getSnapshot() {
      return { value: this.value }
    },
    subscribe() {
      return () => {}
    },
    set(field: string, value: unknown) {
      if (field === 'accent') {
        this.value = { ...this.value, accent: '#123456' }
        throw new Error('accent is unavailable')
      }
      if (field === 'enabled' && value === true) {
        throw new Error('enabled cannot be restored')
      }
      this.value = { ...this.value, [field]: value }
      return true
    },
  }
  const services = createHostServices({
    configForms: { get: id => id === 'ui-skin-deepclaude' ? form : undefined },
  }, document)
  assert.ok(services.settings)

  const outcome = await services.settings.write({ enabled: false, accent: '#123456' })

  assert.equal(outcome.status, 'diverged')
  if (outcome.status !== 'diverged') return
  assert.equal(outcome.port.enabled, true)
  assert.equal(outcome.port.accent, DEFAULT_APPEARANCE.accent)
  assert.equal(outcome.host.enabled, false)
  assert.equal(outcome.host.accent, '#123456')
  assert.deepEqual(services.settings.getSnapshot(), outcome.host)
})

test('overlapping settings writes apply in order without an older commit', async () => {
  const document = new JSDOM('<!doctype html><html><body></body></html>').window.document
  let release = (): void => {}
  const gate = new Promise<void>(resolve => { release = resolve })
  const writes: [string, unknown][] = []
  const form = {
    value: { enabled: true } as Record<string, unknown>,
    getSnapshot() {
      return { value: this.value }
    },
    subscribe() {
      return () => {}
    },
    set(field: string, value: unknown) {
      writes.push([field, value])
      if (field === 'enabled') {
        return gate.then(() => {
          this.value = { ...this.value, enabled: value }
          return true
        })
      }
      this.value = { ...this.value, [field]: value }
      return true
    },
  }
  const services = createHostServices({
    configForms: { get: id => id === 'ui-skin-deepclaude' ? form : undefined },
  }, document)
  assert.ok(services.settings)

  const first = services.settings.write({ enabled: false })
  const second = services.settings.write({ accent: '#123456' })
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.deepEqual(writes, [['enabled', false]])

  release()
  assert.equal((await first).status, 'applied')
  assert.equal((await second).status, 'applied')
  assert.deepEqual(writes, [['enabled', false], ['accent', '#123456']])
  assert.equal(services.settings.getSnapshot().enabled, false)
  assert.equal(services.settings.getSnapshot().accent, '#123456')
})

test('a partial feature write persists the merged map and isolates listener failures', async () => {
  const document = new JSDOM('<!doctype html><html><body></body></html>').window.document
  const writes: [string, unknown][] = []
  const form = {
    value: {
      enabled: true,
      features: { 'sidebar-search': false, 'sidebar-groups': false, 'conversation-notices': true },
    } as Record<string, unknown>,
    getSnapshot() {
      return { value: this.value }
    },
    subscribe() {
      return () => {}
    },
    set(field: string, value: unknown) {
      writes.push([field, value])
      this.value = { ...this.value, [field]: value }
      return true
    },
  }
  const services = createHostServices({
    configForms: { get: id => id === 'ui-skin-deepclaude' ? form : undefined },
  }, document)
  assert.ok(services.settings)
  const seen: string[] = []
  services.settings.subscribe(() => {
    seen.push('bad')
    throw new Error('listener boom')
  })
  services.settings.subscribe(() => seen.push('good'))
  const errors: unknown[][] = []
  const original = console.error
  console.error = (...args: unknown[]) => { errors.push(args) }
  try {
    assert.equal((await services.settings.write({ features: { 'composer-memory': false } })).status, 'applied')
  } finally {
    console.error = original
  }

  assert.equal(writes.length, 1)
  assert.equal(writes[0]?.[0], 'features')
  const persisted = writes[0]?.[1] as Record<string, boolean>
  assert.equal(persisted['sidebar-search'], false)
  assert.equal(persisted['sidebar-groups'], false)
  assert.equal(persisted['conversation-notices'], true)
  assert.equal(persisted['composer-memory'], false)
  assert.equal(persisted['tool-calls'], true)
  assert.deepEqual(seen, ['bad', 'good'])
  assert.match(String(errors[0]?.[0]), /settings listener failed/)
})

test('an external host form change reaches the theme settings', () => {
  const document = new JSDOM('<!doctype html><html><body></body></html>').window.document
  let value: Record<string, unknown> = { enabled: true }
  let listener: (() => void) | undefined
  const form = {
    getSnapshot() {
      return { value }
    },
    subscribe(next: () => void) {
      listener = next
      return () => {}
    },
    set(field: string, next: unknown) {
      value = { ...value, [field]: next }
      return true
    },
  }
  const services = createHostServices({
    configForms: { get: id => id === 'ui-skin-deepclaude' ? form : undefined },
  }, document)
  assert.ok(services.settings)
  assert.equal(services.settings.getSnapshot().enabled, true)

  value = { ...value, accent: '#123456', enabled: false }
  listener?.()
  assert.equal(services.settings.getSnapshot().accent, '#123456')
  assert.equal(services.settings.getSnapshot().enabled, false)
})

test('the context ring cache follows the active session, not the previous one', () => {
  const document = new JSDOM('<!doctype html><html><body></body></html>').window.document
  let snapshot = {
    ids: ['s1', 's2'],
    byId: { s1: {}, s2: {} },
    current: 's1',
    projectionsBySession: {
      s1: { values: { contextPressure: { contextWindow: 100, pressureTokens: 42 } } },
      s2: { values: { contextPressure: { contextWindow: 200, pressureTokens: 80 } } },
    },
  }
  const listeners = new Set<() => void>()
  const uiSession = { currentSessionId: 's1' as string | null }
  const context: RuntimeHostContext = {
    sessions: {
      list: {
        getSnapshot: () => snapshot,
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
      },
    },
    uiSession,
  }
  const services = createHostServices(context, document)
  assert.ok(services.composerContext)
  assert.deepEqual(services.composerContext.getSnapshot(), { used: 42, window: 100 })

  /* The same list snapshot, a new active session: the cache key must include it. */
  uiSession.currentSessionId = 's2'
  assert.deepEqual(services.composerContext.getSnapshot(), { used: 80, window: 200 })

  /* The list version changes too: subscribers see the new reading. */
  let notified = 0
  const off = services.composerContext.subscribe(() => { notified += 1 })
  snapshot = { ...snapshot, current: 's2', ids: ['s2', 's1'] }
  for (const listener of listeners) listener()
  assert.deepEqual(services.composerContext.getSnapshot(), { used: 80, window: 200 })
  assert.equal(notified, 1)
  off()
})

test('a late sessions catalog still feeds the composer context port', () => {
  const document = new JSDOM(
    '<!doctype html><html><body><main data-conversation-session="s1"></main></body></html>',
  ).window.document
  const snapshot = {
    ids: ['s1'],
    byId: { s1: {} },
    current: 's1',
    projectionsBySession: {
      s1: { values: { contextPressure: { contextWindow: 100, pressureTokens: 42 } } },
    },
  }
  const sessions = {
    list: {
      getSnapshot: () => snapshot,
      subscribe: () => () => {},
    },
  }
  const scope = {
    sessions,
    get(name: string) {
      return name === 'sessions' ? sessions : undefined
    },
    inject(_dependencies: readonly string[], run: (next: RuntimeHostContext) => (() => void) | void) {
      run(scope as unknown as RuntimeHostContext)
    },
  } as unknown as RuntimeHostContext
  let deliver: (() => void) | undefined
  const context = {
    get() {
      return undefined
    },
    inject(dependencies: readonly string[], run: (next: RuntimeHostContext) => (() => void) | void) {
      if (dependencies.includes('sessions')) {
        deliver = () => {
          run(scope)
        }
        return
      }
      run(scope)
    },
  } as unknown as RuntimeHostContext

  const services = createHostServices(context, document)
  assert.ok(services.composerContext)
  assert.equal(services.composerContext.getSnapshot(), null)

  deliver?.()
  assert.deepEqual(services.composerContext.getSnapshot(), { used: 42, window: 100 })
})

test('host services expose the sidebar actions slot', () => {  const document = new JSDOM('<!doctype html><html><body><aside data-slot="sidebar"></aside></body></html>').window.document
  const calls: [string, Record<string, unknown>][] = []
  const context: RuntimeHostContext = {
    slots: {
      entriesOfSlot: () => [],
      subscribe: () => () => {},
      inject(name, register) {
        calls.push(['inject', { name }])
        return register()
      },
      register(options) {
        calls.push(['register', options])
        return () => {}
      },
    },
  }
  const services = createHostServices(context, document)
  assert.ok(services.sidebarActions)
  const dispose = services.sidebarActions.register({
    id: 'dsh-deepclaude-edit-sidebar',
    order: 10,
    component: () => null,
  })
  assert.equal(calls[0]?.[0], 'inject')
  assert.equal(calls[0]?.[1].name, 'sidebar.panellist.actions')
  assert.equal(calls[1]?.[0], 'register')
  assert.equal(calls[1]?.[1].id, 'dsh-deepclaude-edit-sidebar')
  dispose()
})

test('search entry replaces the expanded brand row and becomes a rail row when collapsed', () => {
  const expanded = new JSDOM(
    '<!doctype html><html><body><aside data-slot="sidebar">'
      + '<div class="wtg9ga_root"><div class="wtg9ga_logoRow">'
      + '<button class="wtg9ga_brand" aria-label="New session"><span data-slot="sidebar.brand.mark"><svg></svg></span></button>'
      + '<button class="wtg9ga_toggle" aria-label="Collapse"></button>'
      + '</div><button class="wtg9ga_newSession" aria-label="New session">New session</button></div>'
      + '</aside></body></html>',
  ).window.document
  const expandedServices = createHostServices({}, expanded)
  const expandedEntry = expandedServices.searchSurface?.mountEntry(() => {})
  const expandedLogoRow = expanded.querySelector('.wtg9ga_logoRow')
  const expandedBrand = expanded.querySelector('.wtg9ga_brand')
  const expandedSearch = expanded.querySelector('[data-dsc-search-entry]')
  assert.ok(expandedEntry)
  assert.ok(expandedLogoRow)
  assert.ok(expandedBrand)
  assert.ok(expandedSearch)
  assert.equal(expandedSearch.parentElement, expandedLogoRow)
  assert.equal(expandedSearch.previousElementSibling, expandedBrand)
  assert.equal(expandedSearch.querySelector('.dsc-sidebar-search-keys')?.textContent, 'Ctrl K')
  expandedEntry()
  assert.equal(expanded.querySelector('[data-dsc-search-entry]'), null)

  const collapsed = new JSDOM(
    '<!doctype html><html><body><aside data-slot="sidebar">'
      + '<div class="wtg9ga_root wtg9ga_collapsed"><div class="wtg9ga_logoRow">'
      + '<button class="wtg9ga_toggle" aria-label="Expand"></button>'
      + '</div></div></aside></body></html>',
  ).window.document
  const collapsedServices = createHostServices({}, collapsed)
  const collapsedEntry = collapsedServices.searchSurface?.mountEntry(() => {})
  const collapsedLogoRow = collapsed.querySelector('.wtg9ga_logoRow')
  const collapsedSearch = collapsed.querySelector('[data-dsc-search-entry]')
  assert.ok(collapsedEntry)
  assert.ok(collapsedLogoRow)
  assert.ok(collapsedSearch)
  assert.equal(collapsedSearch.previousElementSibling, collapsedLogoRow)
  collapsedEntry()
})

test('composer model port keeps the current model visible while its catalog loads', () => {
  const document = new JSDOM(
    '<!doctype html><html><body><main data-conversation-session="session-1">'
      + '<div data-slot="conversation.input.model"><button><span data-slot="conversation.input.model.label">'
      + 'DeepSeek V4.1 Flash · WorkBuddy AI</span></button></div>'
      + '</main></body></html>',
  ).window.document
  let snapshot: {
    groups: {
      id: string
      name: string
      models: { id: string; name: string }[]
    }[]
    current: { provider: string; model: string } | null
  } = {
    groups: [],
    current: null,
  }
  const directory = {
    store: {
      getSnapshot: () => snapshot,
      subscribe: () => () => {},
    },
    select() {},
    load: async () => {},
  }
  const services = createHostServices({
    modelDirectories: {
      directoryFor(sessionId) {
        assert.equal(sessionId, 'session-1')
        return directory
      },
    },
  }, document)

  assert.ok(services.composerModel)
  assert.equal(
    services.composerModel.getSnapshot().currentEntry,
    null,
    'an empty directory has no resolved current model',
  )

  snapshot = {
    groups: [],
    current: { provider: 'magpie', model: 'workbuddy-ai/deepseek-v4.1-flash' },
  }
  assert.equal(
    services.composerModel.getSnapshot().currentEntry,
    null,
    'a raw model id is not presented before its catalog group arrives',
  )

  snapshot = {
    groups: [{
      id: 'magpie',
      name: 'Magpie',
      models: [{
        id: 'workbuddy-ai/deepseek-v4.1-flash',
        name: 'DeepSeek V4.1 Flash · WorkBuddy AI',
      }],
    }],
    current: { provider: 'magpie', model: 'workbuddy-ai/deepseek-v4.1-flash' },
  }
  assert.equal(
    services.composerModel.getSnapshot().currentEntry?.model.name,
    'DeepSeek V4.1 Flash · WorkBuddy AI',
    'the catalog name replaces the fallback once it arrives',
  )

  snapshot = { groups: [], current: null }
  assert.equal(
    services.composerModel.getSnapshot().currentEntry?.model.name,
    'DeepSeek V4.1 Flash · WorkBuddy AI',
    'a directory refresh does not blank the last known model',
  )
})

test('composer model snapshots stay within one session and survive selecting re-enumeration', async () => {
  const dom = new JSDOM(
    '<!doctype html><html><body><main data-conversation-session="session-a">'
      + '<div data-slot="conversation.input.model"></div></main></body></html>',
  )
  const document = dom.window.document
  type State = {
    status?: 'idle' | 'loading' | 'ready' | 'selecting' | 'error'
    groups: {
      id: string
      name: string
      models: {
        id: string
        name: string
        reasoning?: { defaultEffort?: string; efforts?: { id: string; name: string }[] }
      }[]
    }[]
    current: { provider: string; model: string; reasoningEffort?: string } | null
  }
  const states = new Map<string, State>([
    ['session-a', {
      status: 'ready',
      groups: [{
        id: 'provider-a',
        name: 'Provider A',
        models: [{
          id: 'model-a',
          name: 'Model A',
          reasoning: {
            defaultEffort: 'high',
            efforts: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }],
          },
        }],
      }],
      current: { provider: 'provider-a', model: 'model-a', reasoningEffort: 'high' },
    }],
    ['session-b', { status: 'idle', groups: [], current: null }],
  ])
  const services = createHostServices({
    modelDirectories: {
      directoryFor(sessionId) {
        return {
          store: {
            getSnapshot: () => states.get(sessionId) ?? { groups: [], current: null },
            subscribe: () => () => {},
          },
          select: async () => ({ ok: false, error: { message: 'Host rejected the model' } }),
          load: async () => states.get(sessionId) ?? { groups: [], current: null },
        }
      },
    },
  }, document)

  assert.ok(services.composerModel)
  assert.ok(services.composerEffort)
  assert.equal(services.composerModel.getSnapshot().currentEntry?.model.name, 'Model A')
  assert.deepEqual(services.composerEffort.getSnapshot(), {
    options: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }],
    selected: 'high',
  })

  states.set('session-a', {
    status: 'selecting',
    groups: [],
    current: { provider: 'provider-a', model: 'model-a', reasoningEffort: 'high' },
  })
  const selecting = services.composerModel.getSnapshot()
  assert.equal(selecting.phase, 'selecting')
  assert.equal(selecting.currentEntry?.model.name, 'Model A')
  assert.equal(services.composerEffort.getSnapshot().selected, 'high')

  document.querySelector('main')?.setAttribute('data-conversation-session', 'session-b')
  const sessionB = services.composerModel.getSnapshot()
  assert.equal(sessionB.sessionId, 'session-b')
  assert.equal(sessionB.currentEntry, null)
  assert.deepEqual(sessionB.groups, [])
  assert.deepEqual(services.composerEffort.getSnapshot(), { options: [], selected: undefined })

  document.querySelector('main')?.setAttribute('data-conversation-session', 'session-a')
  const backToA = services.composerModel.getSnapshot()
  assert.equal(backToA.sessionId, 'session-a')
  assert.equal(backToA.currentEntry, null, 'the switching boundary discards the held catalog')

  assert.deepEqual(
    await services.composerModel.select({ provider: 'provider-a', model: 'model-a' }),
    { ok: false, message: 'Host rejected the model' },
  )
})

test('composer effort port reads and writes the current selection reasoning effort', () => {
  const document = new JSDOM(
    '<!doctype html><html><body><main data-conversation-session="session-1"></main></body></html>',
  ).window.document
  let snapshot: {
    groups: {
      id: string
      name: string
      models: {
        id: string
        name: string
        reasoning: {
          defaultEffort: string
          efforts: { id: string; name: string }[]
        }
      }[]
    }[]
    current: { provider: string; model: string; reasoningEffort?: string } | null
  } = {
    groups: [{
      id: 'magpie',
      name: 'Magpie',
      models: [{
        id: 'deepseek-v4.1-flash',
        name: 'DeepSeek V4.1 Flash',
        reasoning: {
          defaultEffort: 'max',
          efforts: [
            { id: 'low', name: 'Low' },
            { id: 'high', name: 'High' },
            { id: 'max', name: 'Max' },
          ],
        },
      }],
    }],
    current: {
      provider: 'magpie',
      model: 'deepseek-v4.1-flash',
      reasoningEffort: 'low',
    },
  }
  const writes: unknown[] = []
  const directory = {
    store: {
      getSnapshot: () => snapshot,
      subscribe: () => () => {},
    },
    select(selection: unknown) {
      writes.push(selection)
    },
    load: async () => {},
  }
  const services = createHostServices({
    modelDirectories: {
      directoryFor(sessionId) {
        assert.equal(sessionId, 'session-1')
        return directory
      },
    },
  }, document)

  assert.ok(services.composerEffort)
  assert.equal(services.composerEffort.getSnapshot().selected, 'low')
  services.composerEffort.select('high')
  assert.deepEqual(writes, [{
    provider: 'magpie',
    model: 'deepseek-v4.1-flash',
    reasoningEffort: 'high',
  }])

  snapshot = {
    ...snapshot,
    current: {
      provider: 'magpie',
      model: 'deepseek-v4.1-flash',
      reasoningEffort: 'high',
    },
  }
  assert.equal(services.composerEffort.getSnapshot().selected, 'high')

  snapshot = {
    ...snapshot,
    current: {
      provider: 'magpie',
      model: 'deepseek-v4.1-flash',
    },
  }
  assert.equal(services.composerEffort.getSnapshot().selected, 'max')
})

test('composerModelOptions adapts third-party model slot entries, skips agent-team, and reacts to slot/session updates', () => {
  let currentSession: string | null = 's-one'
  const slotListeners = new Set<() => void>()
  const sessionListeners = new Set<() => void>()
  const localeListeners = new Set<() => void>()
  let includeSecond = false
  const injectedCalls: string[] = []
  const CustomRow = () => null
  const TeamRow = () => null
  const SecondRow = () => null
  const document = new JSDOM('<!doctype html><html><body></body></html>').window.document
  const context: RuntimeHostContext = {
    uiSession: {
      currentSessionId: currentSession,
      subscribe(listener) {
        sessionListeners.add(listener)
        return () => sessionListeners.delete(listener)
      },
    },
    locale: {
      bind(namespace) {
        return key => `${namespace}:${key}`
      },
      subscribe(listener) {
        localeListeners.add(listener)
        return () => localeListeners.delete(listener)
      },
    },
    slots: {
      entriesOfSlot(slotKey) {
        if (slotKey !== 'conversation.input.model.options') return []
        const entries: {
          readonly options: { readonly id?: string }
          readonly component?: unknown
          readonly locale?: string
          inject?(sessionId?: string): Record<string, unknown>
        }[] = [
          {
            options: { id: 'agent-team' },
            component: TeamRow,
          },
          {
            options: { id: 'custom-option' },
            component: CustomRow,
            locale: 'plugin.custom',
            inject(sessionId?: string) {
              injectedCalls.push(sessionId ?? '')
              return { badge: `for-${sessionId}` }
            },
          },
        ]
        if (includeSecond) {
          entries.push({
            options: { id: 'second-option' },
            component: SecondRow,
            inject() {
              throw new Error('broken inject')
            },
          })
        }
        return entries
      },
      subscribe(slotKey, listener) {
        if (slotKey !== 'conversation.input.model.options') return () => {}
        slotListeners.add(listener)
        return () => slotListeners.delete(listener)
      },
    },
  }

  const services = createHostServices(context, document)
  assert.ok(services.composerModelOptions)
  const first = services.composerModelOptions.getSnapshot()
  assert.equal(services.composerModelOptions.getSnapshot(), first)
  assert.equal(first.sessionId, 's-one')
  assert.equal(first.entries.length, 1)
  assert.equal(first.entries[0]?.id, 'custom-option')
  assert.equal(first.entries[0]?.component, CustomRow)
  assert.deepEqual(first.entries[0]?.props, { badge: 'for-s-one' })
  assert.equal(first.entries[0]?.t?.('label'), 'plugin.custom:label')
  assert.deepEqual(injectedCalls, ['s-one'])

  let events = 0
  const unsubscribe = services.composerModelOptions.subscribe(() => {
    events += 1
  })
  includeSecond = true
  for (const listener of slotListeners) listener()
  assert.equal(events, 1)
  const second = services.composerModelOptions.getSnapshot()
  assert.deepEqual(second.entries.map(item => item.id), ['custom-option', 'second-option'])
  assert.deepEqual(second.entries[1]?.props, {})

  currentSession = 's-two'
  ;(context.uiSession as { currentSessionId: string | null }).currentSessionId = currentSession
  for (const listener of sessionListeners) listener()
  assert.equal(events, 2)
  const third = services.composerModelOptions.getSnapshot()
  assert.equal(third.sessionId, 's-two')
  assert.deepEqual(third.entries[0]?.props, { badge: 'for-s-two' })
  unsubscribe()
})

