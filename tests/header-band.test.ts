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

/**
 * How the fixture describes the host's conversation-tabs row.
 *
 * The row is a capsule stitched out of two host halves (design report §5.1):
 * the `[role="tablist"][data-conversation-tabs]` on the left and the `...` anchor
 * wrapper (containing a `button[aria-haspopup="menu"]`) on the right. Both are
 * direct children of the row; the `...` menu portals out of the fixture.
 */
interface TabsFixture {
  /** How many visible `button[role="tab"]` elements the tablist renders. */
  readonly count?: number
  /** Stubbed width of the tablist — the capsule's left half. */
  readonly tablistWidth?: number
  /** Whether the host renders the `...` anchor (true once `views.actions` has entries). */
  readonly more?: boolean
  /** Stubbed width of the `...` anchor wrapper — the capsule's right half. */
  readonly moreWidth?: number
}

const DEFAULT_TAB_COUNT = 2
const TAB_LABELS = ['对话', '轨迹', '上下文', '编队', '统计', '技能'] as const

// Capsule sizes from the spec contract: a 22px inner button inside a 3px track.
const TRACK_PADDING = 3
const MORE_BUTTON = 22
const MORE_WRAPPER_WIDTH = MORE_BUTTON + TRACK_PADDING * 2
// Space between neighbouring caption layers: title | capsule | right furniture.
// The row's own halves sit flush (no seam), so this gap is a corridor gap only.
const BAND_GAP = 8
// The fixture's tab row has always measured 320 wide and the existing
// `--dsc-band-max: 997px` assertion is derived from that number. Keep the
// default row at the same width so the pre-existing assertions stay exact; the
// tablist takes whatever the two halves leave.
const LEGACY_TABS_ROW_WIDTH = 320
const DEFAULT_TABLIST_WIDTH = LEGACY_TABS_ROW_WIDTH - MORE_WRAPPER_WIDTH
const DEFAULT_TITLE_WIDTH = 330
const LONG_TITLE_WIDTH = 1600

// The capsule's visual width for 1..6 visible views (design report §9).
const CAPSULE_WIDTHS = [86, 134, 195, 256, 304, 352] as const
const MAX_VIEWS = 6
// In this fixture the host's measurement corridor is the window minus 579px:
// 295px of left furniture (title inset) and 284px of right furniture (controls
// 140 + gap 8 + utilities 92 + corner 28 + gaps). Only that number reaches the
// host budget — never the visible count.
const CORRIDOR_OFFSET = 579
const RIGHT_FURNITURE = 284

function capsuleWidthFor(visible: number): number {
  const width = CAPSULE_WIDTHS[visible - 1]
  if (width === undefined) throw new Error(`no capsule width for ${visible} visible views`)
  return width
}

/**
 * Mirrors the host budget in `ConversationSession.tsx:129`:
 * `visibleViewLimit = Math.max(1, Math.floor((clientWidth - 48) / 120))`,
 * capped by the number of registered views.
 */
function hostVisibleViews(measuredWidth: number): number {
  return Math.min(MAX_VIEWS, Math.max(1, Math.floor((measuredWidth - 48) / 120)))
}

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

function hostMarkup(tabs: TabsFixture | null): string {
  return `
  <div data-windows-menu></div>
  <div data-slot="root"><div class="frame">
    <div class="sidebar-column" data-slot="sidebar"></div>
    <div class="center-column">
      <div data-slot="main.conversation">
        <div data-slot="conversation.header">
          <header class="host-header">
            <div data-conversation-header-leading></div>
            <div data-slot="conversation.session.header">
              <div class="title-row">
                <div class="title-cluster">
                  <nav aria-label="session.hierarchy"><span>为什么我右侧栏</span></nav>
                  <div data-slot="conversation.session.header.actions"></div>
                </div>
                <div class="header-utilities">
                  <span data-slot="conversation.session.header.utilities"></span>
                </div>
                <div class="header-corner">
                  <span data-slot="conversation.session.header.corner"></span>
                </div>
              </div>${tabs === null ? '' : tabsRow(tabs)}
            </div>
          </header>
        </div>
      </div>
    </div>
  </div></div>
`
}

