import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { searchFeature } from '../src/client/features/search/mount.ts'
import type {
  SearchItem, SearchPort, SearchSurfacePort,
} from '../src/client/contracts/search.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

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

function createSearchPort(recent: readonly SearchItem[]) {
  const snapshot = { recent, items: recent }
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

test('sidebar search opens from the entry, focuses the field, and closes with focus restored', async () => {
  const document = createDocument()
  const harness = createHarness()
  const search = createSearchPort([
    { id: 's1', kind: 'session', title: 'Recent A' },
    { id: 'p1', kind: 'project', title: 'Recent B' },
  ])
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [searchFeature],
      host: { search: search.port, searchSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const entry = document.querySelector<HTMLButtonElement>('[data-dsc-search-entry]')
  assert.ok(entry)
  entry.focus()
  await act(async () => entry.click())

  const dialog = document.querySelector('[data-dsc-search]')
  assert.ok(dialog)
  assert.ok(document.querySelector('style[data-dsc-search-style]'))
  assert.equal(document.activeElement?.tagName, 'INPUT')
  assert.match(dialog.textContent ?? '', /Recent A/)
  assert.match(dialog.textContent ?? '', /Recent B/)

  await act(async () => {
    document.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })

  assert.equal(document.querySelector('[data-dsc-search]'), null)
  assert.equal(document.activeElement, entry)

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-search-entry]'), null)
  assert.equal(document.querySelector('style[data-dsc-search-style]'), null)
})

test('search surface shows an empty state when there are no recent items', async () => {
  const document = createDocument()
  const harness = createHarness()
  const search = createSearchPort([])

  await act(async () => {
    activateTheme(harness.ctx, {
      document,
      features: [searchFeature],
      host: { search: search.port, searchSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const entry = document.querySelector<HTMLButtonElement>('[data-dsc-search-entry]')
  assert.ok(entry)
  await act(async () => entry.click())

  assert.match(document.querySelector('[data-dsc-search]')?.textContent ?? '', /No recent items/)
  harness.dispose()
})

test('missing search host leaves the host sidebar untouched', () => {
  const document = createDocument()
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [searchFeature],
    host: {},
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-search-entry]'), null)
  assert.equal(document.querySelector('[data-dsc-search]'), null)
  assert.ok(document.querySelector('#host-search'))
  harness.dispose()
})

test('the host shortcut opens the search surface', async () => {
  const document = createDocument()
  const harness = createHarness()
  const search = createSearchPort([{ id: 's1', kind: 'session', title: 'Shortcut result' }])

  await act(async () => {
    activateTheme(harness.ctx, {
      document,
      features: [searchFeature],
      host: { search: search.port, searchSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  await act(async () => {
    document.dispatchEvent(new document.defaultView!.KeyboardEvent('keydown', {
      key: 'k',
      ctrlKey: true,
      bubbles: true,
    }))
  })

  assert.ok(document.querySelector('[data-dsc-search]'))
  harness.dispose()
})
