import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { activateTheme } from '../src/client/activation.ts'
import { apply } from '../src/client/index.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { settingsFeature } from '../src/client/features/settings/mount.ts'
import { baseTokensFeature, themeTokensFeature } from '../src/client/theme/mount.ts'
import { DEFAULT_APPEARANCE, DEFAULT_FEATURE_FLAGS, FEATURE_GROUPS, FEATURE_TOGGLES } from '../src/client/contracts/settings.ts'
import { Simulate } from 'react-dom/test-utils'
import type {
  SettingsPort, SettingsSectionOptions, SettingsSnapshot, SettingsSurfacePort,
} from '../src/client/contracts/settings.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createDocument() {
  const dom = new JSDOM('<!doctype html><html><head></head><body><main id="host"></main></body></html>', {
    url: 'http://localhost/',
  })
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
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

function createSettingsPort() {
  let snapshot: SettingsSnapshot = {
    enabled: true,
    density: 'comfortable',
    features: DEFAULT_FEATURE_FLAGS,
    accent: DEFAULT_APPEARANCE.accent,
    radius: DEFAULT_APPEARANCE.radius,
    font: DEFAULT_APPEARANCE.font,
  }
  const writes: Partial<SettingsSnapshot>[] = []
  const listeners = new Set<() => void>()
  const port: SettingsPort = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    async write(patch) {
      writes.push(patch)
      snapshot = {
        ...snapshot,
        ...patch,
        features: patch.features === undefined ? snapshot.features : { ...snapshot.features, ...patch.features },
        accent: patch.accent ?? snapshot.accent,
        radius: patch.radius ?? snapshot.radius,
        font: patch.font ?? snapshot.font,
      }
      for (const listener of listeners) listener()
      return true
    },
  }
  return { port, writes, snapshot: () => snapshot }
}

function createSurface(document: Document): SettingsSurfacePort {
  return {
    mount(element) {
      document.body.append(element)
      return () => element.remove()
    },
  }
}

test('settings shell writes enable and density, applies density, and cleans up', async () => {
  const document = createDocument()
  const harness = createHarness()
  const settings = createSettingsPort()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [baseTokensFeature, settingsFeature],
      host: { settings: settings.port, settingsSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const section = document.querySelector('[data-dsc-settings]')
  assert.ok(section)
  assert.ok(document.querySelector('style[data-dsc-settings-style]'))
  const toggle = section.querySelector<HTMLButtonElement>('[role="switch"]')
  assert.ok(toggle)
  assert.ok(toggle.classList.contains('dsc-toggle'))
  assert.ok(toggle.querySelector('.dsc-toggle-knob'))
  assert.equal(toggle.getAttribute('aria-checked'), 'true')

  await act(async () => toggle.click())
  assert.deepEqual(settings.writes, [{ enabled: false }])
  assert.equal(toggle.getAttribute('aria-checked'), 'false')

  const radios = Array.from(section.querySelectorAll<HTMLButtonElement>('[role="radio"]'))
  const compact = radios.find(radio => radio.textContent === 'Compact')
  assert.ok(compact)
  await act(async () => compact.click())

  assert.deepEqual(settings.writes[1], { density: 'compact' })
  assert.equal(settings.snapshot().density, 'compact')
  assert.equal(document.body.getAttribute('data-dsc-density'), 'compact')

  act(() => dispose?.())

  assert.equal(document.querySelector('[data-dsc-settings]'), null)
  assert.equal(document.querySelector('style[data-dsc-settings-style]'), null)
  assert.equal(document.body.hasAttribute('data-dsc-density'), false)
})

test('no settings host leaves the host settings surface untouched', () => {
  const document = createDocument()
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [settingsFeature],
    host: {},
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-settings]'), null)
  assert.equal(document.querySelector('style[data-dsc-settings-style]'), null)
  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')
  harness.dispose()
})

