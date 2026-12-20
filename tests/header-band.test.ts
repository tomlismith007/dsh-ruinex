import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { CleanupScope } from '../src/client/core/cleanup.ts'
import { headerBandFeature } from '../src/client/features/header-band/mount.ts'

interface Box {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

function rect(box: Box): DOMRect {
  return {
    x: box.left,
    y: box.top,
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    right: box.left + box.width,
    bottom: box.top + box.height,
    toJSON() { return { ...box } },
  } as DOMRect
}

function stubBox(element: Element | null, box: Box): void {
  assert.ok(element)
  ;(element as unknown as { getBoundingClientRect(): DOMRect }).getBoundingClientRect = () => rect(box)
}

interface TabsFixture {
  readonly count?: number
  readonly tablistWidth?: number
  readonly more?: boolean
  readonly moreWidth?: number
}

const DEFAULT_TAB_COUNT = 2
const TAB_LABELS = ['对话', '轨迹', '上下文', '编队', '统计', '技能'] as const
const TRACK_PADDING = 2
const MORE_BUTTON = 22
const MORE_WRAPPER_WIDTH = MORE_BUTTON + TRACK_PADDING * 2
const DEFAULT_CAPSULE_WIDTH = 320
const DEFAULT_TABLIST_WIDTH = DEFAULT_CAPSULE_WIDTH - MORE_WRAPPER_WIDTH
const DEFAULT_TITLE_WIDTH = 330
const LONG_TITLE_WIDTH = 1600

function tabButtons(count: number): string {
  return Array.from({ length: count }, (_, index) => {
    const label = TAB_LABELS[index] ?? `视图 ${index + 1}`
    const selected = index === 0 ? ' aria-selected="true"' : ''
    return `<button role="tab"${selected}>${label}</button>`
  }).join('')
}

function tabsRow(tabs: TabsFixture): string {
  const more = tabs.more ?? true
  const moreMarkup = more
    ? '<div class="views-more-anchor"><button type="button" aria-haspopup="menu" aria-expanded="false" aria-label="更多视图">⋯</button></div>'
    : ''
  return `
                <div class="tabs-row">
                  <div role="tablist" data-conversation-tabs>${tabButtons(tabs.count ?? DEFAULT_TAB_COUNT)}</div>
                  ${moreMarkup}
                </div>`
}

function hostMarkup(tabs: TabsFixture | null, blank: boolean): string {
  const titleMarkup = blank
    ? ''
    : `
                <div class="title-cluster">
                  <nav aria-label="session.hierarchy"><span>顶部胶囊标签栏UI设计与拆解</span></nav>
                  <div data-slot="conversation.session.header.actions"></div>
                </div>
                <div class="header-utilities">
                  <span data-slot="conversation.session.header.utilities"></span>
                </div>`
  return `
  <div data-windows-menu></div>
  <div data-slot="root"><div class="frame">
    <div class="sidebar-column" data-slot="sidebar"></div>
    <div class="center-column">
      <div class="main-panel">
        <div data-slot="main.conversation">
          <div data-slot="conversation.header">
            <header class="host-header">
              <div data-conversation-header-leading></div>
              <div data-slot="conversation.session.header">
                <div class="title-row">${titleMarkup}
                  <div class="header-corner">
                    <span data-slot="conversation.session.header.corner"></span>
                  </div>
                </div>${blank || tabs === null ? '' : tabsRow(tabs)}
              </div>
            </header>
          </div>
        </div>
      </div>
    </div>
  </div></div>
`
}

function createDocument(options: {
  readonly width?: number
  readonly windows?: boolean
  readonly overlay?: boolean
  readonly headerLeft?: number
  readonly headerWidth?: number
  readonly menuRight?: number
  readonly tabs?: TabsFixture | false
  readonly titleWidth?: number
  readonly blank?: boolean
} = {}) {
  const width = options.width ?? 1920
  const windows = options.windows ?? true
  const blank = options.blank ?? false
  const tabs = options.tabs === false ? null : options.tabs ?? {}
  const headerLeft = options.headerLeft ?? 260
  const headerWidth = options.headerWidth ?? (width - headerLeft - 6)
  const menuRight = options.menuRight ?? 116
  const dom = new JSDOM(
    `<!doctype html><html ${windows ? 'data-windows-titlebar style="--dsh-windows-titlebar-height:40px"' : ''}>`
      + `<head></head><body data-dsh-deepclaude>${hostMarkup(tabs, blank)}</body></html>`,
    { url: 'http://localhost/' },
  )
  Object.defineProperty(dom.window, 'innerWidth', { configurable: true, value: width })
  if (options.overlay !== false) {
    Object.defineProperty(dom.window.navigator, 'windowControlsOverlay', {
      configurable: true,
      value: {
        visible: true,
        getTitlebarAreaRect: () => rect({ left: 0, top: 0, width: width - 140, height: 40 }),
      },
    })
  }
  const document = dom.window.document
  stubBox(document.querySelector('[data-windows-menu]'), { left: 48, top: 0, width: menuRight - 48, height: 40 })
  stubBox(document.querySelector('.host-header'), {
    left: headerLeft,
    top: 5,
    width: headerWidth,
    height: 33,
  })
  if (!blank) {
    stubBox(document.querySelector('.title-cluster'), {
      left: headerLeft + 14,
      top: 7,
      width: options.titleWidth ?? DEFAULT_TITLE_WIDTH,
      height: 26,
    })
    stubBox(document.querySelector('.header-utilities'), { left: headerLeft + headerWidth - 260, top: 7, width: 92, height: 26 })
  }
  stubBox(document.querySelector('.header-corner'), { left: headerLeft + headerWidth - 160, top: 7, width: 28, height: 26 })

  if (!blank && tabs !== null) {
    const more = tabs.more ?? true
    const tablistWidth = tabs.tablistWidth ?? DEFAULT_TABLIST_WIDTH
    const moreWidth = tabs.moreWidth ?? MORE_WRAPPER_WIDTH
    stubBox(document.querySelector('.tabs-row'), {
      left: headerLeft + 400,
      top: 7,
      width: tablistWidth + (more ? moreWidth : 0),
      height: 26,
    })
    stubBox(document.querySelector('[role="tablist"][data-conversation-tabs]'), {
      left: headerLeft + 400,
      top: 7,
      width: tablistWidth,
      height: 26,
    })
    if (more) {
      stubBox(document.querySelector('.views-more-anchor'), {
        left: headerLeft + 400 + tablistWidth,
        top: 7,
        width: moreWidth,
        height: 26,
      })
    }
  }
  return document
}

function install(document: Document): () => void {
  const scope = new CleanupScope(() => {})
  headerBandFeature.install({
    document,
    cleanup: scope,
    host: {},
    logger: { error() {} },
  })
  return () => scope.dispose()
}

function resizeWindow(document: Document, width: number, headerLeft = 260, headerWidth = width - headerLeft - 6): void {
  const view = document.defaultView
  assert.ok(view)
  Object.defineProperty(view, 'innerWidth', { configurable: true, value: width })
  Object.defineProperty(view.navigator, 'windowControlsOverlay', {
    configurable: true,
    value: {
      visible: true,
      getTitlebarAreaRect: () => rect({ left: 0, top: 0, width: width - 140, height: 40 }),
    },
  })
  stubBox(document.querySelector('.host-header'), { left: headerLeft, top: 5, width: headerWidth, height: 33 })
  view.dispatchEvent(new view.Event('resize'))
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function settle(document: Document): Promise<void> {
  await sleep(120)
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (!document.documentElement.hasAttribute('data-windows-titlebar')) return
    const state = document.querySelector<HTMLElement>('.host-header')
      ?.getAttribute('data-dsc-header-band-state')
    if (state === 'settled' || state === 'fallback') return
    await sleep(40)
  }
}

function finish(document: Document, dispose: () => void): void {
  dispose()
  document.defaultView?.close()
}

test('the Windows card header stays in flow, publishes WCO root metrics and cleans up on teardown', async () => {
  // Single-card layout: sidebar expanded (260px), right panel closed (header reaches 1914px -> overlaps 140px WCO by 134px).
  const document = createDocument()
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const titleRow = document.querySelector<HTMLElement>('.title-row')
  const title = document.querySelector<HTMLElement>('.title-cluster')
  const utilities = document.querySelector<HTMLElement>('.header-utilities')
  const corner = document.querySelector<HTMLElement>('.header-corner')
  const tabs = document.querySelector<HTMLElement>('.tabs-row')
  assert.ok(header && titleRow && title && utilities && corner && tabs)

  assert.equal(header.getAttribute('data-dsc-header-band'), 'inline')
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'settled')
  assert.equal(title.hasAttribute('data-dsc-header-band-title'), true)
  assert.equal(utilities.hasAttribute('data-dsc-header-band-utilities'), true)
  assert.equal(corner.hasAttribute('data-dsc-header-band-corner'), true)
  assert.equal(tabs.hasAttribute('data-dsc-header-band-tabs'), true)
  assert.equal(title.parentElement, titleRow, 'the title keeps its host parent')
  assert.equal(tabs.parentElement?.getAttribute('data-slot'), 'conversation.session.header')

  // Root WCO metrics are published for the right panel and shell frame;
  // [data-windows-menu] stays hidden at rest under Mode 1 reveal so it reserves no width.
  assert.equal(document.documentElement.style.getPropertyValue('--dsc-wco-height'), '40px')
  assert.equal(document.documentElement.style.getPropertyValue('--dsc-wco-width'), '140px')
  assert.equal(document.documentElement.style.getPropertyValue('--dsc-windows-menu-right'), '')

  // Left pad stays at base 14px (sidebar clears menu); right pad clears WCO overlap (134 + 4 = 138px).
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-left'), '14px')
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-right'), '138px')
  // Corridor inside the 1654px header: 1654 - 138 - (92 + 28 + 8 + 8) - 14 = 1366px.
  assert.equal(tabs.style.getPropertyValue('--dsc-band-corridor-width'), '1366px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-width'), '320px')

