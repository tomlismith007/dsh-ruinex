import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { composerPermissionFeature } from '../src/client/features/composer-permissions/mount.ts'
import type {
  ComposerPermissionPort, ComposerPermissionSurfacePort, PermissionSnapshot,
} from '../src/client/contracts/composer-permissions.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createDocument() {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><div data-slot="conversation.input.permission"><button id="native-permission">Native permission</button></div></body></html>',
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
  const snapshot: PermissionSnapshot = {
    options: [
      { id: 'read-only', label: 'Manual', risk: 'low', description: 'Read only' },
      { id: 'workspace-write', label: 'Accept edits', risk: 'medium', description: 'Workspace edits' },
      { id: 'danger-full-access', label: 'Bypass permissions', risk: 'high', description: 'All permissions' },
    ],
    selected: { id: 'workspace-write', label: 'Accept edits', risk: 'medium', description: 'Workspace edits' },
  }
  const selected: string[] = []
  const port: ComposerPermissionPort = {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    select(option) { selected.push(option.id) },
  }
  return { port, selected }
}

function createSurface(document: Document): ComposerPermissionSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector('[data-slot="conversation.input.permission"]')
      if (host === null) return () => {}
      const native = [...host.children] as HTMLElement[]
      for (const child of native) child.hidden = true
      host.append(element)
      return () => {
        element.remove()
        for (const child of native) child.hidden = false
      }
    },
  }
}

test('permission card lists risk levels, writes selection, and restores the native seat', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [composerPermissionFeature],
      host: { composerPermission: state.port, composerPermissionSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const native = document.querySelector<HTMLElement>('#native-permission')
  assert.ok(native)
  assert.equal(native.hidden, true)
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-permission-trigger')
  assert.ok(trigger)
  assert.equal(trigger.textContent, 'Accept edits')
  await act(async () => trigger.click())
  const rows = [...document.querySelectorAll<HTMLButtonElement>('.dsc-permission-row')]
  assert.equal(rows.length, 3)
  assert.equal(rows[2]?.getAttribute('data-risk'), 'high')
  assert.equal(rows[1]?.getAttribute('aria-pressed'), 'true')

  await act(async () => rows[2]?.click())
  assert.deepEqual(state.selected, ['danger-full-access'])
  assert.equal(document.querySelector('[role="dialog"]'), null)
  assert.equal(trigger.getAttribute('aria-expanded'), 'false')

  await act(async () => trigger.click())
  await act(async () => trigger.dispatchEvent(new document.defaultView!.Event('pointerdown', { bubbles: true })))
  assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'an inside press keeps the card open')
  await act(async () => document.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', { key: 'Escape', cancelable: true })))
  assert.equal(trigger.getAttribute('aria-expanded'), 'false')
  assert.equal(document.activeElement, trigger)
  await act(async () => trigger.click())
  await act(async () => document.body.dispatchEvent(new document.defaultView!.Event('pointerdown', { bubbles: true })))
  assert.equal(trigger.getAttribute('aria-expanded'), 'false', 'an outside press closes the card')

  await act(async () => trigger.click())
  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-permission]'), null)
  assert.equal(native.hidden, false)
  const escape = new document.defaultView!.KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
  document.dispatchEvent(escape)
  assert.equal(escape.defaultPrevented, false, 'unmount removes the Escape listener')
})

test('missing permission host leaves the native picker visible', () => {
  const document = createDocument()
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [composerPermissionFeature],
    host: {},
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-permission]'), null)
  assert.equal(document.querySelector<HTMLElement>('#native-permission')?.hidden, false)
  harness.dispose()
})
