import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { composerContextFeature } from '../src/client/features/composer-context/mount.ts'
import type {
  ComposerContextPort, ComposerContextSurfacePort, ContextRingSnapshot,
} from '../src/client/contracts/composer-context.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const NATIVE_SEAT = '<div data-slot="conversation.input.context"><button id="native-context">Native context</button></div>'

function createDocument(body = NATIVE_SEAT) {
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

function createPort(snapshot: ContextRingSnapshot | null) {
  const port: ComposerContextPort = {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
  }
  return port
}

function createSurface(document: Document): ComposerContextSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector('[data-slot="conversation.input.context"]')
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

test('context ring reads the host projection and restores the native seat', async () => {
  const document = createDocument()
  const harness = createHarness()
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document,
      features: [composerContextFeature],
      host: { composerContext: createPort({ used: 42, window: 100 }), composerContextSurface: createSurface(document) },
      logger: harness.logger,
    })
  })

  const native = document.querySelector<HTMLElement>('#native-context')
  assert.ok(native)
  assert.equal(native.hidden, true)
  const ring = document.querySelector('[data-dsc-context-ring]')
  assert.ok(ring)
  assert.equal(ring.getAttribute('role'), 'img')
  assert.equal(ring.getAttribute('aria-label'), 'Context 42%')
  assert.equal(ring.getAttribute('data-tone'), 'mid')
  assert.ok(document.querySelector('style[data-dsc-context-style]'))

  act(() => dispose?.())
  assert.equal(document.querySelector('[data-dsc-context-ring]'), null)
  assert.equal(native.hidden, false)
})

test('context ring warms as the window fills', async () => {
  const cases: readonly (readonly [number, number, string])[] = [
    [0, 100, 'low'],
    [39, 100, 'low'],
    [40, 100, 'mid'],
    [79, 100, 'mid'],
    [80, 100, 'high'],
    [100, 100, 'high'],
  ]
  for (const [used, window, tone] of cases) {
    const document = createDocument()
    const harness = createHarness()
    let dispose: (() => void) | undefined
    await act(async () => {
      dispose = activateTheme(harness.ctx, {
        document,
        features: [composerContextFeature],
        host: {
          composerContext: createPort({ used, window }),
          composerContextSurface: createSurface(document),
        },
        logger: harness.logger,
      })
    })
    const ring = document.querySelector('[data-dsc-context-ring]')
    assert.ok(ring, `the ring mounts at ${used}/${window}`)
    assert.equal(ring.getAttribute('data-tone'), tone, `${used}/${window} should read as ${tone}`)
    act(() => dispose?.())
  }
})

const METER = (id: string, label: string, percent: number) => (
  `<button id="${id}" type="button" aria-haspopup="dialog" aria-label="${label}">`
  + '<svg viewBox="0 0 14 14" aria-hidden="true">'
  + '<circle class="meter_track" cx="7" cy="7" r="5.5"></circle>'
  + `<circle class="meter_fill" cx="7" cy="7" r="5.5" stroke-dasharray="3.8 34.5" transform="rotate(-90 7 7)"></circle>`
  + `</svg><span>${percent}%</span></button>`
)

const METER_BODY = '<div data-slot="conversation.composer">'
  + METER('context-meter', '上下文已用 11%', 11)
  + METER('context-meter-en', '87% of context used', 87)
  + '<button id="model-picker" type="button" aria-haspopup="dialog" aria-label="模型 50%">model</button>'
  + '</div>'

test('the host context meter picks up the occupancy tone without being replaced', async () => {
  const document = createDocument(METER_BODY)
  const harness = createHarness()
  const dispose = activateTheme(harness.ctx, {
    document,
    features: [composerContextFeature],
    host: {},
    logger: harness.logger,
  })

  const meter = document.querySelector<HTMLElement>('#context-meter')
  const english = document.querySelector<HTMLElement>('#context-meter-en')
  assert.ok(meter)
  assert.ok(english)
  assert.equal(meter.getAttribute('data-dsc-context-tone'), 'low')
  assert.equal(english.getAttribute('data-dsc-context-tone'), 'high')
  assert.equal(document.querySelector('#model-picker')?.hasAttribute('data-dsc-context-tone'), false)
  assert.equal(meter.querySelector('svg')?.getAttribute('viewBox'), '0 0 14 14')

  const style = document.querySelector('style[data-dsc-context-style]')?.textContent ?? ''
  assert.match(style, /\[data-dsc-context-tone="high"\] \[class\*="_fill"\] \{ stroke: var\(--dsc-context-high\); \}/)

  meter.setAttribute('aria-label', '上下文已用 55%')
  meter.querySelector('span')!.textContent = '55%'
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(meter.getAttribute('data-dsc-context-tone'), 'mid')

  meter.setAttribute('aria-label', '上下文已用 92%')
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(meter.getAttribute('data-dsc-context-tone'), 'high')

  dispose()
  assert.equal(meter.hasAttribute('data-dsc-context-tone'), false)
  assert.equal(english.hasAttribute('data-dsc-context-tone'), false)

  meter.setAttribute('aria-label', '上下文已用 5%')
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(meter.hasAttribute('data-dsc-context-tone'), false)
})

test('a missing projection leaves the native context seat untouched', () => {
  const document = createDocument()
  const harness = createHarness()

  activateTheme(harness.ctx, {
    document,
    features: [composerContextFeature],
    host: {
      composerContext: createPort(null),
      composerContextSurface: createSurface(document),
    },
    logger: harness.logger,
  })

  assert.equal(document.querySelector('[data-dsc-context-ring]'), null)
  assert.equal(document.querySelector<HTMLElement>('#native-context')?.hidden, false)
  harness.dispose()
})