  const style = document.querySelector<HTMLStyleElement>('style[data-dsc-header-band-style]')
  assert.ok(style)
  const css = style.textContent ?? ''
  assert.doesNotMatch(css, /position:\s*fixed/i, 'no header piece is fixed to the viewport')
  assert.match(css, /-webkit-app-region:\s*drag/)
  assert.match(css, /\[data-dsc-header-band="inline"\] \[data-dsc-header-band-tabs\]/)
  assert.match(css, /\[data-dsc-header-band="wrapped"\] \[data-dsc-header-band-tabs\]/)

  const capsuleStyle = document.querySelector<HTMLStyleElement>('style[data-dsc-tabs-capsule-style]')
  assert.ok(capsuleStyle)
  const capsuleCss = capsuleStyle.textContent ?? ''
  assert.match(capsuleCss, /\[data-dsc-header-band-tabs\]::before/)
  assert.match(capsuleCss, /corner-shape:\s*round !important/)

  finish(document, dispose)
  assert.equal(header.hasAttribute('data-dsc-header-band'), false)
  assert.equal(header.hasAttribute('data-dsc-header-band-state'), false)
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-left'), '')
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-right'), '')
  assert.equal(document.documentElement.style.getPropertyValue('--dsc-wco-width'), '')
  assert.equal(document.querySelector('style[data-dsc-header-band-style]'), null)
})

