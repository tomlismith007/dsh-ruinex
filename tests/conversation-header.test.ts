import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeFeature, ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { apply } from '../src/client/index.ts'
import { createHostServices } from '../src/client/compat/host-services.ts'
import { conversationHeaderFeature } from '../src/client/features/conversation-header/mount.ts'
import type { ConversationHeaderSurfacePort } from '../src/client/contracts/conversation-header.ts'
import {
  DEFAULT_APPEARANCE,
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_MODEL_SETTINGS,
} from '../src/client/contracts/settings.ts'
import type {
  SettingsLauncherPort,
  SettingsPort,
  SettingsSnapshot,
} from '../src/client/contracts/settings.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createDocument(
  body = '<header data-slot="conversation.header"><button id="native-action">Native</button><span data-slot="conversation.session.header.utilities"></span></header>',
) {
  const dom = new JSDOM(
    `<!doctype html><html><head></head><body>${body}</body></html>`,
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

function createSettingsPort(initial: Partial<SettingsSnapshot> = {}) {
  let snapshot: SettingsSnapshot = {
    enabled: true,
    features: { ...DEFAULT_FEATURE_FLAGS },
    ...DEFAULT_MODEL_SETTINGS,
    ...DEFAULT_APPEARANCE,
    ...initial,
  }
  const listeners = new Set<() => void>()
  const writes: Partial<SettingsSnapshot>[] = []
  const port: SettingsPort = {
    getSnapshot: () => snapshot,
    getTransaction: () => ({ status: 'clean' }),
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async write(patch) {
      writes.push(patch)
      snapshot = {
        ...snapshot,
        ...patch,
        features: patch.features === undefined ? snapshot.features : { ...snapshot.features, ...patch.features },
      }
      for (const listener of [...listeners]) listener()
      return { status: 'applied' }
    },
  }
  return { port, writes }
}

function createSurface(document: Document): ConversationHeaderSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector('[data-slot="conversation.session.header.utilities"]')
      if (host === null) return () => {}
      host.append(element)
      return () => element.remove()
    },
  }
}

/** The live resolver prefers the corner seat, then the utilities, then the slot. */
function createCornerSurface(document: Document): ConversationHeaderSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector('[data-slot="conversation.session.header.corner"]')
        ?? document.querySelector('[data-slot="conversation.session.header.utilities"]')
        ?? document.querySelector('[data-slot="conversation.header"]')
      if (host === null) return () => {}
      host.append(element)
      return () => element.remove()
    },
  }
}

const HOST_HEADER_CSS = `
  .headerCorner { margin-left: 8px; margin-right: -16px; }
  .headerBlank .headerCorner { margin-left: auto; }
`

/**
 * A host-shaped header: the slot anchors are display: contents, so their
 * children are the boxes the host CSS lays out. A blank session renders only
 * the corner in the title row; an active one adds the title cluster, the
 * utilities and (in the real app) the view tabs.
 */
function createHostHeaderDocument(blank: boolean): Document {
  const titleCluster = blank
    ? ''
    : '<div class="titleCluster"><nav class="crumbs">会话</nav></div>'
  const utilities = blank
    ? ''
    : '<div class="headerUtilities"><span data-slot="conversation.session.header.utilities" style="display: contents"></span></div>'
  return createDocument(`
    <style>${HOST_HEADER_CSS}</style>
    <div data-slot="main.conversation">
      <div data-slot="conversation.header" style="display: contents">
        <header class="header${blank ? ' headerBlank' : ''}">
          <div data-conversation-header-leading></div>
          <div data-slot="conversation.session.header" style="display: contents">
            <div class="titleRow">
              ${titleCluster}${utilities}
              <div class="headerCorner" data-conversation-header-corner>
                <div data-slot="conversation.session.header.corner" style="display: contents">
                  <button id="native-expand" type="button">expand</button>
                </div>
              </div>
            </div>
          </div>
        </header>
      </div>
    </div>`)
}