/**
 * Declarable fixture variants (all through the same entry point):
 *
 * 1. `createDocument()` — two visible tabs plus the `...` anchor (default).
 * 2. `createDocument({ tabs: { more: false } })` — only the tablist, as when
 *    `views.actions` has no registered entries and the host never collapses.
 * 3. `createDocument({ titleWidth: LONG_TITLE_WIDTH })` — a title cluster far
 *    wider than the corridor, to exercise the structural title cap.
 * 4. `createDocument({ tabs: false })` — no tab row at all (a single view), so
 *    the caption has nothing to place and the title takes the whole corridor.
 */
function createDocument(options: {
  readonly width?: number
  readonly windows?: boolean
  readonly overlay?: boolean
  readonly headerLeft?: number
  readonly tabs?: TabsFixture | false
  readonly titleWidth?: number
} = {}) {
  const width = options.width ?? 1920
  const windows = options.windows ?? true
  const tabs = options.tabs === false ? null : options.tabs ?? {}
  const dom = new JSDOM(
    `<!doctype html><html ${windows ? 'data-windows-titlebar style="--dsh-windows-titlebar-height:40px"' : ''}>`
      + `<head></head><body data-dsh-deepclaude>${hostMarkup(tabs)}</body></html>`,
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
  stubBox(document.querySelector('[data-windows-menu]'), { left: 48, top: 0, width: 68, height: 40 })
  stubBox(document.querySelector('.host-header'), {
    left: options.headerLeft ?? 275,
    top: 40,
    width: width - (options.headerLeft ?? 275),
    height: 48,
  })
  stubBox(document.querySelector('.title-cluster'), {
    left: (options.headerLeft ?? 275) + 20,
    top: 49,
    width: options.titleWidth ?? DEFAULT_TITLE_WIDTH,
    height: 30,
  })
  stubBox(document.querySelector('.header-utilities'), { left: 1280, top: 49, width: 92, height: 28 })
  stubBox(document.querySelector('.header-corner'), { left: 1378, top: 49, width: 28, height: 28 })

  if (tabs !== null) {
    const more = tabs.more ?? true
    const tablistWidth = tabs.tablistWidth ?? DEFAULT_TABLIST_WIDTH
    const moreWidth = tabs.moreWidth ?? MORE_WRAPPER_WIDTH
    // The host row sizes itself from its content: tablist + `...` anchor, no seam.
    stubBox(document.querySelector('.tabs-row'), {
      left: 600,
      top: 77,
      width: tablistWidth + (more ? moreWidth : 0),
      height: 36,
    })
    stubBox(document.querySelector('[role="tablist"][data-conversation-tabs]'), {
      left: 600,
      top: 78,
      width: tablistWidth,
      height: 34,
    })
    if (more) {
      stubBox(document.querySelector('.views-more-anchor'), {
        left: 600 + tablistWidth,
        top: 78,
        width: moreWidth,
        height: 34,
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

/**
 * Resize the fixture window the way the real caption does: the window controls
 * overlay follows the viewport, so its right edge stays 140px inside the window.
 * Resizing `innerWidth` alone would leave a stale overlay rect and make the
 * caption measure zero controls.
 */
function resizeWindow(document: Document, width: number): void {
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

test('the Windows header lifts its host pieces into the caption row without reparenting them', async () => {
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

  assert.equal(header.hasAttribute('data-dsc-header-band'), true)
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'settled')
  assert.equal(title.hasAttribute('data-dsc-header-band-title'), true)
  assert.equal(utilities.hasAttribute('data-dsc-header-band-utilities'), true)
  assert.equal(corner.hasAttribute('data-dsc-header-band-corner'), true)
  assert.equal(tabs.hasAttribute('data-dsc-header-band-tabs'), true)
  assert.equal(title.parentElement, titleRow, 'the title keeps its host parent')
  assert.equal(tabs.parentElement?.getAttribute('data-slot'), 'conversation.session.header')

  assert.equal(title.style.getPropertyValue('--dsc-band-top'), '20px')
  assert.equal(title.style.getPropertyValue('--dsc-band-left'), '295px')
  // The title keeps the room left of the sitting capsule. This fixture's
  // capsule is 320px wide (286px tablist + 34px `...`, flush), so its left
  // edge is 1097.5 (column centre) - 160 = 937.5px and the title cap is 937.5
  // - 8 - 295 = 634.5px, rounded.
  assert.equal(title.style.getPropertyValue('--dsc-band-max'), '635px')
  assert.equal(utilities.style.getPropertyValue('--dsc-band-right'), '184px')
  assert.equal(corner.style.getPropertyValue('--dsc-band-right'), '148px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-top'), '20px')
  // The measured box starts on the capsule's box, not on the capsule's centre:
  // the corridor is 1341px wide, the capsule is 320px, so the box starts at
  // 427px and the capsule is offset 511px inside it (capsule left 938px).
  assert.equal(tabs.style.getPropertyValue('--dsc-band-left'), '427px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-corridor-width'), '1341px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-width'), '320px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-offset'), '511px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-max'), '')

  const style = document.querySelector<HTMLStyleElement>('style[data-dsc-header-band-style]')
  assert.ok(style)
  const css = style.textContent ?? ''
  assert.match(css, /height: 0 !important/)
  assert.match(css, /box-shadow: 0 calc\(-1 \* var\(--dsh-windows-titlebar-height/)
  assert.match(css, /border-bottom: 0 !important/)
  assert.doesNotMatch(css, /opacity:\s*0/)
  // The measured box is a transparent corridor: it neither takes the pointer
  // nor marks itself as a drag-free island, while its clickable halves do.
  const tabsRule = /\[data-dsc-header-band-tabs\]\s*\{([^}]*)\}/.exec(css)
  assert.ok(tabsRule)
  assert.match(tabsRule[1] ?? '', /pointer-events:\s*none/)
  assert.doesNotMatch(tabsRule[1] ?? '', /-webkit-app-region/)
  assert.match(css, /width: var\(--dsc-band-corridor-width\) !important/)
  assert.match(css, /max-width: none !important/)
  assert.match(css, /padding: 0 0 0 var\(--dsc-band-capsule-offset, 0px\) !important/)
  assert.doesNotMatch(css, /translate\(-50%,\s*-50%\)/)
  assert.match(css, /\[data-dsc-header-band-tabs\]\s*>\s*\*\s*\{[^}]*pointer-events:\s*auto/)
  assert.match(css, /\[data-dsc-header-band-tabs\]\s*\*\s*\{[^}]*-webkit-app-region:\s*no-drag/)

  // The capsule is one painted surface: a single track with a single hairline,
  // not two half tracks with square inner ends.
  const capsuleStyle = document.querySelector<HTMLStyleElement>('style[data-dsc-tabs-capsule-style]')
  assert.ok(capsuleStyle)
  const capsuleCss = capsuleStyle.textContent ?? ''
  assert.match(capsuleCss, /\[data-dsc-header-band-tabs\]::before/)
  assert.match(capsuleCss, /width: var\(--dsc-band-capsule-width, 0px\)/)
  assert.match(capsuleCss, /background: var\(--dsc-segment-track\)/)
  assert.match(capsuleCss, /box-shadow: inset 0 0 0 1px var\(--dsc-segment-edge\)/)
  assert.equal(/999px 0 0 999px/.test(capsuleCss), false)
  assert.equal(/0 999px 999px 0/.test(capsuleCss), false)
  // The `...` side can carry a host wrapper surface with its own small radius,
  // including on a ::before/::after. The sheet clears every nested surface and
  // pseudo surface so the track's right end cap cannot be cut by it.
  assert.match(capsuleCss, /> :not\(\[role="tablist"\]\)::before/)
  assert.match(capsuleCss, /content: none !important/)
  assert.match(capsuleCss, /box-shadow: none !important/)
  // The host applies `corner-shape: superellipse(1.5)` via `*, ::before, ::after`,
  // which squircles pill ends unless the track, tab pills and `...` button opt out.
  assert.match(capsuleCss, /\[data-dsc-header-band-tabs\]::before\s*\{[^}]*corner-shape:\s*round !important/)
  assert.match(capsuleCss, /> \[role="tablist"\] > \[role="tab"\]\s*\{[^}]*corner-shape:\s*round/)
  assert.match(capsuleCss, /> :not\(\[role="tablist"\]\) button\[aria-haspopup="menu"\]\s*\{[^}]*corner-shape:\s*round/)

  finish(document, dispose)
  assert.equal(header.hasAttribute('data-dsc-header-band'), false)
  assert.equal(header.hasAttribute('data-dsc-header-band-state'), false)
  assert.equal(title.hasAttribute('data-dsc-header-band-title'), false)
  assert.equal(title.style.getPropertyValue('--dsc-band-top'), '')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-corridor-width'), '')
  assert.equal(document.querySelector('style[data-dsc-header-band-style]'), null)
})

test('a folded capsule keeps the caption band at 900px instead of handing it back', async () => {
  // The host folds the strip against the corridor: a 900px window leaves a
  // 321px corridor and the host shows two ~134px views there. That fits the
  // structural floor (224px), so the band must keep the header — the old
  // static 320px capsule fixture made this window look too narrow.
  const document = createDocument({
    width: 900,
    tabs: { count: 2, tablistWidth: capsuleWidthFor(2) - MORE_WRAPPER_WIDTH },
  })
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const title = document.querySelector<HTMLElement>('.title-cluster')
  const tabs = document.querySelector<HTMLElement>('.tabs-row')
  assert.ok(header && title && tabs)
  assert.equal(header.hasAttribute('data-dsc-header-band'), true)
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'settled')
  assert.equal(tabs.hasAttribute('data-dsc-header-band-tabs'), true)
  assert.equal(tabs.style.getPropertyValue('--dsc-band-corridor-width'), '321px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-width'), '134px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-offset'), '94px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-left'), '380px')
  assert.equal(title.style.getPropertyValue('--dsc-band-max'), '171px')

  finish(document, dispose)
})