test('when the right panel is open, the centre card header keeps utilities inside with base right padding', async () => {
  // 1440px window: sidebar 260px, centre card 700px (left 260..960), right card 480px (occupies WCO).
  const document = createDocument({ width: 1440, headerLeft: 260, headerWidth: 700 })
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const tabs = document.querySelector<HTMLElement>('.tabs-row')
  assert.ok(header && tabs)
  assert.equal(header.getAttribute('data-dsc-header-band'), 'inline')
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-left'), '14px')
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-right'), '4px', 'no WCO inset when right panel covers WCO')
  // Corridor: 700 - 4 - (92 + 28 + 8 + 8) - 14 = 546px.
  assert.equal(tabs.style.getPropertyValue('--dsc-band-corridor-width'), '546px')

  finish(document, dispose)
})

test('when the left sidebar collapses, the centre card header automatically clears the fixed toggle and New Session icons', async () => {
  const document = createDocument({ width: 1280, headerLeft: 6, headerWidth: 1268, menuRight: 150 })
  document.querySelector<HTMLElement>('[data-slot="root"] > div')?.setAttribute('data-sidebar-collapsed', 'true')
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  assert.ok(header)
  assert.equal(header.getAttribute('data-dsc-header-band'), 'inline')
  // Collapsed toggle (12..40px) + New Session (48..76px) end at 76px -> (76 - 6) + 8 = 78px.
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-left'), '78px')
  // Right edge 1274px overlaps WCO (1280 - 140 = 1140) by 134px -> 134 + 4 = 138px right padding.
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-right'), '138px')

  finish(document, dispose)
})

