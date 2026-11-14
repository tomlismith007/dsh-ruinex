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

function createDocument(lang = 'zh-CN', signedOut = false) {
  const dom = new JSDOM(
    `<!doctype html><html lang="${lang}"><head></head><body><aside data-slot="sidebar">`
      + '<div class="wtg9ga_footArea">'
      + '<div class="wtg9ga_footerActions"></div>'
      + '<div class="wtg9ga_settingsArea"><button type="button"'
      + ` data-signed-out="${String(signedOut)}" aria-haspopup="menu" aria-expanded="false">`
      + '<span class="account_avatar"> </span><span class="account_label">Ada</span>'
      + '</button></div>'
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

function accountUi(contact = 'ada@example.com') {
  return {
    getSnapshot: () => ({
      view: { status: 'credential-stored' },
      details: {
        profile: {
          status: 'ready',
          value: { name: 'Ada', contact, avatarUrl: '' },
        },
      },
    }),
  }
}

function servicesFor(
  document: Document,
  slots: unknown,
  account = accountUi(),
  theme?: unknown,
  on?: (event: string, listener: (...args: unknown[]) => void) => unknown,
) {
  const context = {
    get: (name: string) => name === 'slots'
      ? slots
      : name === 'accountUi'
        ? account
        : name === 'theme'
          ? theme
          : undefined,
    ...(on === undefined ? {} : { on }),
  } as unknown as RuntimeHostContext
  return createHostServices(context, document)
}

function themeUi(initial: 'light' | 'dark' = 'light') {
  let mode = initial
  const writes: string[] = []
  const listeners = new Set<(...args: unknown[]) => void>()
  return {
    writes,
    service: {
      getTheme: () => ({
        preference: mode,
        active: { colorScheme: mode },
      }),
      setTheme(next: string) {
        writes.push(next)
        if (next !== 'light' && next !== 'dark') return
        mode = next
        for (const listener of listeners) listener({ active: { colorScheme: mode } })
      },
    },
    on(_event: string, listener: (...args: unknown[]) => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

test('the account card registers one footer entry, maps contact, and opens settings', async () => {
  const document = createDocument()
  const harness = createHarness()
  const fake = createSlots()
  const host = servicesFor(document, fake.slots)
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, { document, features: [sidebarSettingsGearFeature], host, logger: harness.logger })
  })

  const style = document.querySelector('style[data-dsc-sidebar-gear-style]')
  assert.ok(style)
  const css = style.textContent ?? ''
  assert.match(css, /grid-template-rows:\s*32px 1px 24px/)
  assert.match(css, /corner-shape:\s*squircle/)
  assert.match(css, /\.dshRemoteSidebarEntry\.isWide/)
  assert.match(css, /\[data-dsc-account-update\]/)
  assert.match(css, /:not\(\[data-dsc-account-contact\]\)[\s\S]*?grid-row:\s*1 \/ 3/)
  assert.match(css, /data-windows-titlebar[\s\S]*?display:\s*none/)
  const registration = fake.registrations[0]
  assert.ok(registration)
  assert.equal(registration.options['name'], 'sidebar.footer.action')
  assert.equal(registration.options['id'], 'dsh-deepclaude-settings-gear')
  assert.equal(registration.options['order'], 10)
  assert.equal(registration.options['locale'], 'dsh-deepclaude')
  assert.deepEqual(fake.injected, ['sidebar.footer.action'])

  const trigger = document.querySelector<HTMLButtonElement>('button[data-signed-out]')
  assert.ok(trigger)
  assert.equal(trigger.getAttribute('data-dsc-account-contact'), 'ada@example.com')

  const mount = document.createElement('div')
  document.body.append(mount)
  const root = createRoot(mount)
  await act(async () => root.render(createElement(registration.component, { wide: true })))

  const gear = mount.querySelector<HTMLButtonElement>('button.dsc-account-settings')
  assert.ok(gear)
  assert.equal(gear.getAttribute('type'), 'button')
  assert.equal(gear.getAttribute('aria-label'), '设置')
  assert.equal(gear.getAttribute('aria-haspopup'), 'dialog')
  assert.ok(gear.querySelector('svg'))
  assert.equal(mount.querySelectorAll('.dsc-account-action').length, 3)
  assert.equal(mount.querySelector('.dsc-account-login')?.getAttribute('aria-label'), '登录')
  assert.equal(mount.querySelector('.dsc-account-logout')?.getAttribute('aria-label'), '退出登录')

  await act(async () => gear.click())
  assert.equal(fake.opened(), 1)
  assert.deepEqual(fake.entries, ['sidebar.settings'])

  act(() => root.unmount())
  mount.remove()
  act(() => dispose?.())
  assert.equal(document.querySelector('style[data-dsc-sidebar-gear-style]'), null)
  assert.equal(fake.released(), true)
  assert.equal(trigger.hasAttribute('data-dsc-account-contact'), false)
})

test('the collapsed rail keeps only the settings gear and follows host language', async () => {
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
  assert.equal(mount.querySelectorAll('button').length, 1)
  assert.equal(mount.querySelector('button')?.getAttribute('title'), 'Settings')
  assert.equal(mount.querySelector('button')?.className, 'dsc-sidebar-gear')

  act(() => root.unmount())
  mount.remove()
  act(() => dispose?.())
})

test('the desktop updater is marked as a footer action instead of staying in the account row', async () => {
  const document = createDocument()
  const settings = document.querySelector<HTMLElement>('.wtg9ga_settingsArea')
  const trigger = document.querySelector<HTMLButtonElement>('button[data-signed-out]')
  assert.ok(settings)
  assert.ok(trigger)
  const row = document.createElement('div')
  row.className = 'host_triggerRow'
  const update = document.createElement('button')
  update.type = 'button'
  update.className = 'host_indicator'
  update.innerHTML = '<span aria-hidden="true"></span><span>新版本</span>'
  row.append(trigger, update)
  settings.replaceChildren(row)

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

  assert.equal(update.getAttribute('data-dsc-account-update'), 'true')
  const tooltip = document.createElement('span')
  tooltip.setAttribute('role', 'tooltip')
  tooltip.innerHTML = '<span>新版本 v0.2.2</span>'
  await act(async () => {
    row.append(tooltip)
    await new Promise(resolve => setTimeout(resolve, 0))
  })
  assert.equal(update.getAttribute('data-dsc-account-update'), 'true')

  act(() => dispose?.())
  assert.equal(update.hasAttribute('data-dsc-account-update'), false)
})

test('feedback and sign-out forward the host menu rows by position', async () => {
  const document = createDocument()
  const trigger = document.querySelector<HTMLButtonElement>('button[data-signed-out]')
  assert.ok(trigger)
  const selected: number[] = []
  let menu: HTMLElement | null = null
  trigger.addEventListener('click', () => {
    if (menu !== null) return
    trigger.setAttribute('aria-expanded', 'true')
    menu = document.createElement('div')
    menu.setAttribute('role', 'menu')
    menu.style.position = 'fixed'
    for (const [index, label] of ['设置', '意见反馈', '退出登录'].entries()) {
      const item = document.createElement('button')
      item.type = 'button'
      item.setAttribute('role', 'menuitem')
      item.textContent = label
      item.addEventListener('click', () => {
        selected.push(index)
        menu?.remove()
        menu = null
        trigger.setAttribute('aria-expanded', 'false')
      })
      menu.append(item)
    }
    document.body.append(menu)
  })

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
  await act(async () => root.render(createElement(registration.component, { wide: true })))

  const feedback = mount.querySelector<HTMLButtonElement>('[data-dsc-account-action="feedback"]')
  const logout = mount.querySelector<HTMLButtonElement>('[data-dsc-account-action="logout"]')
  assert.ok(feedback)
  assert.ok(logout)

  await act(async () => {
    feedback.click()
    await new Promise(resolve => setTimeout(resolve, 0))
  })
  assert.deepEqual(selected, [1])

  await act(async () => {
    logout.click()
    await new Promise(resolve => setTimeout(resolve, 0))
  })
  assert.deepEqual(selected, [1, 2])

  act(() => root.unmount())
  mount.remove()
  act(() => dispose?.())
})

test('the footer theme action switches the host palette and follows its state', async () => {
  const document = createDocument()
  const hostTheme = themeUi()
  const harness = createHarness()
  const fake = createSlots()
  let dispose: (() => void) | undefined
  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [sidebarSettingsGearFeature],
      host: servicesFor(document, fake.slots, accountUi(), hostTheme.service, hostTheme.on),
      logger: harness.logger,
    })
  })

  const registration = fake.registrations[0]
  assert.ok(registration)
  const mount = document.createElement('div')
  document.body.append(mount)
  const root = createRoot(mount)
  await act(async () => root.render(createElement(registration.component, { wide: true })))

  const actions = mount.querySelector<HTMLElement>('.dsc-account-actions')
  const theme = mount.querySelector<HTMLButtonElement>('[data-dsc-account-action="theme"]')
  assert.ok(actions)
  assert.ok(theme)
  assert.equal(actions.lastElementChild, theme)
  assert.equal(theme.getAttribute('aria-label'), '切换到深色主题')
  assert.equal(theme.querySelector('[data-dsc-theme-icon]')?.getAttribute('data-dsc-theme-icon'), 'sun')

  await act(async () => theme.click())
  assert.deepEqual(hostTheme.writes, ['dark'])
  assert.equal(theme.getAttribute('aria-label'), '切换到浅色主题')
  assert.equal(theme.querySelector('[data-dsc-theme-icon]')?.getAttribute('data-dsc-theme-icon'), 'moon')

  await act(async () => theme.click())
  assert.deepEqual(hostTheme.writes, ['dark', 'light'])
  assert.equal(theme.getAttribute('aria-label'), '切换到深色主题')
  assert.equal(theme.querySelector('[data-dsc-theme-icon]')?.getAttribute('data-dsc-theme-icon'), 'sun')

  act(() => root.unmount())
  mount.remove()
  act(() => dispose?.())
})

test('a host without the settings shell does not open the settings dialog', async () => {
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
  await act(async () => root.render(createElement(registration.component, { wide: true })))
  await act(async () => mount.querySelector<HTMLButtonElement>('.dsc-account-settings')?.click())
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
  assert.equal(document.querySelector('.dsc-account-chrome'), null)

  harness.dispose()
})
