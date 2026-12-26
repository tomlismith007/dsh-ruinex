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
  assert.match(css, /_footArea"\][\s\S]*?--dsc-account-pad:\s*4px[\s\S]*?--dsc-account-row1-h:\s*40px[\s\S]*?--dsc-account-ctrl-h:\s*24px[\s\S]*?--dsc-account-radius:\s*12px[\s\S]*?--dsc-account-inner-radius:\s*8px/)
  assert.match(css, /_footArea"\][\s\S]*?isolation:\s*isolate[\s\S]*?display:\s*flex[\s\S]*?flex-wrap:\s*wrap/)
  assert.match(css, /background:\s*var\(--dsc-account-bg\)/)
  assert.match(css, /box-shadow:\s*var\(--dsc-account-shadow\)/)
  assert.match(css, /_footArea"\]::before[\s\S]*?top:\s*var\(--dsc-account-horizon\)[\s\S]*?height:\s*1px/)
  assert.match(css, /\.dsc-account-stage[\s\S]*?top:\s*0;[\s\S]*?height:\s*var\(--dsc-account-horizon, 48px\)/)
  assert.match(css, /\[data-inset="true"\][\s\S]*?padding:\s*0 !important/)
  assert.match(css, /_settingsArea"\],[\s\S]*?_triggerRow"\],[\s\S]*?_footerActions"\][\s\S]*?display:\s*contents/)
  assert.match(css, /\.dsc-theme-seg[\s\S]*?order:\s*10[\s\S]*?margin-inline-end:\s*auto/)
  assert.match(css, /\[data-dsc-account-update\][\s\S]*?order:\s*20/)
  assert.match(css, /\.dshRemoteSidebarEntry\.isWide[\s\S]*?order:\s*30/)
  assert.match(css, /\.dsc-account-settings[\s\S]*?order:\s*40/)
  assert.match(css, /\.dsc-theme-thumb[\s\S]*?320ms cubic-bezier\(\.32, \.72, 0, 1\)/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/)
  assert.doesNotMatch(css, /_footArea"\] \.dsc-account-settings[\s\S]*?position:\s*absolute/)
  assert.doesNotMatch(css, /backdrop-filter/)
  assert.doesNotMatch(css, /radial-gradient/)
  assert.doesNotMatch(css, /corner-shape:\s*squircle/)
  assert.doesNotMatch(css, /color-scheme:\s*light/)
  assert.match(css, /button\[data-signed-out\][\s\S]*?justify-items:\s*stretch[\s\S]*?overflow:\s*hidden/)
  assert.match(css, /\[class\*="_label"\][\s\S]*?max-width:\s*100%/)
  assert.match(css, /\[data-dsc-account-contact\]::after[\s\S]*?max-width:\s*100%/)
  assert.match(css, /:not\(\[data-dsc-account-contact\]\)[\s\S]*?grid-row:\s*1 \/ span 2/)
  assert.match(css, /_collapsed"\] \[class\*="_footArea"\] > \[class\*="_footerActions"\][\s\S]*?border-top:\s*0/)
  assert.match(css, /data-windows-titlebar[\s\S]*?display:\s*none/)
  const registration = fake.registrations[0]
  assert.ok(registration)
  assert.equal(registration.options['name'], 'sidebar.footer.action')
  assert.equal(registration.options['id'], 'dsh-ruinex-settings-gear')
  assert.equal(registration.options['order'], 10)
  assert.equal(registration.options['locale'], 'dsh-ruinex')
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
  assert.equal(mount.querySelector('[data-dsc-account-action="feedback"]'), null)
  assert.equal(mount.querySelector('[data-dsc-account-action="login"]'), null)
  assert.equal(mount.querySelector('[data-dsc-account-action="logout"]'), null)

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

test('syncContact centers contact-only accounts when the host label is empty and omits duplicates', async () => {
  const document = createDocument()
  const label = document.querySelector<HTMLElement>('.account_label')
  const trigger = document.querySelector<HTMLButtonElement>('button[data-signed-out]')
  assert.ok(label)
  assert.ok(trigger)
  label.textContent = '157******49'

  const harness = createHarness()
  const fake = createSlots()
  let dispose: (() => void) | undefined
  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [sidebarSettingsGearFeature],
      host: servicesFor(document, fake.slots, accountUi('157******49')),
      logger: harness.logger,
    })
  })
  assert.equal(trigger.hasAttribute('data-dsc-account-contact'), false)
  assert.equal(trigger.hasAttribute('data-dsc-account-contact-only'), false)

  label.textContent = ''
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0))
  })
  assert.equal(trigger.getAttribute('data-dsc-account-contact'), '157******49')
  assert.equal(trigger.getAttribute('data-dsc-account-contact-only'), 'true')

  act(() => dispose?.())
  assert.equal(trigger.hasAttribute('data-dsc-account-contact'), false)
  assert.equal(trigger.hasAttribute('data-dsc-account-contact-only'), false)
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
  const foot = document.querySelector<HTMLElement>('.wtg9ga_footArea')
  const footerActions = document.querySelector<HTMLElement>('.wtg9ga_footerActions')
  assert.ok(foot)
  assert.ok(footerActions)
  const mount = document.createElement('div')
  footerActions.append(mount)
  const root = createRoot(mount)
  await act(async () => root.render(createElement(registration.component, { wide: true })))

  const chrome = mount.querySelector<HTMLElement>('.dsc-account-chrome')
  const seg = mount.querySelector<HTMLElement>('.dsc-theme-seg[data-dsc-account-action="theme"]')
  const lightBtn = seg?.querySelector<HTMLButtonElement>('button[data-mode="light"]') ?? null
  const darkBtn = seg?.querySelector<HTMLButtonElement>('button[data-mode="dark"]') ?? null
  const gear = mount.querySelector<HTMLButtonElement>('.dsc-account-settings')
  assert.ok(chrome)
  assert.ok(seg)
  assert.ok(lightBtn)
  assert.ok(darkBtn)
  assert.ok(gear)
  assert.equal(chrome.firstElementChild, seg)
  assert.equal(chrome.lastElementChild, gear)
  assert.equal(seg.getAttribute('role'), 'group')
  assert.equal(seg.getAttribute('data-mode'), 'light')
  assert.equal(lightBtn.getAttribute('aria-pressed'), 'true')
  assert.equal(darkBtn.getAttribute('aria-pressed'), 'false')
  assert.ok(lightBtn.querySelector('[data-move="rays"]'))
  assert.ok(darkBtn.querySelector('[data-move="moon"]'))

  // Wide mode portals the procedural day/night stage canvas into the host footArea.
  const stage = foot.querySelector<HTMLElement>('[data-dsc-account-stage]')
  assert.ok(stage)
  assert.equal(stage.getAttribute('aria-hidden'), 'true')
  assert.ok(stage.querySelector('canvas.dsc-account-stage-canvas'))

  // Clicking the active option is a no-op; clicking the inactive option switches theme.
  await act(async () => lightBtn.click())
  assert.deepEqual(hostTheme.writes, [])

  await act(async () => darkBtn.click())
  assert.deepEqual(hostTheme.writes, ['dark'])
  assert.equal(seg.getAttribute('data-mode'), 'dark')
  assert.equal(lightBtn.getAttribute('aria-pressed'), 'false')
  assert.equal(darkBtn.getAttribute('aria-pressed'), 'true')

  await act(async () => lightBtn.click())
  assert.deepEqual(hostTheme.writes, ['dark', 'light'])
  assert.equal(seg.getAttribute('data-mode'), 'light')
  assert.equal(lightBtn.getAttribute('aria-pressed'), 'true')
  assert.equal(darkBtn.getAttribute('aria-pressed'), 'false')

  // Collapsed icon rail degrades to a single theme toggle button without the wide stage.
  await act(async () => root.render(createElement(registration.component, { wide: false })))
  assert.equal(foot.querySelector('[data-dsc-account-stage]'), null)
  const railTheme = mount.querySelector<HTMLButtonElement>('button[data-dsc-account-action="theme"]')
  assert.ok(railTheme)
  assert.equal(railTheme.getAttribute('aria-label'), '切换到深色主题')
  assert.equal(railTheme.querySelector('[data-dsc-theme-icon]')?.getAttribute('data-dsc-theme-icon'), 'sun')
  assert.ok(mount.querySelector<HTMLButtonElement>('button.dsc-sidebar-gear'))

  await act(async () => railTheme.click())
  assert.deepEqual(hostTheme.writes, ['dark', 'light', 'dark'])
  assert.equal(railTheme.getAttribute('aria-label'), '切换到浅色主题')
  assert.equal(railTheme.querySelector('[data-dsc-theme-icon]')?.getAttribute('data-dsc-theme-icon'), 'moon')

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