test('a blank session still receives menu and WCO clearances for its trailing corner controls', async () => {
  const document = createDocument({ width: 1440, headerLeft: 260, headerWidth: 1174, blank: true })
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const corner = document.querySelector<HTMLElement>('.header-corner')
  assert.ok(header && corner)
  assert.equal(header.getAttribute('data-dsc-header-band'), 'blank')
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'settled')
  assert.equal(corner.hasAttribute('data-dsc-header-band-corner'), true)
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-left'), '14px')
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-right'), '138px')

  finish(document, dispose)
})

test('a narrow centre card wraps the capsule cleanly to row 2 while keeping row 1 clearances', async () => {
  // 768px narrow split: left sidebar collapsed (headerLeft 6, padLeft 78), centre card 320px, right panel open.
  const document = createDocument({ width: 768, headerLeft: 6, headerWidth: 320, menuRight: 150 })
  const frame = document.querySelector<HTMLElement>('[data-slot="root"] > div')
  frame?.setAttribute('data-sidebar-collapsed', 'true')
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const tabs = document.querySelector<HTMLElement>('.tabs-row')
  assert.ok(header && tabs)
  assert.equal(header.getAttribute('data-dsc-header-band'), 'wrapped')
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'fallback')
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-left'), '78px')
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-right'), '4px')
  assert.equal(tabs.hasAttribute('data-dsc-header-band-tabs'), true)
  assert.equal(tabs.style.getPropertyValue('--dsc-band-corridor-width'), '296px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-offset'), '0px')

  // Widening returns seamlessly to inline mode.
  frame?.removeAttribute('data-sidebar-collapsed')
  resizeWindow(document, 1440, 260, 1174)
  await settle(document)
  assert.equal(header.getAttribute('data-dsc-header-band'), 'inline')
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'settled')

  finish(document, dispose)
})

test('a window resize keeps every header-band role marker in place', async () => {
  const document = createDocument()
  const dispose = install(document)
  await settle(document)

  const view = document.defaultView
  assert.ok(view)
  const records: MutationRecord[] = []
  const observer = new view.MutationObserver(batch => records.push(...batch))
  observer.observe(document.body, {
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: [
      'data-dsc-header-band',
      'data-dsc-header-band-title',
      'data-dsc-header-band-utilities',
      'data-dsc-header-band-corner',
      'data-dsc-header-band-tabs',
    ],
  })

  resizeWindow(document, 1600)
  await settle(document)
  observer.disconnect()

  const reAdded = records.filter(record => record.oldValue === null)
  assert.deepEqual(reAdded.map(record => record.attributeName), [])
  assert.equal(document.querySelector<HTMLElement>('.host-header')?.getAttribute('data-dsc-header-band'), 'inline')

  finish(document, dispose)
})

test('an overlong title slides the capsule inside the centre card without overlapping utilities', async () => {
  const document = createDocument({ width: 1440, headerLeft: 260, headerWidth: 1174, titleWidth: LONG_TITLE_WIDTH })
  const dispose = install(document)
  await settle(document)

  const title = document.querySelector<HTMLElement>('.title-cluster')
  const tabs = document.querySelector<HTMLElement>('.tabs-row')
  assert.ok(title && tabs)
  // Corridor: 1174 - 138 - 136 - 14 = 886px. Structural title cap: 886 - 320 - 16 = 550px.
  assert.equal(tabs.style.getPropertyValue('--dsc-band-corridor-width'), '886px')
  assert.equal(title.style.getPropertyValue('--dsc-band-max'), '550px')

  finish(document, dispose)
})

