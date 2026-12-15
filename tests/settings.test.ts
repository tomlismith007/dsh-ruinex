import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { activateTheme } from '../src/client/activation.ts'
import { apply } from '../src/client/index.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { settingsFeature } from '../src/client/features/settings/mount.ts'
import { ThemeSettings } from '../src/client/features/settings/ThemeSettings.tsx'
import type { DraftMemorySettingsPort } from '../src/client/features/settings/ThemeSettings.tsx'
import { baseTokensFeature, themeTokensFeature } from '../src/client/theme/mount.ts'
import { DEFAULT_APPEARANCE, DEFAULT_FEATURE_FLAGS, DEFAULT_MODEL_SETTINGS, FEATURE_GROUPS, FEATURE_TOGGLES } from '../src/client/contracts/settings.ts'
import { DRAFT_MEMORY_CLEARED_EVENT } from '../src/shared/constants.ts'
import type {
  SettingsPort, SettingsSectionOptions, SettingsSnapshot, SettingsSurfacePort, SettingsTransaction,
} from '../src/client/contracts/settings.ts'
import type { ComposerModelPort } from '../src/client/contracts/composer-model.ts'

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
    features: DEFAULT_FEATURE_FLAGS,
    ...DEFAULT_MODEL_SETTINGS,
    accent: DEFAULT_APPEARANCE.accent,
    radius: DEFAULT_APPEARANCE.radius,
    font: DEFAULT_APPEARANCE.font,
  }
  const writes: Partial<SettingsSnapshot>[] = []
  const listeners = new Set<() => void>()
  let transaction: SettingsTransaction = { status: 'clean' }
  let revision = 0
  const port: SettingsPort = {
    getSnapshot: () => snapshot,
    getTransaction: () => transaction,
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
      transaction = { status: 'applied', revision: ++revision }
      for (const listener of listeners) listener()
      return { status: 'applied' }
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

test('settings shell writes the whole-plugin switch and cleans up', async () => {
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

  act(() => dispose?.())

  assert.equal(document.querySelector('[data-dsc-settings]'), null)
  assert.equal(document.querySelector('style[data-dsc-settings-style]'), null)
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
  assert.ok(section.querySelector('[aria-label="Enable theme"]'))
  assert.ok(section.querySelector('[aria-label="Sidebar account card"]'))
  assert.ok(section.querySelector('[aria-label="Composer styling"]'))
  assert.ok(section.querySelector('[aria-label="Right sidebar top card"]'))
  assert.equal(section.querySelector('[aria-label="Sidebar search"]'), null)
  assert.equal(section.querySelector('[aria-label="Conversation styling"]'), null)
  assert.equal(section.querySelector('[aria-label="Fold work steps automatically"]'), null)
  assert.equal(section.querySelector('[aria-label="Browser shortcut"]'), null)
  assert.ok(section.querySelector('[aria-label="Blank-session usage card"]'))
  assert.ok(section.querySelector('[aria-label="Running status line"]'))

  await act(async () => {
    document.documentElement.lang = 'zh-CN'
    await Promise.resolve()
  })

  assert.ok(section.querySelector('[aria-label="启用主题"]'))
  assert.ok(section.querySelector('[aria-label="侧栏账户卡片"]'))
  assert.ok(section.querySelector('[aria-label="输入区样式"]'))
  assert.ok(section.querySelector('[aria-label="右侧栏顶部卡片"]'))
  assert.equal(section.querySelector('[aria-label="侧栏搜索"]'), null)
  assert.equal(section.querySelector('[aria-label="对话区样式"]'), null)
  assert.equal(section.querySelector('[aria-label="自动折叠工作步骤"]'), null)
  assert.equal(section.querySelector('[aria-label="浏览器快捷入口"]'), null)
  assert.ok(section.querySelector('[aria-label="空白页用量卡片"]'))
  assert.ok(section.querySelector('[aria-label="生成中提示"]'))
  assert.equal(section.querySelector('[aria-label="Enable theme"]'), null)

  act(() => dispose?.())
})

test('settings page is a flat text-only list without decorative chrome', async () => {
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
      },
      logger: harness.logger,
    })
  })

  const switches = document.querySelectorAll('[data-dsc-settings] [role="switch"]')
  assert.equal(switches.length, 1 + FEATURE_TOGGLES.length + 3)
  for (const toggle of switches) assert.ok(toggle.classList.contains('dsc-toggle'))
  const titles = Array.from(document.querySelectorAll('.dsc-settings-group-title')).map(title => title.textContent)
  assert.deepEqual(titles, FEATURE_GROUPS.map(group => group.label))
  assert.equal(document.querySelectorAll('.dsc-settings-section').length, FEATURE_GROUPS.length)
  assert.equal(document.querySelectorAll('.dsc-settings-subgroup').length, 0)
  assert.equal(document.querySelectorAll('.dsc-settings-inline-desc').length, 0)
  assert.equal(document.querySelectorAll('.dsc-settings-integration').length, 0)
  assert.equal(document.querySelectorAll('.dsc-settings-rail').length, 0)

  // Model picker sub-options sit directly underneath Custom model picker and collapse when it is turned off.
  const composerSection = document.querySelector<HTMLElement>('#dsc-section-composer')
  assert.ok(composerSection)
  const modelRow = composerSection.querySelector<HTMLElement>('#dsc-feature-composer-model')?.closest('.dsc-settings-row')
  const nested = composerSection.querySelector<HTMLElement>('[data-dsc-model-settings]')
  assert.ok(modelRow)
  assert.ok(nested)
  assert.equal(modelRow.nextElementSibling, nested)
  assert.equal(nested.querySelectorAll('.dsc-settings-row').length, 5)
  await act(async () => {
    composerSection.querySelector<HTMLButtonElement>('#dsc-feature-composer-model')?.click()
  })
  assert.equal(composerSection.querySelector('[data-dsc-model-settings]'), null)
  await act(async () => {
    composerSection.querySelector<HTMLButtonElement>('#dsc-feature-composer-model')?.click()
  })
  assert.ok(composerSection.querySelector('[data-dsc-model-settings]'))
  const css = document.querySelector('style[data-dsc-settings-style]')?.textContent ?? ''
  assert.match(css, /container: dsc-settings \/ inline-size/)
  assert.match(css, /@container dsc-settings \(max-width: 520px\)/)
  assert.match(css, /\.dsc-settings-header\s*\{[^}]*position:\s*sticky/s)
  assert.match(css, /\.dsc-settings\s*\{[^}]*background:\s*transparent/s)
  assert.match(css, /\.dsc-toggle\s*\{[^}]*width:\s*36px[^}]*height:\s*20px/s)
  assert.match(css, /\.dsc-toggle\s*\{[^}]*background:\s*var\(--dsc-surface\)/s)
  assert.match(css, /\.dsc-toggle\[aria-checked="true"\]\s*\{[^}]*background:\s*var\(--dsc-accent\)/s)
  const pageRule = /\.dsc-settings\s*\{[\s\S]*?\}/.exec(css)?.[0] ?? ''
  assert.doesNotMatch(pageRule, /linear-gradient|box-shadow/)
  assert.ok(document.querySelector('[aria-label="Blank-session usage card"]'))
  assert.equal(document.querySelector('[aria-label="Usage heatmap"]'), null)

  act(() => dispose?.())
})

