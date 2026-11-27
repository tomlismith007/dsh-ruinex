import assert from 'node:assert/strict'
import { test } from 'node:test'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { conversationFeature } from '../src/client/features/conversation/mount.ts'
import {
  edgeFadeState,
  FADE_BOTTOM_ATTRIBUTE,
  FADE_BOTTOM_INSET_PROPERTY,
  FADE_TOP_ATTRIBUTE,
  mountConversationFade,
} from '../src/client/features/conversation/conversation-fade.ts'

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

interface SeatRect {
  top: number
  bottom: number
  height: number
}

function createFadeFixture(options?: {
  scrollTop?: number
  scrollHeight?: number
  clientHeight?: number
  scrollerTop?: number
  scrollerBottom?: number
  seatRect?: SeatRect
}) {
  const dom = new JSDOM(`<!doctype html><html data-platform="win32"><head></head><body>
    <div data-slot="root"><div class="mP3x-q_frame">
      <div class="an3WzG_root" data-phase="active">
        <div class="an3WzG_body" data-conversation-content="">
          <div class="an3WzG_scrollBody" data-conversation-scroll="">
            <div data-slot="conversation.session" style="display: contents">
              <div class="an3WzG_viewArea">
                <div data-slot="conversation.view" style="display: contents">
                  <div data-chat-flow="">
                    <div data-chat-flow-kind="assistant-step">hello</div>
                  </div>
                </div>
              </div>
            </div>
            <div class="an3WzG_composerSeat" data-composer-seat=""></div>
          </div>
        </div>
      </div>
    </div></div>
  </body></html>`)

  const document = dom.window.document
  const body = document.querySelector<HTMLElement>('.an3WzG_body')
  const scroller = document.querySelector<HTMLElement>('[data-conversation-scroll]')
  const seat = document.querySelector<HTMLElement>('[data-composer-seat]')
  const viewSlot = document.querySelector<HTMLElement>('[data-slot="conversation.view"]')
  assert.ok(body && scroller && seat && viewSlot)

  const state = {
    scrollTop: options?.scrollTop ?? 100,
    scrollHeight: options?.scrollHeight ?? 1000,
    clientHeight: options?.clientHeight ?? 400,
    scrollerTop: options?.scrollerTop ?? 49,
    scrollerBottom: options?.scrollerBottom ?? 449,
    seatTop: options?.seatRect?.top ?? 370,
    seatBottom: options?.seatRect?.bottom ?? 449,
    seatHeight: options?.seatRect?.height ?? 79,
  }

  Object.defineProperty(scroller, 'scrollTop', {
    get: () => state.scrollTop,
    set: (value: number) => { state.scrollTop = value },
    configurable: true,
  })
  Object.defineProperty(scroller, 'scrollHeight', {
    get: () => state.scrollHeight,
    configurable: true,
  })
  Object.defineProperty(scroller, 'clientHeight', {
    get: () => state.clientHeight,
    configurable: true,
  })

  dom.window.requestAnimationFrame = callback => dom.window.setTimeout(() => callback(Date.now()), 0)
  dom.window.cancelAnimationFrame = handle => dom.window.clearTimeout(handle)

  scroller.getBoundingClientRect = () => ({
    top: state.scrollerTop,
    bottom: state.scrollerBottom,
    left: 0,
    right: 800,
    width: 800,
    height: state.scrollerBottom - state.scrollerTop,
    x: 0,
    y: state.scrollerTop,
    toJSON: () => ({}),
  }) as DOMRect

  seat.getBoundingClientRect = () => {
    const style = dom.window.getComputedStyle(seat)
    const hidden = style.display === 'none' || seat.hasAttribute('hidden') || seat.closest('[hidden]') !== null
    if (hidden) {
      return {
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        width: 0,
        height: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      } as DOMRect
    }
    return {
      top: state.seatTop,
      bottom: state.seatBottom,
      left: 0,
      right: 800,
      width: 800,
      height: state.seatHeight,
      x: 0,
      y: state.seatTop,
      toJSON: () => ({}),
    } as DOMRect
  }

  const errors: unknown[] = []
  const dispose = mountConversationFade(document, error => errors.push(error))
  return { dom, document, body, scroller, seat, viewSlot, state, errors, dispose }
}

test('edgeFadeState reports top/bottom fade thresholds cleanly', () => {
  assert.deepEqual(edgeFadeState(0, 400, 400), { top: false, bottom: false })
  assert.deepEqual(edgeFadeState(0, 400.5, 400), { top: false, bottom: false })
  assert.deepEqual(edgeFadeState(0, 1000, 400), { top: false, bottom: true })
  assert.deepEqual(edgeFadeState(300, 1000, 400), { top: true, bottom: true })
  assert.deepEqual(edgeFadeState(600, 1000, 400), { top: true, bottom: false })
  assert.deepEqual(edgeFadeState(-20, 1000, 400), { top: false, bottom: true })
  assert.deepEqual(edgeFadeState(620, 1000, 400), { top: true, bottom: false })
})