test('a header without a tab row gives the title the full corridor', async () => {
  const document = createDocument({ width: 1440, headerLeft: 260, headerWidth: 700, tabs: false })
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const title = document.querySelector<HTMLElement>('.title-cluster')
  assert.ok(header && title)
  assert.equal(header.getAttribute('data-dsc-header-band'), 'inline')
  assert.equal(document.querySelector('.tabs-row'), null)
  assert.equal(title.style.getPropertyValue('--dsc-band-max'), '546px')

  finish(document, dispose)
})

test('a missing controls overlay uses the host 40px / 140px caption fallbacks', async () => {
  const document = createDocument({ overlay: false, width: 1440, headerLeft: 260, headerWidth: 1174 })
  const dispose = install(document)
  await settle(document)

  assert.equal(document.documentElement.style.getPropertyValue('--dsc-wco-height'), '40px')
  assert.equal(document.documentElement.style.getPropertyValue('--dsc-wco-width'), '140px')
  assert.equal(document.querySelector<HTMLElement>('.host-header')?.style.getPropertyValue('--dsc-band-pad-right'), '138px')

  finish(document, dispose)
})

test('web pages and shells without the Windows titlebar marker are untouched', async () => {
  const document = createDocument({ windows: false })
  const dispose = install(document)
  await settle(document)

  assert.equal(document.querySelector('[data-dsc-header-band]'), null)
  assert.equal(document.querySelector('[data-dsc-header-band-title]'), null)
  assert.equal(document.querySelector('[data-dsc-header-band-tabs]'), null)
  assert.equal(document.documentElement.style.getPropertyValue('--dsc-wco-width'), '')

  finish(document, dispose)
})

test('header-band keeps header itself no-drag, isolates empty drag strip, and keeps tabs box inside corridor', async () => {
  const document = createDocument({ width: 1440, headerLeft: 260, headerWidth: 700 })
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const tabs = document.querySelector<HTMLElement>('.tabs-row')
  assert.ok(header && tabs)

  // Tabs box starts at padLeft (14px) and spans corridorWidth (546px), so its
  // right edge (560px) stops strictly at rightStop and never overlaps utilities.
  assert.equal(tabs.style.getPropertyValue('--dsc-band-left'), '14px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-corridor-width'), '546px')

  const dragLeft = Number.parseFloat(header.style.getPropertyValue('--dsc-band-drag-left'))
  const dragWidth = Number.parseFloat(header.style.getPropertyValue('--dsc-band-drag-width'))
  assert.ok(dragLeft + dragWidth <= 560, 'drag strip stops strictly before utilities/corner')

  const css = document.querySelector('style[data-dsc-header-band-style]')?.textContent ?? ''
  assert.match(css, /> header\[data-dsc-header-band\] \{[^}]*-webkit-app-region:\s*no-drag\s*!important;/)
  assert.match(css, /> header\[data-dsc-header-band\]::after \{[^}]*-webkit-app-region:\s*drag;/)
  assert.match(css, /\[data-dsc-header-band-utilities\],[\s\S]*?-webkit-app-region:\s*no-drag\s*!important;/)
  assert.match(css, /\[data-dsc-header-band-corner\],[\s\S]*?-webkit-app-region:\s*no-drag\s*!important;/)
  assert.doesNotMatch(css, /\[data-dsc-header-band-utilities\] \*/)
  assert.doesNotMatch(css, /\[data-dsc-header-band-corner\] \*/)
  assert.match(css, /\[data-dsc-header-band\] \[data-dsc-header-band-utilities\],\s*[\s\S]*?\[data-dsc-header-band\] \[data-dsc-header-band-corner\] \{[^}]*z-index:\s*4;[^}]*pointer-events:\s*auto;/s)

  finish(document, dispose)
})

