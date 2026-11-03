import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { sidebarGroupsFeature } from '../src/client/features/sidebar-groups/mount.ts'
import type {
  SidebarGroupsPort, SidebarGroupsSnapshot, SidebarGroupsSurfacePort,
} from '../src/client/contracts/sidebar.ts'

function createDocument() {
  return new JSDOM(
    '<!doctype html><html><head></head><body><aside data-slot="sidebar"><div id="list"><button data-row-key="session:s1">S1</button><button data-row-key="session:s2">S2</button><button data-row-key="session:s3">S3</button><button data-row-key="session:s4">S4</button><button data-row-key="session:s5">S5</button></div></aside></body></html>',
    { url: 'http://localhost/' },
  ).window.document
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
  return {
    ctx,
    logger,
    dispose() {
      for (const disposer of disposers.splice(0).reverse()) disposer()
    },
  }
}

function createPort(initial: SidebarGroupsSnapshot) {
  let snapshot = initial
  const listeners = new Set<() => void>()
  const port: SidebarGroupsPort = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
  return {
    port,
    update(next: SidebarGroupsSnapshot) {
      snapshot = next
      for (const listener of listeners) listener()
    },
  }
}

function createSurface(document: Document) {
  const list = document.querySelector<HTMLElement>('#list')
  const listeners = new Set<() => void>()
  const surface: SidebarGroupsSurfacePort = {
    list: () => list,
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
  return { surface, notify() { for (const listener of listeners) listener() } }
}

test('status groups annotate host rows without moving them and sync pin/status changes', () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort({
    sessions: [
      { id: 's1', status: 'input', pinned: true },
      { id: 's2', status: 'working', pinned: false },
      { id: 's3', status: 'ended', pinned: false },
      { id: 's4', status: 'working', pinned: false },
      { id: 's5', status: 'input', pinned: false },
    ],
    currentId: 's2',
  })
  const surface = createSurface(document)
  const list = document.querySelector<HTMLElement>('#list')
  assert.ok(list)
  const rows = [...list.querySelectorAll<HTMLElement>('[data-row-key]')]

  const dispose = activateTheme(harness.ctx, {
    document,
    features: [sidebarGroupsFeature],
    host: { sidebarGroups: state.port, sidebarGroupsSurface: surface.surface },
    logger: harness.logger,
  })

  assert.equal(list.getAttribute('data-dsc-grouped'), 'true')
  assert.deepEqual(
    [...list.querySelectorAll('[data-dsc-group-heading]')].map(node => node.textContent),
    ['Pinned', 'Needs input', 'Working', 'Idle'],
  )
  const heading = list.querySelector<HTMLButtonElement>('[data-dsc-group-heading]')
  assert.ok(heading)
  const textNode = heading.firstChild
  surface.notify()
  surface.notify()
  assert.equal(list.querySelector('[data-dsc-group-heading]'), heading)
  assert.equal(heading.firstChild, textNode, 'unchanged labels must not rewrite text nodes')

  assert.equal(rows[0]?.getAttribute('data-dsc-group'), 'pinned')
  assert.equal(rows[1]?.getAttribute('data-dsc-group'), 'working')
  assert.equal(rows[2]?.getAttribute('data-dsc-group'), 'ended')
  assert.equal(rows[4]?.getAttribute('data-dsc-group'), 'input')
  for (const row of rows) assert.ok(row.parentElement === list)

  const working = [...list.querySelectorAll<HTMLButtonElement>('[data-dsc-group-heading]')]
    .find(heading => heading.textContent === 'Working')
  assert.ok(working)
  working.click()
  assert.equal(working.getAttribute('aria-expanded'), 'false')
  assert.equal(rows[1]?.hasAttribute('data-dsc-group-hidden'), false)
  assert.equal(rows[3]?.hasAttribute('data-dsc-group-hidden'), true)

  state.update({
    sessions: [
      { id: 's1', status: 'working', pinned: false },
      { id: 's2', status: 'working', pinned: false },
      { id: 's3', status: 'ended', pinned: false },
      { id: 's4', status: 'working', pinned: false },
      { id: 's5', status: 'input', pinned: false },
    ],
    currentId: 's2',
  })

  assert.equal(rows[0]?.getAttribute('data-dsc-group'), 'working')
  assert.equal(
    [...list.querySelectorAll('[data-dsc-group-heading]')].some(heading => heading.textContent === 'Pinned'),
    false,
  )

  dispose()
  assert.equal(list.hasAttribute('data-dsc-grouped'), false)
  assert.equal(list.querySelector('[data-dsc-group-heading]'), null)
  for (const row of rows) {
    assert.equal(row.hasAttribute('data-dsc-group'), false)
    assert.equal(row.hasAttribute('data-dsc-group-hidden'), false)
    assert.equal(row.style.getPropertyValue('--dsc-group-order'), '')
  }
})