test('a sidebar width change re-measures the fixed title', async () => {
  const document = createDocument()
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const title = document.querySelector<HTMLElement>('.title-cluster')
  assert.ok(header && title)
  stubBox(header, { left: 0, top: 40, width: 1920, height: 48 })
  stubBox(title, { left: 16, top: 49, width: 330, height: 30 })
  document.defaultView?.dispatchEvent(new document.defaultView.Event('resize'))
  await settle(document)

  assert.equal(title.style.getPropertyValue('--dsc-band-left'), '124px')

  finish(document, dispose)
})

test('a window resize keeps every caption marker in place', async () => {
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

  resizeWindow(document, 1700)
  await settle(document)
  observer.disconnect()

  // After the first settle every role attribute exists. A record with a null
  // oldValue is therefore an attribute that had just been removed and added
  // again: the old per-frame teardown produced one per resize for every marker.
  const reAdded = records.filter(record => record.oldValue === null)
  assert.deepEqual(reAdded.map(record => record.attributeName), [])
  const header = document.querySelector<HTMLElement>('.host-header')
  assert.equal(header?.hasAttribute('data-dsc-header-band'), true)

  finish(document, dispose)
})

test('web pages and shells without the Windows titlebar marker are untouched', async () => {
  const document = createDocument({ windows: false })
  const dispose = install(document)
  await settle(document)

  assert.equal(document.querySelector('[data-dsc-header-band]'), null)
  assert.equal(document.querySelector('[data-dsc-header-band-title]'), null)
  assert.equal(document.querySelector('[data-dsc-header-band-tabs]'), null)

  finish(document, dispose)
})

