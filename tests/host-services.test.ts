import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createHostServices } from '../src/client/compat/host-services.ts'
import type { RuntimeHostContext } from '../src/client/compat/host-services.ts'
import { DEFAULT_FEATURE_FLAGS } from '../src/client/contracts/settings.ts'

test('host services adapt settings and search catalogs without writing session state', () => {
  const document = new JSDOM(
    '<!doctype html><html><head></head><body><aside data-slot="sidebar"></aside><section data-slot="settings.section"></section></body></html>',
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
  const settingsHost = document.querySelector('[data-slot="settings.section"]')
  assert.ok(entryHost)
  assert.ok(settingsHost)
  const disposeEntry = services.searchSurface.mountEntry(() => {})
  const settingsElement = document.createElement('div')
  const disposeSettings = services.settingsSurface.mount(settingsElement)
  assert.ok(entryHost.querySelector('[data-dsc-search-entry]'))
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
  assert.equal(snapshot.features['sidebar-groups'], true)
})