test('header utility shows official DeepSeek whale in blue and toggles plugin enablement', async () => {
  const document = createDocument()
  const harness = createHarness()
  const { port: settings, writes } = createSettingsPort({ enabled: true })
  let openedSettings = 0
  const settingsLauncher: SettingsLauncherPort = {
    open() {
      openedSettings += 1
      return true
    },
  }
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationHeaderFeature],
      host: {
        settings,
        settingsLauncher,
        conversationHeaderSurface: createSurface(document),
      },
      logger: harness.logger,
    })
  })

  const utility = document.querySelector<HTMLButtonElement>('[data-dsc-header-utility] button')
  assert.ok(utility)
  assert.equal(utility.textContent, '', 'the emblem is drawn, not written')
  assert.equal(utility.getAttribute('aria-label'), 'DeepClaude plugin status')
  assert.equal(utility.getAttribute('data-active'), 'true')
  const whale = utility.querySelector('svg')
  assert.ok(whale, 'the utility button carries the official DeepSeek whale')
  assert.equal(whale.getAttribute('viewBox'), '0 2.5 24 18.5')
  assert.equal(whale.querySelectorAll('path').length, 1, 'official single-path DeepSeek whale')
  assert.ok(document.querySelector('#native-action'))

  const utilityStyle = document.querySelector('style[data-dsc-header-style]')
  assert.ok(utilityStyle)
  assert.match(utilityStyle.textContent ?? '', /--dsc-deepseek-blue/)
  assert.match(utilityStyle.textContent ?? '', /\.dsc-header-utility-button > svg \{[^}]*fill: currentColor/u)

  const layoutStyle = document.querySelector('style[data-dsc-header-layout-style]')
  assert.ok(layoutStyle)
  assert.match(layoutStyle.textContent ?? '', /min-height: 48px/)
  assert.match(layoutStyle.textContent ?? '', /data-slot="conversation.session.header"/)
  assert.match(layoutStyle.textContent ?? '', /data-slot="conversation.session.header.utilities"/)

  await act(async () => utility.click())
  assert.equal(utility.getAttribute('aria-expanded'), 'true')
  const popover = document.querySelector('[role="dialog"]')
  assert.ok(popover)
  assert.match(popover.textContent ?? '', /DeepClaude/)
  assert.match(popover.textContent ?? '', /Enabled/)
  assert.match(popover.textContent ?? '', /Enable plugin/)
  assert.match(popover.textContent ?? '', /Open plugin settings/)

  const toggle = popover.querySelector<HTMLButtonElement>('button[role="switch"]')
  assert.ok(toggle)
  assert.equal(toggle.getAttribute('aria-checked'), 'true')

  // Pausing turns the whale muted and tears down header layout overrides.
  await act(async () => toggle.click())
  assert.deepEqual(writes, [{ enabled: false }])
  assert.equal(utility.getAttribute('data-active'), 'false')
  assert.equal(toggle.getAttribute('aria-checked'), 'false')
  assert.match(popover.textContent ?? '', /Paused/)
  assert.equal(document.querySelector('style[data-dsc-header-layout-style]'), null)

  // Re-enabling restores DeepSeek blue and header layout styling.
  await act(async () => toggle.click())
  assert.deepEqual(writes, [{ enabled: false }, { enabled: true }])
  assert.equal(utility.getAttribute('data-active'), 'true')
  assert.equal(toggle.getAttribute('aria-checked'), 'true')
  assert.ok(document.querySelector('style[data-dsc-header-layout-style]'))

  // Settings link opens plugin settings and closes the popover.
  const openBtn = popover.querySelector<HTMLButtonElement>('.dsc-header-popover-link')
  assert.ok(openBtn)
  await act(async () => openBtn.click())
  assert.equal(openedSettings, 1)
  assert.equal(document.querySelector('[role="dialog"]'), null)
  assert.equal(utility.getAttribute('aria-expanded'), 'false')

  // Escape dismisses an open popover.
  await act(async () => utility.click())
  assert.ok(document.querySelector('[role="dialog"]'))
  await act(async () => {
    document.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })
  assert.equal(document.querySelector('[role="dialog"]'), null)
  assert.equal(utility.getAttribute('aria-expanded'), 'false')

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-header-utility]'), null)
  assert.equal(document.querySelector('style[data-dsc-header-style]'), null)
  assert.equal(document.querySelector('style[data-dsc-header-layout-style]'), null)
  assert.ok(document.querySelector('#native-action'))
})

test('the utility follows the host language', async () => {
  const document = createDocument()
  document.documentElement.lang = 'zh-CN'
  const harness = createHarness()
  const { port: settings } = createSettingsPort({ enabled: true })
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationHeaderFeature],
      host: { settings, conversationHeaderSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const utility = document.querySelector<HTMLButtonElement>('[data-dsc-header-utility] button')
  assert.ok(utility)
  assert.equal(utility.getAttribute('aria-label'), 'DeepClaude 插件状态')

  await act(async () => utility.click())
  const popover = document.querySelector('[role="dialog"]')
  assert.ok(popover)
  assert.match(popover.textContent ?? '', /已启用/u)
  assert.match(popover.textContent ?? '', /启用插件/u)
  assert.equal(popover.textContent?.includes('Enable plugin'), false, 'no English label leaks')

  // Clicking inside the popover keeps it open; clicking outside dismisses it.
  await act(async () => {
    popover.dispatchEvent(new document.defaultView!.MouseEvent('mousedown', { bubbles: true }))
  })
  assert.ok(document.querySelector('[role="dialog"]'), 'clicking inside keeps popover open')

  await act(async () => {
    document.body.dispatchEvent(new document.defaultView!.MouseEvent('mousedown', { bubbles: true }))
  })
  assert.equal(document.querySelector('[role="dialog"]'), null, 'clicking outside closes popover')

  act(() => dispose?.())
})