test('every settings control has an accessible name', async () => {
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

  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-dsc-settings] button'))
  assert.ok(buttons.length > 0)
  const clearDrafts = document.querySelector<HTMLButtonElement>('#dsc-clear-drafts')
  for (const button of buttons) {
    assert.ok((button.getAttribute('aria-label') ?? button.textContent ?? '').trim().length > 0)
    if (button === clearDrafts) {
      assert.equal(button.getAttribute('role'), null)
      continue
    }
    if (button.classList.contains('dsc-toggle')) assert.equal(button.getAttribute('role'), 'switch')
  }
  const inputs = document.querySelectorAll<HTMLInputElement>('[data-dsc-settings] input')
  assert.equal(inputs.length, 0)
  const selects = Array.from(document.querySelectorAll<HTMLSelectElement>('[data-dsc-settings] select'))
  for (const select of selects) assert.ok((select.getAttribute('aria-label') ?? '').trim().length > 0)
  harness.dispose()
})

test('model settings choose quick providers and edit a custom order', async () => {
  const document = createDocument()
  const harness = createHarness()
  const settings = createSettingsPort()
  await settings.port.write({ modelOrder: 'custom' })
  const currentEntry = {
    group: {
      id: 'deepseek-official',
      name: 'DeepSeek',
      models: [{ id: 'deepseek-flash', name: 'DeepSeek Flash' }],
    },
    model: { id: 'deepseek-flash', name: 'DeepSeek Flash' },
  }
  const modelSnapshot = {
    sessionId: 's1',
    phase: 'ready' as const,
    groups: [
      {
        id: 'deepseek-official',
        name: 'DeepSeek',
        models: [{ id: 'deepseek-flash', name: 'DeepSeek Flash' }],
      },
      {
        id: 'zai',
        name: 'Z.ai',
        models: [{ id: 'glm-5.3', name: 'GLM-5.3' }],
      },
    ],
    current: { provider: 'deepseek-official', model: 'deepseek-flash' },
    currentEntry,
    pending: null,
    error: null,
  }
  const model: ComposerModelPort = {
    getSnapshot: () => modelSnapshot,
    subscribe: () => () => {},
    select: async () => ({ ok: true }),
    load() {},
  }
  let dispose: (() => void) | undefined
  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [settingsFeature],
      host: {
        settings: settings.port,
        settingsSurface: createSurface(document),
        composerModel: model,
      },
      logger: harness.logger,
    })
  })

  const quick = document.querySelector<HTMLButtonElement>('button.dsc-settings-select')
  assert.ok(quick)
  await act(async () => quick.click())
  const provider = document.querySelector<HTMLButtonElement>('.dsc-settings-provider')
  assert.ok(provider)
  await act(async () => provider.click())
  assert.deepEqual(settings.writes.at(-1), { quickProviders: ['zai'] })

  const edit = [...document.querySelectorAll<HTMLButtonElement>('button')]
    .find(button => button.textContent?.includes('Edit order') === true)
  assert.ok(edit)
  await act(async () => edit.click())
  const modal = document.querySelector<HTMLElement>('.dsc-settings-modal')
  assert.ok(modal)
  assert.equal(document.querySelectorAll('.dsc-settings-order-row').length, 2)
  const save = document.querySelector<HTMLButtonElement>('.dsc-settings-modal-primary')
  assert.ok(save)
  await act(async () => save.click())
  assert.deepEqual(settings.writes.at(-1), {
    modelOrder: 'custom',
    modelOrderRows: ['deepseek-official/deepseek-flash', 'zai/glm-5.3'],
  })
  act(() => dispose?.())
  harness.dispose()
})

