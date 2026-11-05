import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { createHostServices } from '../src/client/compat/host-services.ts'
import { conversationHeaderFeature } from '../src/client/features/conversation-header/mount.ts'
import { browserEntryFeature } from '../src/client/features/browser-entry/mount.ts'
import type {
  ConversationHeaderPort, ConversationHeaderSurfacePort, HeaderSnapshot,
} from '../src/client/contracts/conversation-header.ts'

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

function createPort(snapshot: HeaderSnapshot) {
  const port: ConversationHeaderPort = {
    getSnapshot: () => snapshot,
    subscribe() {
      return () => {}
    },
  }
  return port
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

test('header utility shows build status without taking over native actions', async () => {
  const document = createDocument()
  const harness = createHarness()
  const port = createPort({ build: 'identified', support: 'supported', platform: 'win32' })
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationHeaderFeature],
      host: { conversationHeader: port, conversationHeaderSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const utility = document.querySelector<HTMLButtonElement>('[data-dsc-header-utility] button')
  assert.ok(utility)
  assert.equal(utility.textContent, '', 'the wordmark is drawn, not written')
  assert.equal(utility.getAttribute('aria-label'), 'DeepSeek theme status')
  const whale = utility.querySelector('svg')
  assert.ok(whale, 'the utility button carries the DeepSeek whale')
  assert.equal(whale.getAttribute('viewBox'), '0 0 32 24')
  assert.equal(whale.querySelectorAll('path').length, 3, 'body, tail and fin')
  assert.ok(document.querySelector('#native-action'))
  const style = document.querySelector('style[data-dsc-header-style]')
  assert.ok(style)
  assert.match(style.textContent ?? '', /min-height: 48px/)
  assert.match(style.textContent ?? '', /data-slot="conversation.session.header"/)
  assert.match(style.textContent ?? '', /data-slot="conversation.session.header.utilities"/)
  assert.match(style.textContent ?? '', /\.dsc-header-utility-button > svg \{[^}]*fill: currentColor/u)
  assert.equal(style.textContent?.includes('border-radius: 50%'), false, 'the old status dot is gone')

  await act(async () => utility.click())
  assert.equal(utility.getAttribute('aria-expanded'), 'true')
  const popover = document.querySelector('[role="dialog"]')
  assert.ok(popover)
  assert.match(popover.textContent ?? '', /Build/)
  assert.match(popover.textContent ?? '', /Support/)
  assert.match(popover.textContent ?? '', /Platform/)
  assert.match(popover.textContent ?? '', /identified/)
  assert.match(popover.textContent ?? '', /supported/)

  await act(async () => {
    document.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })
  assert.equal(document.querySelector('[role="dialog"]'), null)
  assert.equal(utility.getAttribute('aria-expanded'), 'false')

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-header-utility]'), null)
  assert.equal(document.querySelector('style[data-dsc-header-style]'), null)
  assert.ok(document.querySelector('#native-action'))
})

test('the utility follows the host language', async () => {
  const document = createDocument()
  document.documentElement.lang = 'zh-CN'
  const harness = createHarness()
  const port = createPort({ build: 'identified', support: 'supported', platform: 'win32' })
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationHeaderFeature],
      host: { conversationHeader: port, conversationHeaderSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const utility = document.querySelector<HTMLButtonElement>('[data-dsc-header-utility] button')
  assert.ok(utility)
  assert.equal(utility.getAttribute('aria-label'), 'DeepSeek 主题状态')

  await act(async () => utility.click())
  const popover = document.querySelector('[role="dialog"]')
  assert.ok(popover)
  assert.match(popover.textContent ?? '', /构建/u)
  assert.match(popover.textContent ?? '', /支持/u)
  assert.match(popover.textContent ?? '', /平台/u)
  assert.equal(popover.textContent?.includes('Build'), false, 'no English label leaks')

  act(() => dispose?.())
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
  assert.ok(services.conversationHeader, 'the port is created without a header in the DOM')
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
  const port = createPort({ build: 'identified', support: 'supported', platform: 'win32' })
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationHeaderFeature, browserEntryFeature],
      host: {
        conversationHeader: port,
        conversationHeaderSurface: createCornerSurface(document),
        browserEntry: { available: true, open() {} },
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
  const browser = anchor.querySelector<HTMLElement>('[data-dsc-browser-entry]')
  assert.ok(browser, 'the browser entry rides in the corner seat')

  const view = document.defaultView!
  assert.equal(
    view.getComputedStyle(corner).marginLeft,
    'auto',
    'the host hides the utilities on a blank session, so the theme restores the trailing pin',
  )
  assert.equal(view.getComputedStyle(whale).order, '-2')
  assert.equal(view.getComputedStyle(browser).order, '-1')
  assert.equal(view.getComputedStyle(anchor.querySelector('#native-expand')!).order, '0')

  // A host remount appends its own control after the theme nodes; the visual
  // order has to survive the append.
  const remounted = document.createElement('button')
  remounted.id = 'native-expand-2'
  anchor.append(remounted)
  assert.equal(view.getComputedStyle(whale).order, '-2')
  assert.equal(view.getComputedStyle(browser).order, '-1')
  assert.equal(view.getComputedStyle(remounted).order, '0')

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-header-host]'), null)
  assert.equal(document.querySelector('[data-dsc-browser-entry]'), null)
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
})

test('an active session keeps the utilities auto margin and the corner layout', async () => {
  const document = createHostHeaderDocument(false)
  const harness = createHarness()
  const port = createPort({ build: 'identified', support: 'supported', platform: 'win32' })
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationHeaderFeature],
      host: { conversationHeader: port, conversationHeaderSurface: createCornerSurface(document) },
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
})