test('a missing controls overlay uses the host caption fallbacks', async () => {
  const document = createDocument({ overlay: false, headerLeft: 48 })
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const title = document.querySelector<HTMLElement>('.title-cluster')
  const corner = document.querySelector<HTMLElement>('.header-corner')
  assert.ok(header && title && corner)
  assert.equal(header.hasAttribute('data-dsc-header-band'), true)
  assert.equal(title.style.getPropertyValue('--dsc-band-left'), '124px')
  assert.equal(corner.style.getPropertyValue('--dsc-band-right'), '148px')

  finish(document, dispose)
})

test('a narrow window falls back from state and returns to the same geometry', async () => {
  const document = createDocument()
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const title = document.querySelector<HTMLElement>('.title-cluster')
  const tabs = document.querySelector<HTMLElement>('.tabs-row')
  assert.ok(header && title && tabs)
  const fitted = {
    left: title.style.getPropertyValue('--dsc-band-left'),
    max: title.style.getPropertyValue('--dsc-band-max'),
    tabs: tabs.style.getPropertyValue('--dsc-band-left'),
  }

  resizeWindow(document, 780)
  await settle(document)
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'fallback')
  assert.equal(title.hasAttribute('data-dsc-header-band-title'), false)

  resizeWindow(document, 1920)
  await settle(document)
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'settled')
  assert.deepEqual({
    left: title.style.getPropertyValue('--dsc-band-left'),
    max: title.style.getPropertyValue('--dsc-band-max'),
    tabs: tabs.style.getPropertyValue('--dsc-band-left'),
  }, fitted)

  finish(document, dispose)
})