test('master state is visible and the whole switch row toggles its feature', async () => {
  const document = createDocument()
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

  const master = document.querySelector<HTMLElement>('[data-dsc-settings-master]')
  assert.ok(master)
  assert.match(master.textContent ?? '', /Enable theme/)
  assert.match(master.textContent ?? '', /Active/)
  const masterSwitch = master.querySelector<HTMLButtonElement>('[role="switch"]')
  assert.ok(masterSwitch)
  await act(async () => masterSwitch.click())
  assert.match(master.textContent ?? '', /Paused/)

  const row = document.querySelector<HTMLElement>('.dsc-settings-row-action')
  assert.ok(row)
  const sidebarToggle = row.querySelector<HTMLButtonElement>('[role="switch"]')
  assert.ok(sidebarToggle)
  assert.equal(sidebarToggle.getAttribute('aria-checked'), 'true')
  await act(async () => {
    row.dispatchEvent(new document.defaultView!.MouseEvent('click', { bubbles: true }))
  })
  assert.deepEqual(settings.writes.at(-1), {
    features: { ...DEFAULT_FEATURE_FLAGS, 'sidebar-settings-gear': false },
  })
  assert.equal(sidebarToggle.getAttribute('aria-checked'), 'false')
  const writesAfterRow = settings.writes.length
  await act(async () => sidebarToggle.click())
  assert.equal(settings.writes.length, writesAfterRow + 1)
  assert.equal(sidebarToggle.getAttribute('aria-checked'), 'true')

  act(() => dispose?.())
})

test('draft cleanup is counted, staged, and announced', async () => {
  const document = createDocument()
  document.documentElement.lang = 'en'
  const settings = createSettingsPort()
  const cleared: string[] = []
  let count = 3
  let clearCalls = 0
  const draftMemory: DraftMemorySettingsPort = {
    async readSummary() {
      return { count }
    },
    async clear() {
      clearCalls += 1
      count = 0
      return true
    },
  }
  document.addEventListener(DRAFT_MEMORY_CLEARED_EVENT, () => cleared.push('cleared'))

  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  await act(async () => {
    root.render(createElement(ThemeSettings, {
      port: settings.port,
      document,
      draftMemory,
    }))
  })
  await act(async () => { await Promise.resolve() })

  const row = host.querySelector<HTMLElement>('.dsc-settings-draft-row')
  assert.ok(row)
  assert.match(row.textContent ?? '', /3 drafts/)
  const firstClear = row.querySelector<HTMLButtonElement>('#dsc-clear-drafts')
  assert.ok(firstClear)
  assert.equal(firstClear.getAttribute('role'), null)
  assert.match(firstClear.getAttribute('aria-label') ?? '', /Drafts on this device/)

  await act(async () => firstClear.click())
  assert.equal(clearCalls, 0)
  assert.match(row.textContent ?? '', /Clear all drafts on this device\?/)
  assert.match(row.querySelector('[role="group"]')?.textContent ?? '', /Clear 3/)

  const confirm = row.querySelectorAll<HTMLButtonElement>('button')[1]
  assert.ok(confirm)
  await act(async () => confirm.click())
  assert.equal(clearCalls, 1)
  assert.equal(cleared.length, 1)
  assert.match(row.textContent ?? '', /Cleared/)
  assert.match(row.querySelector('[role="status"]')?.textContent ?? '', /Cleared/)

  await act(async () => root.unmount())
  host.remove()
})

