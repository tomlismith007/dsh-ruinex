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

const HOST = `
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
              </div>
              <div class="tabs-row">
                <div role="tablist" data-conversation-tabs>
                  <button role="tab" aria-selected="true">对话</button>
                  <button role="tab">轨迹</button>
                </div>
              </div>
            </div>
          </header>
        </div>
      </div>
    </div>
  </div></div>
`

function createDocument(options: {
  readonly width?: number
  readonly windows?: boolean
  readonly overlay?: boolean
  readonly headerLeft?: number
} = {}) {
  const width = options.width ?? 1920
  const windows = options.windows ?? true
  const dom = new JSDOM(
    `<!doctype html><html ${windows ? 'data-windows-titlebar style="--dsh-windows-titlebar-height:40px"' : ''}>`
      + `<head></head><body data-dsh-deepclaude>${HOST}</body></html>`,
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
    width: 330,
    height: 30,
  })
  stubBox(document.querySelector('.header-utilities'), { left: 1280, top: 49, width: 92, height: 28 })
  stubBox(document.querySelector('.header-corner'), { left: 1378, top: 49, width: 28, height: 28 })
  stubBox(document.querySelector('.tabs-row'), { left: 600, top: 77, width: 320, height: 36 })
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
  assert.equal(title.style.getPropertyValue('--dsc-band-max'), '997px')
  assert.equal(utilities.style.getPropertyValue('--dsc-band-right'), '184px')
  assert.equal(corner.style.getPropertyValue('--dsc-band-right'), '148px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-top'), '20px')
  assert.equal(tabs.style.getPropertyValue('--dsc-band-left'), '1135px')

  const style = document.querySelector<HTMLStyleElement>('style[data-dsc-header-band-style]')
  assert.ok(style)
  assert.match(style.textContent ?? '', /height: 0 !important/)
  assert.match(style.textContent ?? '', /box-shadow: 0 calc\(-1 \* var\(--dsh-windows-titlebar-height/)
  assert.doesNotMatch(style.textContent ?? '', /opacity:\s*0/)

  finish(document, dispose)
  assert.equal(header.hasAttribute('data-dsc-header-band'), false)
  assert.equal(header.hasAttribute('data-dsc-header-band-state'), false)
  assert.equal(title.hasAttribute('data-dsc-header-band-title'), false)
  assert.equal(title.style.getPropertyValue('--dsc-band-top'), '')
  assert.equal(document.querySelector('style[data-dsc-header-band-style]'), null)
})

test('a narrow caption row hands the header back to its host row', async () => {
  const document = createDocument({ width: 900 })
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
  assert.equal(title.parentElement, document.querySelector('.title-row'))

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

  Object.defineProperty(document.defaultView, 'innerWidth', { configurable: true, value: 900 })
  document.defaultView?.dispatchEvent(new document.defaultView.Event('resize'))
  await settle(document)
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'fallback')
  assert.equal(title.hasAttribute('data-dsc-header-band-title'), false)

  Object.defineProperty(document.defaultView, 'innerWidth', { configurable: true, value: 1920 })
  document.defaultView?.dispatchEvent(new document.defaultView.Event('resize'))
  await settle(document)
  assert.equal(header.getAttribute('data-dsc-header-band-state'), 'settled')
  assert.deepEqual({
    left: title.style.getPropertyValue('--dsc-band-left'),
    max: title.style.getPropertyValue('--dsc-band-max'),
    tabs: tabs.style.getPropertyValue('--dsc-band-left'),
  }, fitted)

  finish(document, dispose)
})
