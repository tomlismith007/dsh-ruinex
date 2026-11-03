import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createHostServices } from '../src/client/compat/host-services.ts'
import type { RuntimeHostContext } from '../src/client/compat/host-services.ts'
import { DEFAULT_FEATURE_FLAGS } from '../src/client/contracts/settings.ts'

test('host services adapt settings and search catalogs without writing session state', () => {
  const document = new JSDOM(
    '<!doctype html><html><head></head><body><aside data-slot="sidebar"><button id="new-session">新会话</button></aside><section data-slot="settings.section" data-dsh-deepclaude-settings></section></body></html>',
  ).window.document
  const writes: [string, unknown][] = []
  const opened: string[] = []
  const panels: string[] = []
  const form = {
    value: { enabled: true, density: 'compact' },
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
  assert.equal(services.settings.getSnapshot().density, 'compact')
  assert.equal(services.settings.getSnapshot().features['sidebar-search'], true)
  services.settings.write({ enabled: false, density: 'comfortable' })
  assert.deepEqual(writes, [['enabled', false], ['density', 'comfortable']])

  const snapshot = services.search.getSnapshot()
  assert.deepEqual(snapshot.recent.map(item => item.id), ['s1', 's2'])
  assert.deepEqual(snapshot.items.map(item => item.kind), ['session', 'session', 'project'])
  assert.deepEqual(services.sidebarGroups.getSnapshot().sessions.map(session => session.status), ['working', 'ended'])

  services.search.open(snapshot.items[0]!)
  services.search.open(snapshot.items[2]!)
  assert.deepEqual(opened, ['session:s1', 'project:w1'])

  const entryHost = document.querySelector('[data-slot="sidebar"]')
  const settingsHost = document.querySelector('[data-dsh-deepclaude-settings]')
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

test('settings survive a reload through the host config form', () => {
  const form = {
    value: { enabled: true, density: 'comfortable' } as Record<string, unknown>,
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
  before.settings.write({
    accent: '#123456',
    radius: 12,
    font: 'Inter',
    features: { ...DEFAULT_FEATURE_FLAGS, 'sidebar-search': false },
  })

  const second = new JSDOM('<!doctype html><html><body></body></html>').window.document
  const after = createHostServices(context, second)
  assert.ok(after.settings)
  const snapshot = after.settings.getSnapshot()
  assert.equal(snapshot.accent, '#123456')
  assert.equal(snapshot.radius, 12)
  assert.equal(snapshot.font, 'Inter')
  assert.equal(snapshot.features['sidebar-search'], false)
  assert.equal(snapshot.features['sidebar-groups'], false)
})

test('theme settings stay responsive when the host form rejects a write', () => {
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
  const services = createHostServices({
    configForms: { get: id => id === 'ui-skin-deepclaude' ? form : undefined },
  }, document)
  assert.ok(services.settings)
  services.settings.write({ enabled: false, density: 'compact', accent: '#123456' })
  const snapshot = services.settings.getSnapshot()
  assert.equal(snapshot.enabled, false)
  assert.equal(snapshot.density, 'compact')
  assert.equal(snapshot.accent, '#123456')
})

test('host services expose the sidebar actions slot', () => {
  const document = new JSDOM('<!doctype html><html><body><aside data-slot="sidebar"></aside></body></html>').window.document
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
    services.composerModel.getSnapshot().selected?.name,
    'DeepSeek V4.1 Flash · WorkBuddy AI',
    'the host label keeps the trigger occupied before the directory resolves a current model',
  )

  snapshot = {
    groups: [],
    current: { provider: 'magpie', model: 'workbuddy-ai/deepseek-v4.1-flash' },
  }
  assert.equal(
    services.composerModel.getSnapshot().selected?.name,
    'workbuddy-ai/deepseek-v4.1-flash',
    'the raw current model id keeps the trigger occupied while groups are empty',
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
    services.composerModel.getSnapshot().selected?.name,
    'DeepSeek V4.1 Flash · WorkBuddy AI',
    'the catalog name replaces the fallback once it arrives',
  )

  snapshot = { groups: [], current: null }
  assert.equal(
    services.composerModel.getSnapshot().selected?.name,
    'DeepSeek V4.1 Flash · WorkBuddy AI',
    'a directory refresh does not blank the last known model',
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