test('header-band hides Windows menu at rest, pins brand row to top, and clears collapsed toggle + New Session at 78px', async () => {
  const document = createDocument({ width: 1280, headerLeft: 260, headerWidth: 1014, menuRight: 140 })
  const dispose = install(document)
  await settle(document)

  const frame = document.querySelector<HTMLElement>('[data-slot="root"] > div')
  const header = document.querySelector<HTMLElement>('.host-header')
  const menu = document.querySelector<HTMLElement>('[data-windows-menu]')
  assert.ok(frame && header && menu)
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-left'), '14px')

  // With Mode 1 on-demand menu reveal, [data-windows-menu] does not reserve
  // resting width; collapsed toggle (12..40px) + New Session (48..76px) end at
  // 76px -> padLeft = 76 - 6 + 8 = 78px.
  stubBox(header, { left: 6, top: 5, width: 1268, height: 33 })
  frame.setAttribute('data-sidebar-collapsed', 'true')

  // Synchronously settled in the microtask without waiting for RAF!
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-left'), '78px')
  assert.equal(document.documentElement.style.getPropertyValue('--dsc-windows-menu-right'), '')
  assert.equal(document.documentElement.style.getPropertyValue('--dsc-windows-menu-width'), '')

  const css = document.querySelector('style[data-dsc-header-band-style]')?.textContent ?? ''
  assert.match(css, /--dsh-windows-menu-start:\s*48px;/)
  assert.match(css, /--ds-transition-duration-slow:\s*220ms;/)
  assert.match(css, /--dsc-band-effective-pad-left:\s*max\(/)
  assert.match(css, /\[class\*="_sidebarCol"\]\s*\{[^}]*padding-top:\s*0\s*!important;/)
  assert.match(css, /\[class\*="_logoRow"\]\s*\[class\*="_toggle"\]\s*\{[^}]*position:\s*static\s*!important;/)
  assert.match(css, /button\[class\*="_newSession"\]\s*\{[^}]*left:\s*48px\s*!important;/)
  assert.match(css, /\[data-dsc-new-session-reveal="hidden"\][^}]*opacity:\s*0\s*!important;[^}]*transform:\s*translateX\(-4px\)\s*!important;/)
  assert.match(css, /\[data-dsc-new-session-reveal="visible"\][^}]*transition:\s*opacity 110ms ease-out,\s*transform 110ms/)

  finish(document, dispose)
})

test('collapsed New Session icon hides during left-sidebar collapse animation and reveals after transitionend without flickering on right-panel toggles', async () => {
  const document = createDocument({ width: 1280, headerLeft: 260, headerWidth: 1014, menuRight: 140 })
  const dispose = install(document)
  await settle(document)

  const view = document.defaultView
  const frame = document.querySelector<HTMLElement>('[data-slot="root"] > div')
  assert.ok(view && frame)
  assert.equal(frame.getAttribute('data-dsc-new-session-reveal'), null)

  // Start animated left-sidebar collapse: hidden synchronously in the microtask.
  frame.setAttribute('data-animating', 'true')
  frame.setAttribute('data-sidebar-collapsed', 'true')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(frame.getAttribute('data-dsc-new-session-reveal'), 'hidden')

  // Unrelated property transitionend must not reveal early.
  const otherTransition = new view.Event('transitionend')
  Object.defineProperty(otherTransition, 'propertyName', { value: 'opacity' })
  frame.dispatchEvent(otherTransition)
  assert.equal(frame.getAttribute('data-dsc-new-session-reveal'), 'hidden')

  // Grid-track transitionend reveals the icon with slide+fade.
  const trackTransition = new view.Event('transitionend')
  Object.defineProperty(trackTransition, 'propertyName', { value: 'grid-template-columns' })
  frame.dispatchEvent(trackTransition)
  frame.removeAttribute('data-animating')
  assert.equal(frame.getAttribute('data-dsc-new-session-reveal'), 'visible')

  // Toggling the right panel while already collapsed sets data-animating again,
  // but must NOT re-hide or flicker the collapsed New Session icon.
  frame.setAttribute('data-animating', 'true')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(frame.getAttribute('data-dsc-new-session-reveal'), 'visible')
  frame.removeAttribute('data-animating')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(frame.getAttribute('data-dsc-new-session-reveal'), 'visible')

  // Expanding immediately clears the marker.
  frame.setAttribute('data-animating', 'true')
  frame.removeAttribute('data-sidebar-collapsed')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(frame.getAttribute('data-dsc-new-session-reveal'), null)

  finish(document, dispose)
})

