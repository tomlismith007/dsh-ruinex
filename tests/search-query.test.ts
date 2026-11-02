import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { Simulate } from 'react-dom/test-utils'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { searchFeature } from '../src/client/features/search/mount.ts'
import type {
  SearchItem, SearchPort, SearchSurfacePort,
} from '../src/client/contracts/search.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const ITEMS: readonly SearchItem[] = [
  { id: 's1', kind: 'session', title: 'Alpha session', subtitle: 'workspace one' },
  { id: 's2', kind: 'session', title: 'Beta session', subtitle: 'workspace two' },
  { id: 'p1', kind: 'project', title: 'Alpha project', subtitle: 'C:/alpha' },
  { id: 't1', kind: 'schedule', title: 'Alpha task', subtitle: 'Daily' },
]

function createDocument() {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><aside data-slot="sidebar"><button id="host-search">Host search</button></aside></body></html>',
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

function createSearchPort() {
  const snapshot = { recent: ITEMS.slice(0, 2), items: ITEMS }
  const opened: string[] = []
  const port: SearchPort = {
    getSnapshot: () => snapshot,
    subscribe() {
      return () => {}
    },
    open(item) {
      opened.push(item.id)
    },
  }
  return { port, opened }
}

function createSurface(document: Document): SearchSurfacePort {
  return {
    mountEntry(open) {
      const sidebar = document.querySelector('[data-slot="sidebar"]')
      if (sidebar === null) return () => {}
      const button = document.createElement('button')
      button.type = 'button'
      button.setAttribute('data-dsc-search-entry', 'true')
      button.textContent = 'Search'
      button.addEventListener('click', open)
      sidebar.append(button)
      return () => button.remove()
    },
  }
}

function setInput(input: HTMLInputElement, value: string) {
  Simulate.change(input, { target: { value } } as never)
}

async function openSearch(document: Document) {
  const entry = document.querySelector<HTMLButtonElement>('[data-dsc-search-entry]')
  assert.ok(entry)
  await act(async () => entry.click())
  const input = document.querySelector<HTMLInputElement>('.dsc-search-field')
  assert.ok(input)
  return input
}

test('typing filters results and shows matching sections; no-result state is visible', async () => {
  const document = createDocument()
  const harness = createHarness()
  const search = createSearchPort()

  await act(async () => {
    activateTheme(harness.ctx, {
      document,
      features: [searchFeature],
      host: { search: search.port, searchSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const input = await openSearch(document)
  await act(async () => setInput(input, 'Alpha'))

  const text = document.querySelector('[data-dsc-search]')?.textContent ?? ''
  assert.match(text, /Alpha session/)
  assert.match(text, /Alpha project/)
  assert.match(text, /Alpha task/)
  assert.doesNotMatch(text, /Beta session/)

  await act(async () => setInput(input, 'zzz'))
  assert.match(document.querySelector('[data-dsc-search]')?.textContent ?? '', /No results/)
  harness.dispose()
})

test('type tabs narrow results to one kind', async () => {
  const document = createDocument()
  const harness = createHarness()
  const search = createSearchPort()

  await act(async () => {
    activateTheme(harness.ctx, {
      document,
      features: [searchFeature],
      host: { search: search.port, searchSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  await openSearch(document)
  const projects = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    .find(tab => tab.textContent === 'Projects')
  assert.ok(projects)
  await act(async () => projects.click())

  const text = document.querySelector('[data-dsc-search]')?.textContent ?? ''
  assert.match(text, /Alpha project/)
  assert.doesNotMatch(text, /Alpha session/)
  harness.dispose()
})

test('Arrow and Enter open the active result and close the surface', async () => {
  const document = createDocument()
  const harness = createHarness()
  const search = createSearchPort()

  await act(async () => {
    activateTheme(harness.ctx, {
      document,
      features: [searchFeature],
      host: { search: search.port, searchSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const input = await openSearch(document)
  await act(async () => setInput(input, 'Alpha'))
  await act(async () => {
    input.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
  })
  await act(async () => {
    input.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })

  assert.deepEqual(search.opened, ['p1'])
  assert.equal(document.querySelector('[data-dsc-search]'), null)
  harness.dispose()
})