test('chat transcript fades edges and measures visible composer seat inset', async () => {
  const f = createFadeFixture()
  try {
    assert.equal(f.scroller.hasAttribute(FADE_TOP_ATTRIBUTE), true)
    assert.equal(f.scroller.hasAttribute(FADE_BOTTOM_ATTRIBUTE), true)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '79px')

    f.state.scrollTop = 0
    f.scroller.dispatchEvent(new f.dom.window.Event('scroll'))
    await delay(20)
    assert.equal(f.scroller.hasAttribute(FADE_TOP_ATTRIBUTE), false)
    assert.equal(f.scroller.hasAttribute(FADE_BOTTOM_ATTRIBUTE), true)

    f.state.scrollTop = 600
    f.scroller.dispatchEvent(new f.dom.window.Event('scroll'))
    await delay(20)
    assert.equal(f.scroller.hasAttribute(FADE_TOP_ATTRIBUTE), true)
    assert.equal(f.scroller.hasAttribute(FADE_BOTTOM_ATTRIBUTE), false)

    // A seat below the viewport edge covers nothing.
    f.state.seatTop = 600
    f.state.seatBottom = 679
    f.scroller.dispatchEvent(new f.dom.window.Event('scroll'))
    await delay(20)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '')
    assert.deepEqual(f.errors, [])
  } finally {
    f.dispose()
  }
})

test('hidden composer seat never inflates bottom fade inset to full viewport height', async () => {
  const f = createFadeFixture({ scrollTop: 0 })
  try {
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '79px')

    // display: none (zeroed bounding rect top: 0, height: 0)
    f.seat.style.display = 'none'
    await delay(20)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '')

    // Restore display, then hide via visibility: hidden (settling phase)
    f.seat.style.display = 'flex'
    await delay(20)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '79px')

    f.seat.style.visibility = 'hidden'
    await delay(20)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '')

    // Restore visibility, then hide via [hidden] attribute
    f.seat.style.visibility = ''
    await delay(20)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '79px')

    f.seat.setAttribute('hidden', '')
    await delay(20)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '')
    assert.deepEqual(f.errors, [])
  } finally {
    f.dispose()
  }
})

test('dsh-context (context & fleet) clears edge fades and composer inset when mounted or switched to', async () => {
  const f = createFadeFixture({
    scrollTop: 0,
    scrollHeight: 1600,
    clientHeight: 700,
    scrollerTop: 40,
    scrollerBottom: 740,
    seatRect: { top: 661, bottom: 740, height: 79 },
  })
  try {
    // Active chat starts with bottom fade and 79px inset.
    assert.equal(f.scroller.hasAttribute(FADE_BOTTOM_ATTRIBUTE), true)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '79px')

    // Switch conversation.view to dsh-context (Context / Fleet):
    // dsh-context marks [data-lc-surface] on the scroller and hides [data-composer-seat].
    const style = f.document.createElement('style')
    style.textContent = '[data-conversation-scroll][data-lc-surface] > [data-composer-seat] { display: none; }'
    f.document.head.append(style)
    f.scroller.setAttribute('data-lc-surface', '')
    f.viewSlot.innerHTML = '<div class="lc-root"><div class="lc-pulse"></div></div>'

    await delay(20)
    assert.equal(f.scroller.hasAttribute(FADE_TOP_ATTRIBUTE), false)
    assert.equal(f.scroller.hasAttribute(FADE_BOTTOM_ATTRIBUTE), false)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '')

    // Even if dsh-context leaves the seat visible (approval card present), it must not receive transcript fades.
    f.scroller.scrollTop = 200
    f.scroller.dispatchEvent(new f.dom.window.Event('scroll'))
    await delay(20)
    assert.equal(f.scroller.hasAttribute(FADE_TOP_ATTRIBUTE), false)
    assert.equal(f.scroller.hasAttribute(FADE_BOTTOM_ATTRIBUTE), false)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '')

    // Switching back to Chat restores transcript fades and composer inset.
    f.scroller.removeAttribute('data-lc-surface')
    f.viewSlot.innerHTML = '<div data-chat-flow=""><div data-chat-flow-kind="assistant-step">back</div></div>'
    await delay(20)
    assert.equal(f.scroller.hasAttribute(FADE_TOP_ATTRIBUTE), true)
    assert.equal(f.scroller.hasAttribute(FADE_BOTTOM_ATTRIBUTE), true)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '79px')
    assert.deepEqual(f.errors, [])
  } finally {
    f.dispose()
  }
})