test('cold-start collapsed sidebar keeps New Session icon visible and mid-collapse expand cancels pending reveal', async () => {
  const document = createDocument({ width: 1280, headerLeft: 6, headerWidth: 1268, menuRight: 140 })
  const frame = document.querySelector<HTMLElement>('[data-slot="root"] > div')
  assert.ok(frame)
  frame.setAttribute('data-sidebar-collapsed', 'true')

  const dispose = install(document)
  await settle(document)
  assert.equal(frame.getAttribute('data-dsc-new-session-reveal'), null, 'cold-start collapsed sidebar never hides the icon')

  // Expand then start a collapse, and interrupt by expanding before settle.
  frame.removeAttribute('data-sidebar-collapsed')
  await Promise.resolve()
  await Promise.resolve()

  frame.setAttribute('data-animating', 'true')
  frame.setAttribute('data-sidebar-collapsed', 'true')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(frame.getAttribute('data-dsc-new-session-reveal'), 'hidden')

  frame.removeAttribute('data-sidebar-collapsed')
  frame.removeAttribute('data-animating')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(frame.getAttribute('data-dsc-new-session-reveal'), null)

  finish(document, dispose)
  assert.equal(frame.getAttribute('data-dsc-new-session-reveal'), null)
})

test('fullscreen hides [data-windows-menu] and keeps collapsed header clearance aligned to the left=48px fallback', async () => {
  const document = createDocument({ width: 1280, headerLeft: 6, headerWidth: 1268, menuRight: 140 })
  const frame = document.querySelector<HTMLElement>('[data-slot="root"] > div')
  const header = document.querySelector<HTMLElement>('.host-header')
  assert.ok(frame && header)
  frame.setAttribute('data-sidebar-collapsed', 'true')
  document.documentElement.setAttribute('data-fullscreen', 'true')

  const dispose = install(document)
  await settle(document)

  // Fullscreen hides menu -> New Session falls back to left=48px (48..76px),
  // so padLeft clears 76 - 6 + 8 = 78px.
  assert.equal(document.documentElement.style.getPropertyValue('--dsc-windows-menu-right'), '')
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-left'), '78px')

  finish(document, dispose)
})

test('animated sidebar collapse freezes header-band geometry until transitionend and expand resets padLeft immediately', async () => {
  const document = createDocument({ width: 1280, headerLeft: 260, headerWidth: 1014, menuRight: 140 })
  const dispose = install(document)
  await settle(document)

  const view = document.defaultView
  const frame = document.querySelector<HTMLElement>('[data-slot="root"] > div')
  const header = document.querySelector<HTMLElement>('.host-header')
  const menu = document.querySelector<HTMLElement>('[data-windows-menu]')
  assert.ok(view && frame && header && menu)

  menu.style.left = '48px'
  Object.defineProperty(menu, 'offsetWidth', { configurable: true, value: 92 })
  stubBox(menu, { left: 48, top: 0, width: 92, height: 40 })

  let headerRectReads = 0
  const baseRect = header.getBoundingClientRect.bind(header)
  header.getBoundingClientRect = () => {
    headerRectReads += 1
    return baseRect()
  }

  // Animated collapse: no forced layout read during data-animating; CSS zero-frame
  // rule covers clearance while New Session hides immediately.
  frame.setAttribute('data-animating', 'true')
  frame.setAttribute('data-sidebar-collapsed', 'true')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(headerRectReads, 0, 'animated collapse skips synchronous layout reads')
  assert.equal(frame.getAttribute('data-dsc-new-session-reveal'), 'hidden')

  // Track settles at collapsed geometry: transitionend runs one clean pass.
  stubBox(header, { left: 6, top: 5, width: 1268, height: 33 })
  const endCollapse = new view.Event('transitionend')
  Object.defineProperty(endCollapse, 'propertyName', { value: 'grid-template-columns' })
  frame.removeAttribute('data-animating')
  frame.dispatchEvent(endCollapse)
  await settle(document)
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-left'), '78px')

  // Animated expand: resets --dsc-band-pad-left to 14px immediately without
  // reading layout so no 78px left gap lingers during the slide.
  headerRectReads = 0
  const postCollapseRect = header.getBoundingClientRect.bind(header)
  header.getBoundingClientRect = () => {
    headerRectReads += 1
    return postCollapseRect()
  }
  frame.setAttribute('data-animating', 'true')
  frame.removeAttribute('data-sidebar-collapsed')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(headerRectReads, 0, 'animated expand resets padLeft with zero layout reads')
  assert.equal(header.style.getPropertyValue('--dsc-band-pad-left'), '14px')

  finish(document, dispose)
})