test('draft cleanup disables at zero and exposes a failed clear', async () => {
  const document = createDocument()
  document.documentElement.lang = 'en'
  const settings = createSettingsPort()
  let count = 0
  let fail = false
  const draftMemory: DraftMemorySettingsPort = {
    async readSummary() {
      return { count }
    },
    async clear() {
      return !fail
    },
  }

  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  await act(async () => {
    root.render(createElement(ThemeSettings, {
      port: settings.port,
      document,
      draftMemory,
    }))
  })
  await act(async () => { await Promise.resolve() })

  const row = host.querySelector<HTMLElement>('.dsc-settings-draft-row')
  assert.ok(row)
  assert.match(row.textContent ?? '', /None/)
  assert.equal(row.querySelector('#dsc-clear-drafts'), null)

  count = 1
  fail = true
  await act(async () => {
    document.dispatchEvent(new document.defaultView!.CustomEvent(DRAFT_MEMORY_CLEARED_EVENT))
  })
  const clear = row.querySelector<HTMLButtonElement>('#dsc-clear-drafts')
  assert.ok(clear)
  await act(async () => clear.click())
  const confirm = row.querySelectorAll<HTMLButtonElement>('button')[1]
  assert.ok(confirm)
  await act(async () => confirm.click())
  assert.match(row.textContent ?? '', /Clear failed\. Try again\./)
  assert.equal(row.querySelector('[role="alert"]')?.textContent, 'Clear failed. Try again.')

  await act(async () => root.unmount())
  host.remove()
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

test('a rejected write surfaces an error and leaves the applied value alone', async () => {
  const document = createDocument()
  const harness = createHarness()
  const snapshot: SettingsSnapshot = {
    enabled: true,
    features: DEFAULT_FEATURE_FLAGS,
    ...DEFAULT_MODEL_SETTINGS,
    accent: DEFAULT_APPEARANCE.accent,
    radius: DEFAULT_APPEARANCE.radius,
    font: DEFAULT_APPEARANCE.font,
  }
  let transaction: SettingsTransaction = { status: 'clean' }
  const listeners = new Set<() => void>()
  const port: SettingsPort = {
    getSnapshot: () => snapshot,
    getTransaction: () => transaction,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async write() {
      transaction = { status: 'rolledBack', revision: 1, field: 'enabled' }
      for (const listener of listeners) listener()
      return { status: 'rolledBack', field: 'enabled' }
    },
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

test('a divergent write shows the host state instead of claiming a rollback', async () => {
  const document = createDocument()
  const harness = createHarness()
  const applied: SettingsSnapshot = {
    enabled: true,
    features: DEFAULT_FEATURE_FLAGS,
    ...DEFAULT_MODEL_SETTINGS,
    accent: DEFAULT_APPEARANCE.accent,
    radius: DEFAULT_APPEARANCE.radius,
    font: DEFAULT_APPEARANCE.font,
  }
  let snapshot = applied
  const listeners = new Set<() => void>()
  let transaction: SettingsTransaction = { status: 'clean' }
  const port: SettingsPort = {
    getSnapshot: () => snapshot,
    getTransaction: () => transaction,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async write(patch) {
      const host = { ...snapshot, ...patch }
      snapshot = host
      transaction = { status: 'diverged', revision: 1, field: 'enabled', host, port: applied }
      for (const listener of listeners) listener()
      return { status: 'diverged', field: 'enabled', host, port: applied, failure: new Error('rollback refused') }
    },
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
  await act(async () => toggle.click())

  const alert = document.querySelector('[data-dsc-settings] [role="alert"]')
  assert.ok(alert)
  assert.match(alert.textContent ?? '', /could not be restored/)
  assert.doesNotMatch(alert.textContent ?? '', /last applied value is still in effect/)
  assert.match(alert.textContent ?? '', /Enable theme: Host Paused · Theme Active/)
  assert.equal(toggle.getAttribute('aria-checked'), 'false')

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
    settings.port.write({ features: { ...DEFAULT_FEATURE_FLAGS, probe: true, 'composer-memory': false } })
  })
  assert.deepEqual(attempts, ['install'])
  assert.equal(errors.length, 1)

  document.documentElement.append(body)
  await act(async () => {
    settings.port.write({ features: { ...DEFAULT_FEATURE_FLAGS, probe: true, 'composer-memory': false } })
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