test('billion-context and other non-chat conversation.view plugins do not trigger edge fades or inset', async () => {
  const f = createFadeFixture({ scrollTop: 0, scrollHeight: 1200, clientHeight: 600, scrollerTop: 40, scrollerBottom: 640 })
  try {
    // 1. billion-context sets data-bili-surface and hides [data-composer-seat]
    const style = f.document.createElement('style')
    style.textContent = '[data-conversation-scroll][data-bili-surface] > [data-composer-seat] { display: none; }'
    f.document.head.append(style)
    f.scroller.setAttribute('data-bili-surface', '')
    f.viewSlot.innerHTML = '<div style="height: 1200px">bili degraded / error view</div>'
    await delay(20)
    assert.equal(f.scroller.hasAttribute(FADE_TOP_ATTRIBUTE), false)
    assert.equal(f.scroller.hasAttribute(FADE_BOTTOM_ATTRIBUTE), false)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '')

    // 2. Generic third-party plugin view without data-lc-surface / data-bili-surface / overlay
    f.scroller.removeAttribute('data-bili-surface')
    f.viewSlot.innerHTML = '<div class="custom-plugin-view" style="height: 1200px">plugin</div>'
    await delay(20)
    assert.equal(f.scroller.hasAttribute(FADE_TOP_ATTRIBUTE), false)
    assert.equal(f.scroller.hasAttribute(FADE_BOTTOM_ATTRIBUTE), false)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '')

    // 3. Host overlay view (trajectory / stats)
    f.viewSlot.innerHTML = '<div data-conversation-composer-overlay="" style="height: 1200px">overlay</div>'
    await delay(20)
    assert.equal(f.scroller.hasAttribute(FADE_TOP_ATTRIBUTE), false)
    assert.equal(f.scroller.hasAttribute(FADE_BOTTOM_ATTRIBUTE), false)
    assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '')
    assert.deepEqual(f.errors, [])
  } finally {
    f.dispose()
  }
})

test('conversation stylesheet scopes edge-fade overlays strictly to chat transcripts', () => {
  const dom = new JSDOM('<!doctype html><html data-platform="win32"><head></head><body><div data-slot="root"><div class="mP3x-q_frame"></div></div></body></html>')
  const document = dom.window.document
  const scope = globalThis as unknown as Record<string, unknown>
  const saved = {
    window: scope.window,
    document: scope.document,
    MutationObserver: scope.MutationObserver,
    Element: scope.Element,
  }
  const view = dom.window as unknown as { matchMedia?: unknown }
  if (typeof view.matchMedia !== 'function') {
    view.matchMedia = (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    })
  }
  Object.assign(scope, {
    window: dom.window,
    document,
    MutationObserver: dom.window.MutationObserver,
    Element: dom.window.Element,
  })
  const disposers: (() => void)[] = []
  const failures: unknown[] = []
  const logger: ThemeLogger = { error(message, error) { failures.push([message, error]) } }
  const ctx: ThemeHostContext = {
    effect(run) {
      const disposer = run()
      if (typeof disposer === 'function') disposers.push(disposer)
    },
    logger,
  }

  let dispose: (() => void) | undefined
  try {
    dispose = activateTheme(ctx, { document, features: [conversationFeature], host: {}, logger })
    const css = document.querySelector<HTMLStyleElement>('style[data-dsc-conversation-style]')?.textContent ?? ''
    assert.match(
      css,
      /\.an3WzG_body:has\(\[data-conversation-scroll\]\[data-dsc-fade-top\]:not\(\[data-lc-surface\], \[data-bili-surface\]\)\):not\(:has\(\[data-conversation-composer-overlay\]\)\):has\(\[data-chat-flow\], \[data-chat-flow-kind\]\)::before/u,
    )
    assert.match(
      css,
      /\.an3WzG_body:has\(\[data-conversation-scroll\]\[data-dsc-fade-bottom\]:not\(\[data-lc-surface\], \[data-bili-surface\]\)\):not\(:has\(\[data-conversation-composer-overlay\]\)\):has\(\[data-chat-flow\], \[data-chat-flow-kind\]\)::after/u,
    )
    assert.deepEqual(failures, [])
  } finally {
    dispose?.()
    for (const d of disposers.splice(0).reverse()) d()
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete scope[k]
      else scope[k] = v
    }
  }
})

test('dispose clears fade attributes and bottom inset property', () => {
  const f = createFadeFixture()
  assert.equal(f.scroller.hasAttribute(FADE_TOP_ATTRIBUTE), true)
  assert.equal(f.scroller.hasAttribute(FADE_BOTTOM_ATTRIBUTE), true)
  assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '79px')

  f.dispose()
  assert.equal(f.scroller.hasAttribute(FADE_TOP_ATTRIBUTE), false)
  assert.equal(f.scroller.hasAttribute(FADE_BOTTOM_ATTRIBUTE), false)
  assert.equal(f.body.style.getPropertyValue(FADE_BOTTOM_INSET_PROPERTY), '')
})