test('the tab-row fixture mirrors the host capsule halves and its variants', () => {
  const byDefault = createDocument()
  const row = byDefault.querySelector<HTMLElement>('.tabs-row')
  const tablist = byDefault.querySelector<HTMLElement>('[role="tablist"][data-conversation-tabs]')
  const more = byDefault.querySelector<HTMLElement>('.views-more-anchor')
  assert.ok(row && tablist && more)
  assert.equal(row.children.length, 2)
  assert.equal(row.children[0], tablist)
  assert.equal(row.children[1], more)
  assert.equal(tablist.parentElement, row)
  assert.equal(more.parentElement, row)
  assert.equal(tablist.querySelectorAll('button[role="tab"]').length, 2)
  assert.ok(more.querySelector('button[aria-haspopup="menu"]'))
  assert.equal(tablist.getBoundingClientRect().width, DEFAULT_TABLIST_WIDTH)
  assert.equal(more.getBoundingClientRect().width, MORE_WRAPPER_WIDTH)
  assert.equal(row.getBoundingClientRect().width, LEGACY_TABS_ROW_WIDTH)
  assert.equal(
    row.getBoundingClientRect().width,
    tablist.getBoundingClientRect().width + more.getBoundingClientRect().width,
  )
  byDefault.defaultView?.close()

  const declared = createDocument({ tabs: { tablistWidth: 150, moreWidth: 34 } })
  const declaredRow = declared.querySelector<HTMLElement>('.tabs-row')
  const declaredList = declared.querySelector<HTMLElement>('[role="tablist"][data-conversation-tabs]')
  assert.ok(declaredRow && declaredList)
  assert.equal(declaredList.getBoundingClientRect().width, 150)
  assert.equal(declaredRow.getBoundingClientRect().width, 150 + 34)
  declared.defaultView?.close()

  const withoutMore = createDocument({ tabs: { more: false } })
  const bareRow = withoutMore.querySelector<HTMLElement>('.tabs-row')
  const bareList = withoutMore.querySelector<HTMLElement>('[role="tablist"][data-conversation-tabs]')
  assert.ok(bareRow && bareList)
  assert.equal(bareRow.children.length, 1, 'only the tablist remains without a `...` anchor')
  assert.equal(bareRow.children[0], bareList)
  assert.equal(withoutMore.querySelector('.views-more-anchor'), null)
  assert.equal(bareRow.getBoundingClientRect().width, DEFAULT_TABLIST_WIDTH)
  withoutMore.defaultView?.close()

  const longTitle = createDocument({ titleWidth: LONG_TITLE_WIDTH })
  const title = longTitle.querySelector<HTMLElement>('.title-cluster')
  assert.ok(title)
  assert.equal(title.getBoundingClientRect().width, LONG_TITLE_WIDTH)
  longTitle.defaultView?.close()
})

/**
 * The reviewed window widths. `visible` is the count the host derives from the
 * measurement width through the mirrored budget; the fixture declares the
 * matching capsule size so both layers line up as they do on a real host.
 */
const WINDOW_ROWS = [
  { width: 1920, visible: 6, corridorWidth: '1341px', capsuleWidth: '352px', tabsBoxLeft: '427px', capsuleOffset: '495px', titleMax: '619px' },
  { width: 1600, visible: 6, corridorWidth: '1021px', capsuleWidth: '352px', tabsBoxLeft: '427px', capsuleOffset: '335px', titleMax: '459px' },
  { width: 1440, visible: 6, corridorWidth: '861px', capsuleWidth: '352px', tabsBoxLeft: '427px', capsuleOffset: '255px', titleMax: '379px' },
  { width: 1280, visible: 5, corridorWidth: '701px', capsuleWidth: '304px', tabsBoxLeft: '434px', capsuleOffset: '199px', titleMax: '330px' },
  { width: 1100, visible: 3, corridorWidth: '521px', capsuleWidth: '195px', tabsBoxLeft: '450px', capsuleOffset: '163px', titleMax: '310px' },
  { width: 960, visible: 2, corridorWidth: '381px', capsuleWidth: '134px', tabsBoxLeft: '410px', capsuleOffset: '124px', titleMax: '231px' },
  // The corridor is still wide enough for the title floor and the smallest
  // capsule here, so the band keeps the header instead of handing it back —
  // which is exactly the acceptance point the spec calls out below 900.
  { width: 820, visible: 1, corridorWidth: '241px', capsuleWidth: '86px', tabsBoxLeft: '364px', capsuleOffset: '78px', titleMax: '139px' },
] as const

