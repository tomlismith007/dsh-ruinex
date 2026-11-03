import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act, createElement } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { sidebarEditorFeature } from '../src/client/features/sidebar-editor/mount.ts'
import type {
  SidebarPanel, SidebarPanelsPort, SidebarPanelsSnapshot, SidebarPanelsSurfacePort,
} from '../src/client/contracts/sidebar-panels.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createDocument() {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><aside data-slot="sidebar">'
      + '<button id="row-market"><svg viewBox="0 0 16 16"></svg><span>Market</span></button>'
      + '<button id="row-context"><span>Context</span></button>'
      + '<button id="row-tasks"><span>Tasks</span></button>'
      + '</aside></body></html>',
    { url: 'http://localhost/' },
  )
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
  return {
    ctx,
    logger,
    dispose() {
      for (const disposer of disposers.splice(0).reverse()) disposer()
    },
  }
}

function createPort() {
  const panels: readonly SidebarPanel[] = [
    { id: 'market', label: 'Market' },
    { id: 'context', label: 'Context' },
    { id: 'tasks', label: 'Tasks' },
  ]
  let hidden: ReadonlySet<string> = new Set()
  let snapshot: SidebarPanelsSnapshot = { panels, hidden }
  const listeners = new Set<() => void>()
  const writes: [string, boolean][] = []
  const port: SidebarPanelsPort = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    setHidden(id, hide) {
      writes.push([id, hide])
      const next = new Set(hidden)
      if (hide) next.add(id)
      else next.delete(id)
      hidden = next
      snapshot = { panels, hidden }
      for (const listener of listeners) listener()
    },
  }
  return { port, writes, hidden: () => hidden }
}

function createSurface(document: Document) {
  const applied: string[][] = []
  const sidebar = document.querySelector('[data-slot="sidebar"]')
  const surface: SidebarPanelsSurfacePort = {
    mountEntry(open) {
      const button = document.createElement('button')
      button.setAttribute('data-dsc-edit-sidebar', 'true')
      button.textContent = 'Edit sidebar'
      button.addEventListener('click', open)
      sidebar?.append(button)
      return () => button.remove()
    },
    applyHidden(hidden, panels) {
      applied.push([...hidden])
      for (const row of document.querySelectorAll('[data-slot="sidebar"] button')) {
        row.removeAttribute('data-dsc-panel-hidden')
      }
      for (const panel of panels) {
        if (!hidden.has(panel.id)) continue
        const row = [...document.querySelectorAll<HTMLButtonElement>('[data-slot="sidebar"] button')]
          .find(button => button.textContent?.includes(panel.label))
        row?.setAttribute('data-dsc-panel-hidden', 'true')
      }
    },
    glyph(panel) {
      const row = [...document.querySelectorAll<HTMLButtonElement>('[data-slot="sidebar"] button')]
        .find(button => button.textContent?.includes(panel.label))
      return row?.querySelector('svg') ?? null
    },
  }
  return { surface, applied }
}

test('edit-sidebar lists panels in host order, toggles visibility, and cleans up', async () => {
  const document = createDocument()
  const harness = createHarness()
  const port = createPort()
  const surface = createSurface(document)
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [sidebarEditorFeature],
      host: { sidebarPanels: port.port, sidebarPanelsSurface: surface.surface },
      logger: harness.logger,
    })
  })

  const entry = document.querySelector<HTMLButtonElement>('[data-dsc-edit-sidebar]')
  assert.ok(entry)
  entry.focus()
  await act(async () => entry.click())

  const dialog = document.querySelector('[data-dsc-sidebar-editor]')
  assert.ok(dialog)
  assert.ok(document.querySelector('style[data-dsc-sidebar-editor-style]'))
  const labels = [...dialog.querySelectorAll('.dsc-editor-label')].map(node => node.textContent)
  assert.deepEqual(labels, ['Market', 'Context', 'Tasks'])
  assert.equal(document.activeElement?.getAttribute('type'), 'checkbox')

  const checkboxes = [...dialog.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
  assert.equal(checkboxes.length, 3)
  assert.equal(checkboxes[0]?.checked, true)
  await act(async () => checkboxes[1]?.click())

  assert.deepEqual(port.writes, [['context', true]])
  assert.deepEqual([...port.hidden()], ['context'])
  assert.equal(document.querySelector('#row-context')?.hasAttribute('data-dsc-panel-hidden'), true)
  assert.equal(checkboxes[1]?.checked, false)

  const done = [...dialog.querySelectorAll<HTMLButtonElement>('button')]
    .find(button => button.textContent === 'Done')
  assert.ok(done)
  await act(async () => done.click())
  assert.equal(document.querySelector('[data-dsc-sidebar-editor]'), null)
  assert.equal(document.activeElement, entry)

  document.querySelector('#row-market')?.setAttribute('data-dsc-panel-hidden', 'true')

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-edit-sidebar]'), null)
  assert.equal(document.querySelector('[data-dsc-panel-hidden]'), null)
  assert.equal(document.querySelector('[data-dsc-sidebar-editor]'), null)
  assert.equal(document.querySelector('[data-dsc-sidebar-editor-style]'), null)
  assert.equal(document.querySelector('#row-context')?.hasAttribute('data-dsc-panel-hidden'), false)
})

test('missing panel host leaves the sidebar untouched', () => {
  const document = createDocument()
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [sidebarEditorFeature],
    host: {},
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-edit-sidebar]'), null)
  assert.equal(document.querySelector('[data-dsc-sidebar-editor]'), null)
  harness.dispose()
})

test('edit-sidebar registers a More menu row when the host exposes the actions slot', async () => {
  const document = createDocument()
  const harness = createHarness()
  const port = createPort()
  const surface = createSurface(document)
  const registrations: { id: string; order: number; component: (props: { onDismiss?: () => void }) => ReactElement | null }[] = []
  let fallbackMounted = false
  const mountEntry = surface.surface.mountEntry.bind(surface.surface)
  surface.surface.mountEntry = open => {
    fallbackMounted = true
    return mountEntry(open)
  }
  const actions = {
    register(options: { id: string; order: number; component: (props: { onDismiss?: () => void }) => ReactElement | null }) {
      registrations.push(options)
      return () => {}
    },
  }
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [sidebarEditorFeature],
      host: { sidebarPanels: port.port, sidebarPanelsSurface: surface.surface, sidebarActions: actions },
      logger: harness.logger,
    })
  })

  assert.equal(fallbackMounted, false)
  assert.equal(registrations[0]?.id, 'dsh-deepclaude-edit-sidebar')
  assert.equal(registrations[0]?.order, 10)

  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const component = registrations[0]?.component
  assert.ok(component)
  await act(async () => root.render(createElement(component, {})))
  const row = host.querySelector<HTMLButtonElement>('button[role="menuitem"]')
  assert.ok(row)
  await act(async () => row.click())
  assert.ok(document.querySelector('[data-dsc-sidebar-editor]'))

  act(() => root.unmount())
  host.remove()
  act(() => dispose?.())
})