test('workspace mode groups host rows by project and can show empty project sections', () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort({
    sessions: [
      { id: 's1', status: 'ended', pinned: false, workspaceId: 'w1' },
      { id: 's2', status: 'working', pinned: false, workspaceId: 'w2' },
      { id: 's3', status: 'ended', pinned: false, workspaceId: 'w1' },
      { id: 's4', status: 'ended', pinned: false, workspaceId: 'w3' },
      { id: 's5', status: 'input', pinned: false, workspaceId: 'w2' },
    ],
    currentId: 's2',
    mode: 'workspace',
    workspaces: [
      { id: 'w1', title: 'Alpha' },
      { id: 'w2', title: 'Beta' },
      { id: 'w3', title: 'Gamma' },
    ],
    showEmpty: true,
  })
  const surface = createSurface(document)
  const list = document.querySelector<HTMLElement>('#list')
  assert.ok(list)
  const rows = [...list.querySelectorAll<HTMLElement>('[data-row-key]')]

  const dispose = activateTheme(harness.ctx, {
    document,
    features: [sidebarGroupsFeature],
    host: { sidebarGroups: state.port, sidebarGroupsSurface: surface.surface },
    logger: harness.logger,
  })

  assert.deepEqual(
    [...list.querySelectorAll('[data-dsc-group-heading]')].map(node => node.textContent),
    ['Alpha', 'Beta', 'Gamma', 'Other'],
  )
  assert.equal(rows[0]?.getAttribute('data-dsc-group'), 'workspace:w1')
  assert.equal(rows[1]?.getAttribute('data-dsc-group'), 'workspace:w2')
  assert.equal(rows[3]?.getAttribute('data-dsc-group'), 'workspace:w3')
  dispose()
})

test('cleanup clears group marks after the host replaces the sidebar list', () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort({
    sessions: [
      { id: 's1', status: 'working', pinned: false },
      { id: 's2', status: 'ended', pinned: false },
    ],
    currentId: 's1',
  })
  const surface = createSurface(document)
  const list = document.querySelector<HTMLElement>('#list')
  assert.ok(list)

  const dispose = activateTheme(harness.ctx, {
    document,
    features: [sidebarGroupsFeature],
    host: { sidebarGroups: state.port, sidebarGroupsSurface: surface.surface },
    logger: harness.logger,
  })
  assert.ok(list.querySelector('[data-dsc-group-heading]'))

  const replacement = list.cloneNode(true) as HTMLElement
  list.replaceWith(replacement)
  dispose()

  assert.equal(document.querySelector('[data-dsc-group-heading]'), null)
  assert.equal(document.querySelector('[data-dsc-group]'), null)
  assert.equal(document.querySelector('[data-dsc-group-hidden]'), null)
  assert.equal(document.querySelector('[data-dsc-grouped]'), null)
  for (const row of replacement.querySelectorAll<HTMLElement>('[data-row-key]')) {
    assert.equal(row.style.getPropertyValue('--dsc-group-order'), '')
  }
})