test('apply keeps the whale button mounted in paused state when plugin is disabled', async () => {
  const document = createDocument()
  const harness = createHarness()
  const { port: settings } = createSettingsPort({ enabled: true })
  let probeMounted = false
  const probeFeature: ThemeFeature = {
    id: 'probe-visual',
    install(env) {
      probeMounted = true
      env.cleanup.add(() => {
        probeMounted = false
      })
    },
  }

  await act(async () => {
    apply(harness.ctx, {
      document,
      features: [conversationHeaderFeature, probeFeature],
      host: { settings, conversationHeaderSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  assert.equal(probeMounted, true)
  const utility = document.querySelector<HTMLButtonElement>('[data-dsc-header-utility] button')
  assert.ok(utility)
  assert.equal(utility.getAttribute('data-active'), 'true')

  // Pausing the plugin removes other visual features but keeps the muted whale button so the user can re-enable it.
  await act(async () => {
    await settings.write({ enabled: false })
  })
  assert.equal(probeMounted, false)
  const pausedUtility = document.querySelector<HTMLButtonElement>('[data-dsc-header-utility] button')
  assert.ok(pausedUtility)
  assert.equal(pausedUtility.getAttribute('data-active'), 'false')
  assert.equal(document.querySelector('style[data-dsc-header-layout-style]'), null)

  // Disabling the conversation-header toggle itself removes the button completely.
  await act(async () => {
    await settings.write({ features: { 'conversation-header': false } })
  })
  assert.equal(document.querySelector('[data-dsc-header-utility]'), null)

  act(() => harness.dispose())
})

test('missing header host leaves the native header untouched', () => {
  const document = createDocument()
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [conversationHeaderFeature],
    host: {},
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-header-utility]'), null)
  assert.ok(document.querySelector('#native-action'))
  assert.ok(document.querySelector('style[data-dsc-header-style]'))
  harness.dispose()
})

test('the utility mounts when the header appears after activation', async () => {
  // A cold boot activates every client plugin before the React tree mounts, so
  // host services resolve while the conversation header does not exist yet.
  const document = createDocument('')
  const services = createHostServices({}, document)
  assert.ok(services.conversationHeaderSurface)

  const harness = createHarness()
  let dispose: (() => void) | undefined
  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationHeaderFeature],
      host: services,
      logger: harness.logger,
    })
  })
  assert.equal(document.querySelector('[data-dsc-header-utility]'), null)

  const header = document.createElement('header')
  header.setAttribute('data-slot', 'conversation.header')
  document.body.append(header)
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0))
  })

  assert.ok(header.querySelector('[data-dsc-header-utility] button'), 'the whale follows the header into the document')
  act(() => dispose?.())
  assert.equal(header.querySelector('[data-dsc-header-utility]'), null)
})

test('a blank session pins the header corner to the trailing edge', async () => {
  const document = createHostHeaderDocument(true)
  const harness = createHarness()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationHeaderFeature],
      host: {
        conversationHeaderSurface: createCornerSurface(document),
      },
      logger: harness.logger,
    })
  })

  const corner = document.querySelector<HTMLElement>('[data-conversation-header-corner]')
  assert.ok(corner)
  const anchor = corner.querySelector<HTMLElement>('[data-slot="conversation.session.header.corner"]')
  assert.ok(anchor)
  const whale = anchor.querySelector<HTMLElement>('[data-dsc-header-host]')
  assert.ok(whale, 'the whale rides in the corner seat')

  const view = document.defaultView!
  assert.equal(
    view.getComputedStyle(corner).marginLeft,
    'auto',
    'the host hides the utilities on a blank session, so the theme restores the trailing pin',
  )
  assert.equal(view.getComputedStyle(whale).order, '-2')
  assert.equal(view.getComputedStyle(anchor.querySelector('#native-expand')!).order, '0')

  // A host remount appends its own control after the theme nodes; the visual
  // order has to survive the append.
  const remounted = document.createElement('button')
  remounted.id = 'native-expand-2'
  anchor.append(remounted)
  assert.equal(view.getComputedStyle(whale).order, '-2')
  assert.equal(view.getComputedStyle(remounted).order, '0')

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-header-host]'), null)
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
})

test('an active session keeps the utilities auto margin and the corner layout', async () => {
  const document = createHostHeaderDocument(false)
  const harness = createHarness()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationHeaderFeature],
      host: { conversationHeaderSurface: createCornerSurface(document) },
      logger: harness.logger,
    })
  })

  const corner = document.querySelector<HTMLElement>('[data-conversation-header-corner]')
  assert.ok(corner)
  assert.equal(corner.matches(':first-child'), false, 'the title cluster leads the title row')
  const view = document.defaultView!
  assert.equal(view.getComputedStyle(corner).marginLeft, '0px', 'the blank-session pin does not leak into a live session')
  const utilities = document.querySelector<HTMLElement>('[data-slot="conversation.session.header.utilities"]')
  assert.ok(utilities)
  assert.equal(view.getComputedStyle(utilities.parentElement!).marginLeft, 'auto', 'the utilities still carry the trailing margin')
  const whale = corner.querySelector<HTMLElement>('[data-dsc-header-host]')
  assert.ok(whale)
  assert.equal(view.getComputedStyle(whale).order, '-2')

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-conv-container]'), null)
  assert.equal(document.querySelector('[data-dsc-conv-corner]'), null)
  assert.equal(document.querySelector('[data-dsc-conv-utilities]'), null)
})