test('Mode 1 Windows menu reveal toggles on solo Alt or hover trigger click, ignores Alt chords, and cleans up on dismiss/dispose', async () => {
  const document = createDocument({ width: 1280, headerLeft: 260, headerWidth: 1014 })
  const sidebar = document.querySelector<HTMLElement>('[data-slot="sidebar"]')
  assert.ok(sidebar)
  sidebar.innerHTML = '<div class="wtg9ga_root"><div class="wtg9ga_logoRow"><button class="wtg9ga_brand">DeepSeek</button><span><button class="wtg9ga_toggle"></button></span></div></div>'
  const dispose = install(document)
  await settle(document)

  const view = document.defaultView
  assert.ok(view)
  const trigger = document.querySelector<HTMLButtonElement>('[data-dsc-windows-menu-toggle]')
  assert.ok(trigger, 'hover menu trigger mounts inside _logoRow')
  assert.equal(document.documentElement.hasAttribute('data-dsc-windows-menu-open'), false)

  // Alt+Tab chord must NOT open the menu.
  view.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Alt', bubbles: true }))
  view.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Tab', altKey: true, bubbles: true }))
  view.dispatchEvent(new view.KeyboardEvent('keyup', { key: 'Alt', bubbles: true }))
  assert.equal(document.documentElement.hasAttribute('data-dsc-windows-menu-open'), false)

  // Solo Alt tap opens the menu in place.
  view.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Alt', bubbles: true }))
  view.dispatchEvent(new view.KeyboardEvent('keyup', { key: 'Alt', bubbles: true }))
  assert.equal(document.documentElement.getAttribute('data-dsc-windows-menu-open'), 'true')
  assert.equal(trigger.getAttribute('aria-expanded'), 'true')

  // Escape closes it.
  view.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.equal(document.documentElement.hasAttribute('data-dsc-windows-menu-open'), false)
  assert.equal(trigger.getAttribute('aria-expanded'), 'false')

  // Clicking the hover trigger button opens it; clicking outside closes it.
  trigger.click()
  assert.equal(document.documentElement.getAttribute('data-dsc-windows-menu-open'), 'true')
  document.body.dispatchEvent(new view.Event('pointerdown', { bubbles: true }))
  assert.equal(document.documentElement.hasAttribute('data-dsc-windows-menu-open'), false)

  // Collapsed sidebar + solo Alt marks collapsed menu overlay, and sidebar toggle closes it.
  const frame = document.querySelector<HTMLElement>('[data-slot="root"] > div')
  assert.ok(frame)
  frame.setAttribute('data-sidebar-collapsed', 'true')
  await Promise.resolve()
  view.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Alt', bubbles: true }))
  view.dispatchEvent(new view.KeyboardEvent('keyup', { key: 'Alt', bubbles: true }))
  assert.equal(document.documentElement.getAttribute('data-dsc-windows-menu-open'), 'true')
  assert.equal(document.documentElement.getAttribute('data-dsc-windows-menu-collapsed'), 'true')

  finish(document, dispose)
  assert.equal(document.querySelector('[data-dsc-windows-menu-toggle]'), null)
  assert.equal(document.documentElement.hasAttribute('data-dsc-windows-menu-open'), false)
  assert.equal(document.documentElement.hasAttribute('data-dsc-windows-menu-collapsed'), false)
})
