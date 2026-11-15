import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { installExternalControls } from '../src/client/core/external-controls.ts'
import { mountModelPicker } from '../src/client/features/composer-model/external.ts'
import type { HostModelDirectory, ModelSelection } from '../src/client/contracts/composer-model.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createDocument() {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="one"></div><div id="two"></div></body></html>', {
    url: 'http://localhost/',
  })
  Object.assign(globalThis, { window: dom.window, document: dom.window.document })
  Object.assign(globalThis, {
    fetch: async (input: string | URL | Request) => {
      if (String(input).includes('model-descriptions.json')) {
        return new Response(JSON.stringify({
          version: 1,
          fallback: 'en',
          brands: { models: [] },
          families: [],
          tiers: [],
        }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      return new Response(JSON.stringify({ profiles: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    },
  })
  return dom.window.document
}

function createDirectory() {
  let snapshot: unknown = {
    status: 'ready',
    current: { provider: 'deepseek-official', model: 'deepseek-flash' },
    groups: [{
      id: 'deepseek-official',
      name: 'DeepSeek',
      models: [{ id: 'deepseek-flash', name: 'DeepSeek Flash' }],
    }],
  }
  const listeners = new Set<() => void>()
  const selected: ModelSelection[] = []
  const directory: HostModelDirectory = {
    store: {
      getSnapshot: () => snapshot,
      subscribe(listener) {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
    },
    load: async () => snapshot,
    select(selection) {
      selected.push(selection)
      snapshot = {
        ...snapshot as object,
        current: selection,
      }
      for (const listener of listeners) listener()
      return { ok: true }
    },
  }
  return { directory, selected }
}

test('the external model-picker control mounts multiple independent instances and cleans up', async () => {
  const document = createDocument()
  const one = createDirectory()
  const two = createDirectory()
  let stopOne: (() => void) | undefined
  let stopTwo: (() => void) | undefined
  await act(async () => {
    stopOne = mountModelPicker({ slot: document.querySelector('#one')!, directory: one.directory })
    stopTwo = mountModelPicker({ slot: document.querySelector('#two')!, directory: two.directory })
  })
  assert.equal(document.querySelectorAll('.dsc-model-trigger').length, 2)

  const firstTrigger = document.querySelector<HTMLButtonElement>('#one .dsc-model-trigger')
  assert.ok(firstTrigger)
  await act(async () => firstTrigger.click())
  const row = document.querySelector<HTMLButtonElement>('.dsc-model-row')
  assert.ok(row)
  await act(async () => row.click())
  assert.deepEqual(one.selected, [{ provider: 'deepseek-official', model: 'deepseek-flash' }])
  assert.deepEqual(two.selected, [])

  act(() => stopOne?.())
  assert.equal(document.querySelectorAll('.dsc-model-trigger').length, 1)
  assert.equal(document.querySelector('#one')?.hasChildNodes(), false)
  act(() => stopTwo?.())
  assert.equal(document.querySelectorAll('.dsc-model-trigger').length, 0)
})

test('the external control registry rejects unknown ids and restores the previous global', () => {
  const prior = window.__DSH_DEEPCLAUDE_CONTROLS__
  const stop = installExternalControls({
    'model-picker': () => () => {},
  })
  const api = window.__DSH_DEEPCLAUDE_CONTROLS__
  assert.ok(api)
  assert.equal(api.has('model-picker'), true)
  assert.throws(() => api.mount('unknown' as 'model-picker', undefined as never), /unknown external control/)
  stop()
  assert.equal(window.__DSH_DEEPCLAUDE_CONTROLS__, prior)
})
