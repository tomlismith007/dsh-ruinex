import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { CleanupScope } from '../src/client/core/cleanup.ts'
import { headerBandFeature } from '../src/client/features/header-band/mount.ts'
import { composerFeature } from '../src/client/features/composer-layout/mount.ts'
import { conversationHeaderFeature } from '../src/client/features/conversation-header/mount.ts'

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON() { return { left, top, width, height } },
  } as DOMRect
}

function createWorkbenchDom() {
  const dom = new JSDOM(
    `<!doctype html><html data-windows-titlebar="true" style="--dsh-windows-titlebar-height:40px"><head></head><body data-dsh-deepclaude="true">
      <div data-windows-menu style="left:48px"></div>
      <div data-slot="root"><div class="mP3x-q_frame">
        <div class="mP3x-q_sidebarCol">
          <div data-slot="sidebar"><div id="sidebarRoot" class="wtg9ga_root"></div></div>
        </div>
        <div class="mP3x-q_centerCol">
          <div class="mP3x-q_mainPanel">
            <div data-slot="main.conversation">
              <div data-slot="conversation.header">
                <header class="host-header">
                  <div data-conversation-header-leading><span data-slot="conversation.header.leading"></span></div>
                  <div data-slot="conversation.session.header">
                    <div class="title-row">
                      <div class="title-cluster"><nav aria-label="session.hierarchy"><span>Session</span></nav></div>
                      <div class="header-utilities"><span data-slot="conversation.session.header.utilities"></span></div>
                      <div class="header-corner"><span data-slot="conversation.session.header.corner"></span></div>
                    </div>
                    <div class="tabs-row">
                      <div role="tablist"><button role="tab" aria-selected="true">Chat</button><button role="tab">Trace</button></div>
                      <div class="more-wrap"><button type="button" aria-haspopup="menu">...</button></div>
                    </div>
                  </div>
                </header>
              </div>
              <div class="composer-root">
                <div data-composer-card>
                  <div class="_row">
                    <div class="_tools"><button type="button">Model</button></div>
                    <div class="_trailing"><button type="button" class="_primary">Send</button></div>
                  </div>
                </div>
                <div data-composer-dock>
                  <div data-composer-stat>42 tok/s</div>
                  <div data-slot="conversation.input.context"><button type="button">42%</button></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div></div>
    </body></html>`,
    { url: 'http://localhost/' },
  )

  const win = dom.window
  const document = win.document
  Object.defineProperty(win, 'innerWidth', { configurable: true, value: 1440 })
  Object.defineProperty(win.navigator, 'windowControlsOverlay', {
    configurable: true,
    value: {
      visible: true,
      getTitlebarAreaRect: () => rect(0, 0, 1300, 40),
      addEventListener() {},
      removeEventListener() {},
    },
  })

  const resizeListeners = new Set<{ cb: ResizeObserverCallback; targets: Set<Element> }>()
  class FakeResizeObserver {
    #entry: { cb: ResizeObserverCallback; targets: Set<Element> }
    constructor(cb: ResizeObserverCallback) {
      this.#entry = { cb, targets: new Set() }
      resizeListeners.add(this.#entry)
    }
    observe(target: Element) { this.#entry.targets.add(target) }
    unobserve(target: Element) { this.#entry.targets.delete(target) }
    disconnect() {
      this.#entry.targets.clear()
      resizeListeners.delete(this.#entry)
    }
  }
  Object.defineProperty(win, 'ResizeObserver', { configurable: true, value: FakeResizeObserver })

  const rafQueue: FrameRequestCallback[] = []
  let nextRaf = 1
  Object.defineProperty(win, 'requestAnimationFrame', {
    configurable: true,
    value: (cb: FrameRequestCallback) => {
      rafQueue.push(cb)
      return nextRaf++
    },
  })
  Object.defineProperty(win, 'cancelAnimationFrame', {
    configurable: true,
    value: () => { rafQueue.length = 0 },
  })

  const menu = document.querySelector<HTMLElement>('[data-windows-menu]')!
  Object.defineProperty(menu, 'offsetWidth', { configurable: true, value: 92 })
  menu.getBoundingClientRect = () => rect(48, 6, 92, 28)

  const header = document.querySelector<HTMLElement>('.host-header')!
  header.getBoundingClientRect = () => rect(280, 4, 1154, 32)
  document.querySelector<HTMLElement>('.title-cluster')!.getBoundingClientRect = () => rect(294, 4, 120, 32)
  document.querySelector<HTMLElement>('.header-utilities')!.getBoundingClientRect = () => rect(1200, 4, 60, 32)
  document.querySelector<HTMLElement>('.header-corner')!.getBoundingClientRect = () => rect(1270, 4, 40, 32)
  document.querySelector<HTMLElement>('[role="tablist"]')!.getBoundingClientRect = () => rect(700, 4, 160, 26)
  document.querySelector<HTMLElement>('.more-wrap')!.getBoundingClientRect = () => rect(860, 4, 26, 26)

  const card = document.querySelector<HTMLElement>('[data-composer-card]')!
  card.getBoundingClientRect = () => rect(400, 700, 770, 80)
  document.querySelector<HTMLElement>('._tools')!.getBoundingClientRect = () => rect(414, 748, 110, 28)
  document.querySelector<HTMLElement>('._trailing')!.getBoundingClientRect = () => rect(1080, 748, 76, 28)

  const fireResize = (target: Element) => {
    for (const entry of resizeListeners) {
      if (entry.targets.has(target)) {
        entry.cb([] as unknown as ResizeObserverEntry[], {} as ResizeObserver)
      }
    }
  }
  const flushRaf = () => {
    const batch = rafQueue.splice(0)
    for (const cb of batch) cb(16)
  }

  return { dom, win, document, header, card, fireResize, flushRaf }
}

test('header-band and composer-layout perform zero forced layout reads during data-animating and settle once on transitionend', async () => {
  const { dom, win, document, header, card, fireResize, flushRaf } = createWorkbenchDom()
  const cleanup = new CleanupScope(error => { throw error })
  const env = { document, logger: { error() {} }, cleanup, host: {} }

  conversationHeaderFeature.install(env)
  headerBandFeature.install(env)
  composerFeature.install(env)

  // Initial settle outside animation (flush microtasks + rAFs until settled).
  await Promise.resolve()
  await Promise.resolve()
  for (let i = 0; i < 6; i++) flushRaf()
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'settled')

  const composerRoot = document.querySelector<HTMLElement>('.composer-root')!
  assert.equal(composerRoot.hasAttribute('data-dsc-composer-root'), true)
  assert.equal(document.querySelector('[data-composer-stat]')?.hasAttribute('data-dsc-dock-item'), true)
  assert.equal(document.querySelector('[data-slot="conversation.input.context"]')?.hasAttribute('data-dsc-dock-context'), true)
  assert.equal(document.querySelector('.more-wrap')?.hasAttribute('data-dsc-header-band-more'), true)

  let headerReads = 0
  let cardReads = 0
  const origHeaderRect = header.getBoundingClientRect.bind(header)
  const origCardRect = card.getBoundingClientRect.bind(card)
  header.getBoundingClientRect = () => { headerReads += 1; return origHeaderRect() }
  card.getBoundingClientRect = () => { cardReads += 1; return origCardRect() }

  // 1. Sidebar class mutation alone (outside composer) must NOT wake header-band or composer-layout.
  const sidebarRoot = document.getElementById('sidebarRoot')!
  sidebarRoot.classList.add('wtg9ga_collapsed')
  await Promise.resolve()
  await Promise.resolve()
  flushRaf()
  assert.equal(headerReads, 0, 'sidebar class mutations never wake header-band')
  assert.equal(cardReads, 0, 'sidebar class mutations never trigger composer-layout measure()')

  // 2. Start animated sidebar collapse: simulate 10 resize frames during data-animating.
  const frame = document.querySelector<HTMLElement>('.mP3x-q_frame')!
  frame.setAttribute('data-animating', 'true')
  frame.setAttribute('data-sidebar-collapsed', 'true')
  await Promise.resolve()
  await Promise.resolve()

  for (let i = 0; i < 10; i++) {
    fireResize(header)
    fireResize(card)
    flushRaf()
  }
  assert.equal(headerReads, 0, 'header-band skips layout reads across all frames while data-animating')
  assert.equal(cardReads, 0, 'composer-layout skips layout reads across all frames while data-animating')

  // 3. Track finishes: transitionend + data-animating removal triggers one clean settle.
  frame.removeAttribute('data-animating')
  const endEvent = new win.Event('transitionend')
  Object.defineProperty(endEvent, 'propertyName', { value: 'grid-template-columns' })
  frame.dispatchEvent(endEvent)
  await Promise.resolve()
  await Promise.resolve()
  flushRaf()

  assert.ok(headerReads > 0, 'header-band settles once after transitionend')
  assert.ok(cardReads > 0, 'composer-layout settles once after transitionend')

  cleanup.dispose()
  assert.equal(composerRoot.hasAttribute('data-dsc-composer-root'), false)
  assert.equal(document.querySelector('[data-dsc-dock-item]'), null)
  assert.equal(document.querySelector('[data-dsc-dock-context]'), null)
  assert.equal(document.querySelector('[data-dsc-header-band-more]'), null)
  dom.window.close()
})

test('hot-path stylesheets stay free of broad div:has() and universal bucket wildcards', () => {
  const { dom, document } = createWorkbenchDom()
  const cleanup = new CleanupScope(error => { throw error })
  const env = { document, logger: { error() {} }, cleanup, host: {} }

  conversationHeaderFeature.install(env)
  headerBandFeature.install(env)
  composerFeature.install(env)

  const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')
  const convCss = stripComments(document.querySelector('style[data-dsc-header-layout-style]')?.textContent ?? '')
  const bandCss = stripComments(document.querySelector('style[data-dsc-header-band-style]')?.textContent ?? '')
  const capsuleCss = stripComments(document.querySelector('style[data-dsc-tabs-capsule-style]')?.textContent ?? '')
  const composerCss = stripComments(document.querySelector('style[data-dsc-composer-style]')?.textContent ?? '')

  assert.doesNotMatch(convCss, /:has\(/, 'conversation-header layout avoids :has() selectors')
  assert.doesNotMatch(bandCss, /\s\*\s*[,){]/, 'header-band avoids universal * selectors')
  assert.doesNotMatch(capsuleCss, /\*:not\(/, 'tabs-capsule avoids universal *:not() selectors')
  assert.doesNotMatch(capsuleCss, /> :not\(\[role="tablist"\]\)/, 'tabs-capsule uses data-dsc-header-band-more anchor')
  assert.doesNotMatch(composerCss, /div:has\(> \[data-composer-card\]\)/, 'composer uses data-dsc-composer-root anchor')
  assert.doesNotMatch(composerCss, /\[data-composer-dock\] > \*/, 'composer dock avoids universal > * selector')
  assert.doesNotMatch(composerCss, /:has\(\.dsc-context-ring\)/, 'composer dock uses data-dsc-dock-context/item anchors')

  cleanup.dispose()
  dom.window.close()
})