test('the caption row gives the host the full corridor and a capsule that fits it', async () => {
  for (const row of WINDOW_ROWS) {
    const capsuleWidth = capsuleWidthFor(row.visible)
    const document = createDocument({
      width: row.width,
      tabs: {
        count: row.visible,
        tablistWidth: capsuleWidth - MORE_WRAPPER_WIDTH,
      },
    })
    const dispose = install(document)
    await settle(document)

    const header = document.querySelector<HTMLElement>('.host-header')
    const title = document.querySelector<HTMLElement>('.title-cluster')
    const tabs = document.querySelector<HTMLElement>('.tabs-row')
    assert.ok(header && title && tabs)
    const label = `width ${row.width}`
    assert.equal(header.getAttribute('data-dsc-header-band-state'), 'settled', label)

    const corridor = row.width - CORRIDOR_OFFSET
    // The host budget reads the measured box: it must be the corridor itself.
    assert.equal(tabs.style.getPropertyValue('--dsc-band-corridor-width'), row.corridorWidth, label)
    assert.equal(Number.parseFloat(row.corridorWidth), corridor, label)
    assert.equal(hostVisibleViews(corridor), row.visible, label)
    // ...and it must not be fed back through the title cap variable.
    assert.equal(tabs.style.getPropertyValue('--dsc-band-max'), '', label)
    assert.equal(tabs.style.getPropertyValue('--dsc-band-left'), row.tabsBoxLeft, label)
    assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-width'), row.capsuleWidth, label)
    assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-offset'), row.capsuleOffset, label)
    assert.equal(title.style.getPropertyValue('--dsc-band-left'), '295px', label)
    assert.equal(title.style.getPropertyValue('--dsc-band-max'), row.titleMax, label)

    // The visual capsule stays inside the corridor and clear of the title.
    const capsuleLeft = Number.parseFloat(row.tabsBoxLeft) + Number.parseFloat(row.capsuleOffset)
    const capsuleRight = capsuleLeft + capsuleWidth
    assert.ok(capsuleLeft >= 295 + BAND_GAP, label)
    assert.ok(capsuleRight <= row.width - RIGHT_FURNITURE - BAND_GAP + 1, label)
    const titleRoom = Math.min(DEFAULT_TITLE_WIDTH, Number.parseFloat(row.titleMax))
    assert.ok(capsuleLeft >= 295 + titleRoom + BAND_GAP, label)

    finish(document, dispose)
  }
})

test('the measured corridor is stable across capsule and title widths', async () => {
  const variants = [
    createDocument(),
    createDocument({
      tabs: { count: 6, tablistWidth: capsuleWidthFor(6) - MORE_WRAPPER_WIDTH },
    }),
    createDocument({ titleWidth: LONG_TITLE_WIDTH }),
  ]
  for (const document of variants) {
    const dispose = install(document)
    await settle(document)
    const tabs = document.querySelector<HTMLElement>('.tabs-row')
    assert.ok(tabs)
    assert.equal(tabs.style.getPropertyValue('--dsc-band-corridor-width'), '1341px')
    finish(document, dispose)
  }
})