test('a disabled settings snapshot mounts only the settings shell', async () => {
  const document = createDocument()
  const harness = createHarness()
  const settings = createSettingsPort()
  settings.port.write({ enabled: false })
  const installed: string[] = []
  const probe = {
    id: 'probe',
    install() {
      installed.push('probe')
    },
  }

  await act(async () => {
    apply(harness.ctx, {
      document,
      features: [probe, settingsFeature],
      host: { settings: settings.port, settingsSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  assert.deepEqual(installed, [])
  assert.ok(document.querySelector('[data-dsc-settings]'))
  await act(async () => harness.dispose())
})

test('feature toggles reinstall only the selected feature set', async () => {
  const document = createDocument()
  const harness = createHarness()
  const settings = createSettingsPort()
  const events: string[] = []
  const probe = {
    id: 'probe',
    install(env: { cleanup: { add(cleanup: () => void): unknown } }) {
      events.push('install')
      env.cleanup.add(() => events.push('stop'))
    },
  }

  await act(async () => {
    apply(harness.ctx, {
      document,
      features: [probe, settingsFeature],
      host: { settings: settings.port, settingsSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  assert.deepEqual(events, ['install'])
  await act(async () => {
    settings.port.write({ features: { ...DEFAULT_FEATURE_FLAGS, probe: false } })
  })
  assert.deepEqual(events, ['install', 'stop'])
  harness.dispose()
})

test('theme-owned settings copy follows the host language live', async () => {
  const document = createDocument()
  document.documentElement.lang = 'en'
  const harness = createHarness()
  const settings = createSettingsPort()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [settingsFeature],
      host: { settings: settings.port, settingsSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const section = document.querySelector<HTMLElement>('[data-dsc-settings]')
  assert.ok(section)
  assert.ok(section.querySelector('[aria-label="Enabled"]'))
  assert.ok(section.querySelector('[aria-label="Search"]'))
  assert.ok(section.querySelector('[aria-label="Usage card"]'))

  await act(async () => {
    document.documentElement.lang = 'zh-CN'
    await Promise.resolve()
  })

  assert.ok(section.querySelector('[aria-label="启用"]'))
  assert.ok(section.querySelector('[aria-label="搜索"]'))
  assert.ok(section.querySelector('[aria-label="用量卡片"]'))
  assert.equal(section.querySelector('[aria-label="Enabled"]'), null)
  assert.match(section.textContent ?? '', /底部工作台 未安装/)

  act(() => dispose?.())
})

test('optional integrations are detected automatically with no manual toggles', async () => {
  const document = createDocument()
  const harness = createHarness()
  const settings = createSettingsPort()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [settingsFeature],
      host: {
        settings: settings.port,
        settingsSurface: createSurface(document),
        bottomWorkbench: { getSnapshot: () => ({ available: true, features: ['terminal'] }) },
        browserEntry: { available: true, open() {} },
      },
      logger: harness.logger,
    })
  })

  const chips = Array.from(document.querySelectorAll<HTMLElement>('.dsc-settings-integration'))
    .map(chip => chip.textContent)
  assert.ok(chips.includes('Bottom workbench available'))
  assert.ok(chips.includes('Browser available'))
  assert.ok(chips.includes('Search not installed'))
  const switches = document.querySelectorAll('[data-dsc-settings] [role="switch"]')
  assert.equal(switches.length, 1 + FEATURE_TOGGLES.length)
  for (const toggle of switches) assert.ok(toggle.classList.contains('dsc-toggle'))
  const titles = Array.from(document.querySelectorAll('.dsc-settings-group-title')).map(title => title.textContent)
  assert.deepEqual(titles, [...FEATURE_GROUPS.map(group => group.label), 'Appearance'])
  const counts = Array.from(document.querySelectorAll('.dsc-settings-group-count')).map(count => count.textContent)
  assert.ok(counts.some(text => /^\d+ \/ \d+ on$/.test(text ?? '')))
  assert.ok(document.querySelector('[aria-label="Usage card"]'))
  assert.equal(document.querySelector('[aria-label="Usage heatmap"]'), null)

  act(() => dispose?.())

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [settingsFeature],
      host: { settings: settings.port, settingsSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const remounted = Array.from(document.querySelectorAll<HTMLElement>('.dsc-settings-integration'))
    .map(chip => chip.textContent)
  assert.ok(remounted.includes('Bottom workbench not installed'))
  assert.ok(remounted.includes('Browser not installed'))

  act(() => dispose?.())
})

test('density control supports arrow keys and every control has an accessible name', async () => {
  const document = createDocument()
  const harness = createHarness()
  const settings = createSettingsPort()

  await act(async () => {
    activateTheme(harness.ctx, {
      document,
      features: [baseTokensFeature, settingsFeature],
      host: { settings: settings.port, settingsSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const group = document.querySelector<HTMLElement>('[role="radiogroup"]')
  assert.ok(group)
  await act(async () => {
    Simulate.keyDown(group, { key: 'ArrowRight' })
  })
  assert.equal(settings.snapshot().density, 'compact')
  assert.equal(document.body.getAttribute('data-dsc-density'), 'compact')

  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-dsc-settings] button'))
  assert.ok(buttons.length > 0)
  const clearDrafts = document.querySelector<HTMLButtonElement>('#dsc-clear-drafts')
  assert.ok(clearDrafts)
  for (const button of buttons) {
    assert.ok((button.getAttribute('aria-label') ?? button.textContent ?? '').trim().length > 0)
    if (button === clearDrafts) {
      assert.equal(button.getAttribute('role'), null)
      continue
    }
    assert.ok(['switch', 'radio'].includes(button.getAttribute('role') ?? ''))
  }
  const inputs = document.querySelectorAll<HTMLInputElement>('[data-dsc-settings] input')
  assert.equal(inputs.length, 0)
  harness.dispose()
})

test('appearance controls are gone and no longer override tokens', async () => {
  const document = createDocument()
  const harness = createHarness()
  const settings = createSettingsPort()

  await act(async () => {
    activateTheme(harness.ctx, {
      document,
      features: [baseTokensFeature, settingsFeature],
      host: { settings: settings.port, settingsSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  assert.equal(document.querySelector('input[aria-label="Accent"]'), null)
  assert.equal(document.querySelector('input[aria-label="Radius"]'), null)
  assert.equal(document.querySelector('input[aria-label="UI font"]'), null)
  assert.equal(document.body.style.getPropertyValue('--dsc-accent'), '')
  assert.equal(document.body.style.getPropertyValue('--dsc-radius'), '')
  assert.equal(document.body.style.getPropertyValue('--dsc-font-ui'), '')
  assert.equal(document.body.getAttribute('data-dsc-density'), 'comfortable')
  harness.dispose()
})

test('registers a theme-owned settings section instead of the shared host slot', async () => {
  const document = createDocument()
  const harness = createHarness()
  const settings = createSettingsPort()
  const registrations: SettingsSectionOptions[] = []
  let surfaceMounted = false
  const section = {
    register(options: SettingsSectionOptions) {
      registrations.push(options)
      return () => {}
    },
  }
  const surface: SettingsSurfacePort = {
    mount() {
      surfaceMounted = true
      return () => {}
    },
  }
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [settingsFeature],
      host: { settings: settings.port, settingsSection: section, settingsSurface: surface },
      logger: harness.logger,
    })
  })

  assert.equal(registrations.length, 1)
  assert.equal(registrations[0]?.id, 'dsh-deepclaude')
  assert.equal(registrations[0]?.order, 20)
  assert.equal(registrations[0]?.label(), 'DeepClaude')
  assert.equal(surfaceMounted, false)

  const host = document.createElement('div')
  document.body.append(host)
  const component = registrations[0]?.component
  assert.ok(component)
  const root = createRoot(host)
  await act(async () => root.render(createElement(component, {})))
  assert.ok(host.querySelector('[data-dsc-settings]'))
  act(() => root.unmount())
  host.remove()

  act(() => dispose?.())
  assert.equal(document.querySelector('style[data-dsc-settings-style]'), null)
})

test('density lives on the token layer after the settings shell is gone', async () => {
  const document = createDocument()
  const harness = createHarness()
  const settings = createSettingsPort()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [baseTokensFeature],
      host: { settings: settings.port },
      logger: harness.logger,
    })
  })
  assert.equal(document.body.getAttribute('data-dsc-density'), 'comfortable')

  await act(async () => {
    await settings.port.write({ density: 'compact' })
  })
  assert.equal(document.body.getAttribute('data-dsc-density'), 'compact')

  act(() => dispose?.())
  assert.equal(document.body.hasAttribute('data-dsc-density'), false)
})

test('a rejected write surfaces an error and leaves the applied value alone', async () => {
  const document = createDocument()
  const harness = createHarness()
  const snapshot: SettingsSnapshot = {
    enabled: true,
    density: 'comfortable',
    features: DEFAULT_FEATURE_FLAGS,
    accent: DEFAULT_APPEARANCE.accent,
    radius: DEFAULT_APPEARANCE.radius,
    font: DEFAULT_APPEARANCE.font,
  }
  const port: SettingsPort = {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    write: async () => false,
  }
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [settingsFeature],
      host: { settings: port, settingsSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const toggle = document.querySelector<HTMLButtonElement>('[data-dsc-settings] [role="switch"]')
  assert.ok(toggle)
  assert.equal(toggle.getAttribute('aria-checked'), 'true')
  await act(async () => toggle.click())

  const alert = document.querySelector('[data-dsc-settings] [role="alert"]')
  assert.ok(alert)
  assert.match(alert.textContent ?? '', /Save failed/)
  assert.equal(toggle.getAttribute('aria-checked'), 'true')

  act(() => dispose?.())
})

test('a failed activation is retried on the next settings change', async () => {
  const document = createDocument()
  const harness = createHarness()
  const settings = createSettingsPort()
  const attempts: string[] = []
  const errors: unknown[] = []
  const logger: ThemeLogger = { error(message, error) { errors.push([message, error]) } }
  const probe = {
    id: 'probe',
    install() {
      attempts.push('install')
    },
  }

  await act(async () => {
    apply(harness.ctx, {
      document,
      features: [probe, settingsFeature],
      host: { settings: settings.port, settingsSurface: createSurface(document) },
      logger,
    })
  })
  assert.deepEqual(attempts, ['install'])

  const body = document.body
  body.remove()
  await act(async () => {
    settings.port.write({ features: { ...DEFAULT_FEATURE_FLAGS, probe: true, mascot: false } })
  })
  assert.deepEqual(attempts, ['install'])
  assert.equal(errors.length, 1)

  document.documentElement.append(body)
  await act(async () => {
    settings.port.write({ features: { ...DEFAULT_FEATURE_FLAGS, probe: true, mascot: false } })
  })
  assert.deepEqual(attempts, ['install', 'install'])
  harness.dispose()
})

test('enabling and disabling keeps the settings page mounted and base tokens stable', async () => {
  const document = createDocument()
  const harness = createHarness()
  const settings = createSettingsPort()
  const events: string[] = []
  const probe = {
    id: 'probe',
    install(env: { cleanup: { add(cleanup: () => void): unknown } }) {
      events.push('install')
      env.cleanup.add(() => events.push('stop'))
    },
  }

  await act(async () => {
    apply(harness.ctx, {
      document,
      features: [baseTokensFeature, themeTokensFeature, probe, settingsFeature],
      host: { settings: settings.port, settingsSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const section = document.querySelector('[data-dsc-settings]')
  assert.ok(section)
  assert.ok(document.querySelector('style[data-dsc-base-tokens]'))
  assert.ok(document.querySelector('style[data-dsc-theme-tokens]'))
  assert.deepEqual(events, ['install'])

  await act(async () => settings.port.write({ enabled: false }))
  assert.equal(document.querySelector('[data-dsc-settings]'), section)
  assert.ok(document.querySelector('style[data-dsc-base-tokens]'))
  assert.equal(document.querySelector('style[data-dsc-theme-tokens]'), null)
  assert.deepEqual(events, ['install', 'stop'])

  await act(async () => settings.port.write({ enabled: true }))
  assert.equal(document.querySelector('[data-dsc-settings]'), section)
  assert.ok(document.querySelector('style[data-dsc-theme-tokens]'))
  assert.deepEqual(events, ['install', 'stop', 'install'])

  harness.dispose()
})
