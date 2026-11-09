import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act, createElement } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { createHostServices } from '../src/client/compat/host-services.ts'
import type { RuntimeHostContext } from '../src/client/compat/host/context.ts'
import { sidebarSettingsGearFeature } from '../src/client/features/sidebar-settings-gear/mount.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createDocument(lang = 'zh-CN') {
  const dom = new JSDOM(
    `<!doctype html><html lang="${lang}"><head></head><body><aside data-slot="sidebar">`
      + '<div class="wtg9ga_footArea">'
      + '<div class="wtg9ga_footerActions"></div>'
      + '<div class="wtg9ga_settingsArea"><button type="button" data-signed-out="false">已登录 DeepSeek</button></div>'
      + '</div></aside></body></html>',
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

interface Registration {
  readonly options: Record<string, unknown>
  readonly component: (props: { wide?: boolean }) => ReactElement | null
}

function createSlots(options: { readonly shell?: boolean } = {}) {
  const registrations: Registration[] = []
  const injected: string[] = []
  const entries: string[] = []
  let opened = 0
  let released = false
  const handle = { create: () => ({ actions: { open: () => { opened += 1 } } }) }
  const slots = {
    entriesOfSlot: () => [],
    entries(key: string) {
      entries.push(key)
      if (options.shell === false) return []
      return [{ options: { id: 'sidebar-settings' }, store: () => handle }]
    },
    subscribe: () => () => {},
    inject(name: string, register: () => unknown) {
      injected.push(name)
      return register()
    },
    register(registration: Record<string, unknown>, component: (props: { wide?: boolean }) => ReactElement | null) {
      registrations.push({ options: registration, component })
      return () => { released = true }
    },
  }
  return {
    slots,
    registrations,
    injected,
    entries,
    opened: () => opened,
    released: () => released,
  }
}

function servicesFor(document: Document, slots: unknown) {
  const context = { get: (name: string) => (name === 'slots' ? slots : undefined) } as unknown as RuntimeHostContext
  return createHostServices(context, document)
}

test('sidebar gear registers beside Settings and opens the host dialog', async () => {
  const document = createDocument()
  const harness = createHarness()
  const fake = createSlots()
  const host = servicesFor(document, fake.slots)
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, { document, features: [sidebarSettingsGearFeature], host, logger: harness.logger })
  })

  assert.ok(document.querySelector('style[data-dsc-sidebar-gear-style]'))
  const registration = fake.registrations[0]
  assert.ok(registration)
  assert.equal(registration.options['name'], 'sidebar.footer.action')
  assert.equal(registration.options['id'], 'dsh-deepclaude-settings-gear')
  assert.equal(registration.options['order'], 10)
  assert.equal(registration.options['locale'], 'dsh-deepclaude')
  assert.deepEqual(fake.injected, ['sidebar.footer.action'])

  const mount = document.createElement('div')
  document.body.append(mount)
  const root = createRoot(mount)
  await act(async () => root.render(createElement(registration.component, { wide: true })))

  const gear = mount.querySelector<HTMLButtonElement>('button.dsc-sidebar-gear')
  assert.ok(gear)
  assert.equal(gear.getAttribute('type'), 'button')
  assert.equal(gear.getAttribute('aria-label'), '设置')
  assert.equal(gear.getAttribute('aria-haspopup'), 'dialog')
  assert.ok(gear.querySelector('svg'))

  await act(async () => gear.click())
  assert.equal(fake.opened(), 1)
  assert.deepEqual(fake.entries, ['sidebar.settings'])

  act(() => root.unmount())
  mount.remove()
  act(() => dispose?.())
  assert.equal(document.querySelector('style[data-dsc-sidebar-gear-style]'), null)
  assert.equal(fake.released(), true)
})

test('sidebar gear follows an English host language', async () => {
  const document = createDocument('en-US')
  const harness = createHarness()
  const fake = createSlots()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [sidebarSettingsGearFeature],
      host: servicesFor(document, fake.slots),
      logger: harness.logger,
    })
  })

  const registration = fake.registrations[0]
  assert.ok(registration)
  const mount = document.createElement('div')
  document.body.append(mount)
  const root = createRoot(mount)
  await act(async () => root.render(createElement(registration.component, { wide: false })))
  assert.equal(mount.querySelector('button')?.getAttribute('title'), 'Settings')

  act(() => root.unmount())
  mount.remove()
  act(() => dispose?.())
})

test('a host without the settings shell keeps the gear unmounted', async () => {
  const document = createDocument()
  const harness = createHarness()
  const fake = createSlots({ shell: false })
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [sidebarSettingsGearFeature],
      host: servicesFor(document, fake.slots),
      logger: harness.logger,
    })
  })

  const registration = fake.registrations[0]
  assert.ok(registration)
  const mount = document.createElement('div')
  document.body.append(mount)
  const root = createRoot(mount)
  await act(async () => root.render(createElement(registration.component, {})))
  await act(async () => mount.querySelector<HTMLButtonElement>('button')?.click())
  assert.equal(fake.opened(), 0)

  act(() => root.unmount())
  mount.remove()
  act(() => dispose?.())
})

test('a host without a footer seat leaves the sidebar untouched', async () => {
  const document = createDocument()
  const harness = createHarness()

  await act(async () => {
    activateTheme(harness.ctx, { document, features: [sidebarSettingsGearFeature], host: {}, logger: harness.logger })
  })

  assert.equal(document.querySelector('style[data-dsc-sidebar-gear-style]'), null)
  assert.equal(document.querySelector('.dsc-sidebar-gear'), null)

  harness.dispose()
})