test('an overlong title only slides the capsule as far as the title needs', async () => {
  const document = createDocument({ titleWidth: LONG_TITLE_WIDTH })
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const title = document.querySelector<HTMLElement>('.title-cluster')
  const tabs = document.querySelector<HTMLElement>('.tabs-row')
  assert.ok(header && title && tabs)
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'settled')
  // Structural title cap: 1341px corridor - 320px capsule - 2 * 8px gaps.
  assert.equal(title.style.getPropertyValue('--dsc-band-max'), '1005px')
  assert.equal(title.style.getPropertyValue('--dsc-band-left'), '295px')
  // The measured box starts at 797px and offsets the capsule by 511px.
  assert.equal(tabs.style.getPropertyValue('--dsc-band-left'), '797px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-offset'), '511px')

  // The capsule slides to the right stop instead of being squeezed: its right
  // edge ends one gap before the right furniture.
  const capsuleLeft = Number.parseFloat(tabs.style.getPropertyValue('--dsc-band-left'))
    + Number.parseFloat(tabs.style.getPropertyValue('--dsc-band-capsule-offset'))
  assert.equal(capsuleLeft + LEGACY_TABS_ROW_WIDTH, 1920 - RIGHT_FURNITURE - BAND_GAP)
  assert.equal(capsuleLeft, 295 + 1005 + BAND_GAP)

  finish(document, dispose)
})

test('a row without the `...` anchor measures only the tablist', async () => {
  const document = createDocument({ tabs: { more: false } })
  const dispose = install(document)
  await settle(document)

  const title = document.querySelector<HTMLElement>('.title-cluster')
  const tabs = document.querySelector<HTMLElement>('.tabs-row')
  assert.ok(title && tabs)
  assert.equal(tabs.hasAttribute('data-dsc-header-band-tabs'), true)
  assert.equal(tabs.style.getPropertyValue('--dsc-band-corridor-width'), '1341px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-left'), '427px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-offset'), '525px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-width'), '292px')
  // Capsule width is the bare tablist (292px): 951.5 - 8 - 295 = 648.5px.
  assert.equal(title.style.getPropertyValue('--dsc-band-max'), '649px')

  finish(document, dispose)
})

test('an unmeasured capsule falls back to the capsule minimum instead of collapsing', async () => {
  const document = createDocument()
  // The first frame after mounting can precede the host's layout: both halves
  // measure 0, which must not read as "a zero-wide capsule".
  stubBox(document.querySelector('[role="tablist"][data-conversation-tabs]'), { left: 600, top: 78, width: 0, height: 34 })
  stubBox(document.querySelector('.views-more-anchor'), { left: 600, top: 78, width: 0, height: 34 })
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const title = document.querySelector<HTMLElement>('.title-cluster')
  const tabs = document.querySelector<HTMLElement>('.tabs-row')
  assert.ok(header && title && tabs)
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'settled')
  // CAPSULE_MIN (88px) keeps the capsule on the column centre: capsule left is
  // 1097.5 - 44 = 1053.5px, so the title gets 1053.5 - 8 - 295 = 750.5px. The
  // painted surface stays 0 wide until the host's halves have a width.
  assert.equal(tabs.style.getPropertyValue('--dsc-band-left'), '427px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-offset'), '627px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-capsule-width'), '0px')
  assert.equal(title.style.getPropertyValue('--dsc-band-max'), '751px')

  finish(document, dispose)
})

test('a header without a tab row gives the title the whole corridor', async () => {
  const document = createDocument({ tabs: false })
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const title = document.querySelector<HTMLElement>('.title-cluster')
  assert.ok(header && title)
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'settled')
  assert.equal(document.querySelector('.tabs-row'), null)
  // Nothing to measure and nothing to place: the title cap is the corridor.
  assert.equal(title.style.getPropertyValue('--dsc-band-left'), '295px')
  assert.equal(title.style.getPropertyValue('--dsc-band-max'), '1341px')

  finish(document, dispose)
})

test('a caption row too narrow for the title floor and capsule hands the header back', async () => {
  const document = createDocument({ width: 780 })
  const dispose = install(document)
  await settle(document)

  const header = document.querySelector<HTMLElement>('.host-header')
  const title = document.querySelector<HTMLElement>('.title-cluster')
  const tabs = document.querySelector<HTMLElement>('.tabs-row')
  assert.ok(header && title && tabs)
  assert.equal(header.hasAttribute('data-dsc-header-band'), false)
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'fallback')
  assert.equal(title.hasAttribute('data-dsc-header-band-title'), false)
  assert.equal(tabs.hasAttribute('data-dsc-header-band-tabs'), false)
  assert.equal(tabs.style.getPropertyValue('--dsc-band-corridor-width'), '')
  assert.equal(title.style.getPropertyValue('--dsc-band-max'), '')

  finish(document, dispose)
})

