import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { composerEffortFeature } from '../src/client/features/composer-effort/mount.ts'
import { sortEffortOptions } from '../src/client/features/composer-effort/ladder.ts'
import type {
  ComposerEffortPort, ComposerEffortSurfacePort, EffortSnapshot,
} from '../src/client/contracts/composer-effort.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createDocument() {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><div data-slot="conversation.input.effort"><button id="native-effort">Native effort</button></div></body></html>',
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

function createPort(
  options: EffortSnapshot['options'] = [
    { id: 'max', name: 'Max' },
    { id: 'low', name: 'Low' },
    { id: 'high', name: 'High' },
  ],
  selectedId: string | undefined = 'low',
) {
  let snapshot: EffortSnapshot = { options, selected: selectedId }
  const selected: (string | undefined)[] = []
  const listeners = new Set<() => void>()
  const port: ComposerEffortPort = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    select(effort) {
      selected.push(effort)
    },
  }
  return {
    port,
    selected,
    echo(effort: string | undefined) {
      snapshot = { ...snapshot, selected: effort }
      for (const listener of listeners) listener()
    },
  }
}

function createSurface(document: Document): ComposerEffortSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector('[data-slot="conversation.input.effort"]')
      if (host === null) return () => {}
      const native = [...host.children] as HTMLElement[]
      for (const child of native) child.hidden = true
      host.append(element)
      return () => {
        element.remove()
        for (const child of native) child.hidden = false
      }
    },
  }
}

function pointer(window: Window & typeof globalThis, type: string, clientX: number): PointerEvent {
  return new window.PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX,
    clientY: 16,
    button: 0,
    buttons: type === 'pointerup' ? 0 : 1,
    pointerId: 1,
    pointerType: 'mouse',
  })
}

test('effort ladder orders known levels by strength', () => {
  assert.deepEqual(
    sortEffortOptions([
      { id: 'xhigh', name: 'XHigh' },
      { id: 'none', name: 'None' },
      { id: 'provider-a', name: 'Custom' },
      { id: 'low', name: 'Low' },
      { id: 'max', name: 'Max' },
    ]).map(option => option.id),
    ['none', 'low', 'provider-a', 'xhigh', 'max'],
  )
})

test('effort slider previews a drag locally and commits only on release', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [composerEffortFeature],
      host: { composerEffort: state.port, composerEffortSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const native = document.querySelector<HTMLElement>('#native-effort')
  assert.ok(native)
  assert.equal(native.hidden, true)
  const trigger = document.querySelector<HTMLButtonElement>('.dsc-effort-trigger')
  assert.ok(trigger)
  assert.equal(trigger.textContent, 'Low')
  assert.equal(trigger.disabled, false)
  const ladder = document.querySelector('[data-dsc-effort]')
  assert.equal(ladder?.getAttribute('data-tier'), '2', 'the weakest tier sits two steps below the top')
  await act(async () => trigger.click())

  const track = document.querySelector<HTMLElement>('.dsc-effort-track')
  assert.ok(track)
  assert.equal(track.getAttribute('role'), 'slider')
  assert.equal(track.getAttribute('aria-valuemax'), '2')
  assert.equal(track.getAttribute('aria-valuenow'), '0')
  assert.equal(track.getAttribute('aria-valuetext'), 'Low')
  assert.equal(document.querySelectorAll('.dsc-effort-tick').length, 3)
  assert.equal(document.querySelector('input[type="range"]'), null)
  assert.ok(document.querySelector('style[data-dsc-effort-style]'))
  const effortStyle = document.querySelector('style[data-dsc-effort-style]')
  assert.match(
    effortStyle?.textContent ?? '',
    /\.dsc-effort-trigger\s*\{[^}]*color:\s*var\(--dsc-effort-tier-text\)/s,
    'the trigger text reads the tier variable',
  )
  assert.match(
    effortStyle?.textContent ?? '',
    /\[data-tier="4"\]\s*\{\s*--dsc-effort-tier-text:\s*var\(--dsc-effort-tier-purple\)/,
    'the ladder maps each step to a named token',
  )

  Object.defineProperty(track, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 200,
      bottom: 32,
      width: 200,
      height: 32,
      toJSON() {
        return this
      },
    }),
  })

  const window = document.defaultView! as Window & typeof globalThis
  await act(async () => {
    track.dispatchEvent(pointer(window, 'pointerdown', 8))
    track.dispatchEvent(pointer(window, 'pointermove', 192))
  })
  assert.deepEqual(state.selected, [], 'a drag does not write the host before release')
  assert.equal(trigger.textContent, 'Max', 'the trigger follows the local preview')
  assert.equal(ladder?.getAttribute('data-tier'), '0', 'the top tier keeps the slider end color')
  assert.equal(track.getAttribute('aria-valuetext'), 'Max')
  assert.equal(track.hasAttribute('data-dragging'), true)

  await act(async () => {
    track.dispatchEvent(pointer(window, 'pointerup', 192))
  })
  assert.deepEqual(state.selected, ['max'])
  assert.equal(trigger.textContent, 'Max')
  assert.equal(track.hasAttribute('data-dragging'), false)
  assert.equal(track.getAttribute('aria-valuenow'), '2')

  await act(async () => state.echo('max'))
  assert.equal(trigger.textContent, 'Max')
  await act(async () => state.echo('high'))
  assert.equal(trigger.textContent, 'High')
  assert.equal(track.getAttribute('aria-valuenow'), '1')
  assert.equal(ladder?.getAttribute('data-tier'), '1', 'one step below the top is the warm end of the ladder')

  await act(async () => {
    track.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  })
  assert.deepEqual(state.selected, ['max', 'max'])
  assert.equal(trigger.textContent, 'Max')

  await act(async () => {
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })
  assert.equal(trigger.getAttribute('aria-expanded'), 'false')

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-effort]'), null)
  assert.equal(native.hidden, false)
  assert.equal(document.querySelector('style[data-dsc-effort-style]'), null)
})

test('a single fixed effort reads as the top tier and stays disabled', async () => {
  const document = createDocument()
  const harness = createHarness()
  const state = createPort([{ id: 'high', name: 'High' }], 'high')
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [composerEffortFeature],
      host: { composerEffort: state.port, composerEffortSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const trigger = document.querySelector<HTMLButtonElement>('.dsc-effort-trigger')
  assert.equal(trigger?.textContent, 'High')
  assert.equal(trigger?.disabled, true)
  assert.equal(document.querySelector('[data-dsc-effort]')?.getAttribute('data-tier'), '0')
  act(() => dispose?.())
})

test('missing effort host leaves the native control visible', () => {
  const document = createDocument()
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [composerEffortFeature],
    host: {},
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-effort]'), null)
  assert.equal(document.querySelector<HTMLElement>('#native-effort')?.hidden, false)
  harness.dispose()
})
