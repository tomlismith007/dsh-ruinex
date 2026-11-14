import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act, createElement } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { UsageHeatmap } from '../src/client/features/usage-heatmap/Heatmap.tsx'
import { RevealText, revealProgress } from '../src/client/features/usage-heatmap/Reveal.tsx'
import { formatCount, formatPercent } from '../src/client/features/usage-heatmap/format.ts'
import { USAGE_VERSION } from '../src/shared/usage.ts'
import type { UsageSnapshot } from '../src/shared/usage.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const NOON = new Date(2026, 10, 3, 12, 0, 0).getTime()

function snapshotOf(tokens: number): UsageSnapshot {
  return {
    version: USAGE_VERSION,
    days: [['2026-11-03', tokens]],
    workspaces: [{ name: 'dsh-deepclaude', tokens }],
    totals: {
      tokens,
      cacheTokens: 0,
      outputTokens: 0,
      prompts: 1,
      sessions: 1,
      activeDays: 1,
      streak: 1,
    },
    pending: 0,
    recovery: null,
    computedAt: NOON,
  }
}

interface Harness {
  readonly frames: Map<number, FrameRequestCallback>
}

function harness(reducedMotion = false): Harness & {
  render: (element: ReactElement) => HTMLElement
  rerender: (root: Root, element: ReactElement) => void
  pump: (now: number) => void
  rootOf: (container: HTMLElement) => Root
  dispose: () => void
} {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
  Object.assign(globalThis, { window: dom.window, document: dom.window.document })
  const frames = new Map<number, FrameRequestCallback>()
  let nextFrame = 0
  Object.defineProperty(dom.window, 'requestAnimationFrame', {
    configurable: true,
    value: (callback: FrameRequestCallback) => {
      const id = nextFrame + 1
      nextFrame = id
      frames.set(id, callback)
      return id
    },
  })
  Object.defineProperty(dom.window, 'cancelAnimationFrame', {
    configurable: true,
    value: (id: number) => {
      frames.delete(id)
    },
  })
  Object.defineProperty(dom.window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: reducedMotion && query.includes('reduce'),
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() { return false },
    }),
  })

  const document = dom.window.document
  const roots = new Map<HTMLElement, Root>()

  function render(element: ReactElement): HTMLElement {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.set(container, root)
    act(() => root.render(element))
    return container
  }

  function rerender(root: Root, element: ReactElement): void {
    act(() => root.render(element))
  }

  function pump(now: number): void {
    const callbacks = [...frames.entries()]
    frames.clear()
    act(() => {
      for (const [, callback] of callbacks) callback(now)
    })
  }

  function dispose(): void {
    for (const [container, root] of roots) {
      act(() => root.unmount())
      container.remove()
    }
    roots.clear()
    frames.clear()
    dom.window.close()
  }

  return {
    frames,
    render,
    rerender,
    pump,
    rootOf: container => {
      const root = roots.get(container)
      if (root === undefined) throw new Error('container has no root')
      return root
    },
    dispose,
  }
}

test('revealProgress eases to the settled value after its delay', () => {
  assert.equal(revealProgress(0, 720), 0)
  assert.equal(revealProgress(360, 720), 0.875)
  assert.equal(revealProgress(720, 720), 1)
  assert.equal(revealProgress(900, 720), 1)
  assert.equal(revealProgress(100, 720, 200), 0)
  assert.equal(revealProgress(920, 720, 200), 1)
  assert.equal(revealProgress(10, 0, 20), 0)
  assert.equal(revealProgress(20, 0, 20), 1)
  assert.equal(revealProgress(Number.NaN, 720), 0)
})

test('the reveal formatters keep the settled text stable', () => {
  assert.equal(formatPercent(41), '41%')
  assert.equal(formatPercent(41.6), '42%')
  assert.equal(formatPercent(0), '0%')
  assert.equal(formatPercent(-3), '0%')
  assert.equal(formatPercent(Number.NaN), '0%')
  assert.equal(formatCount(7), '7')
  assert.equal(formatCount(7.6), '8')
  assert.equal(formatCount(0), '0')
  assert.equal(formatCount(Number.NaN), '0')
})

test('a reading counts from zero and settles without leaving a frame loop', () => {
  const h = harness()
  try {
    const container = h.render(createElement(RevealText, { value: 1000, active: true, duration: 720 }))
    assert.equal(container.textContent, '0')
    assert.equal(h.frames.size, 1)

    h.pump(0)
    assert.equal(container.textContent, '0')
    assert.equal(h.frames.size, 1)

    h.pump(360)
    assert.equal(container.textContent, '875')
    assert.equal(h.frames.size, 1)

    h.pump(720)
    assert.equal(container.textContent, '1k')
    assert.equal(h.frames.size, 0)
  } finally {
    h.dispose()
  }
})

test('a later reading snaps to its new value instead of replaying', () => {
  const h = harness()
  try {
    const container = h.render(createElement(RevealText, { value: 1000, active: true, duration: 720 }))
    h.pump(0)
    h.pump(720)
    assert.equal(container.textContent, '1k')
    assert.equal(h.frames.size, 0)

    const root = h.rootOf(container)
    h.rerender(root, createElement(RevealText, { value: 2000, active: true, duration: 720 }))
    assert.equal(container.textContent, '2k')
    assert.equal(h.frames.size, 0)
  } finally {
    h.dispose()
  }
})

test('reduced motion shows the settled value immediately', () => {
  const h = harness(true)
  try {
    const container = h.render(createElement(RevealText, { value: 1000, active: true, duration: 720 }))
    assert.equal(container.textContent, '1k')
    assert.equal(h.frames.size, 0)
  } finally {
    h.dispose()
  }
})

test('a waiting reading keeps its placeholder until it becomes active', () => {
  const h = harness()
  try {
    const container = h.render(createElement(RevealText, { value: 42, active: false, duration: 720 }))
    assert.equal(container.textContent, '—')
    assert.equal(h.frames.size, 0)

    const root = h.rootOf(container)
    h.rerender(root, createElement(RevealText, { value: 42, active: true, duration: 720 }))
    assert.equal(container.textContent, '0')
    assert.equal(h.frames.size, 1)

    h.pump(0)
    h.pump(720)
    assert.equal(container.textContent, '42')
    assert.equal(h.frames.size, 0)
  } finally {
    h.dispose()
  }
})

test('every reading shares one frame loop', () => {
  const h = harness()
  try {
    const container = h.render(createElement('div', null,
      createElement(RevealText, { value: 100, active: true, duration: 720 }),
      createElement(RevealText, { value: 200, active: true, duration: 720 }),
    ))
    assert.equal(h.frames.size, 1)

    h.pump(0)
    assert.equal(h.frames.size, 1)
    h.pump(360)
    const mid = [...container.querySelectorAll('span')].map(span => span.textContent)
    assert.deepEqual(mid, ['88', '175'])
    assert.equal(h.frames.size, 1)

    h.pump(720)
    const settled = [...container.querySelectorAll('span')].map(span => span.textContent)
    assert.deepEqual(settled, ['100', '200'])
    assert.equal(h.frames.size, 0)
  } finally {
    h.dispose()
  }
})

test('the card counts every visible reading in on its first snapshot', () => {
  const h = harness()
  try {
    const container = h.render(createElement(UsageHeatmap, {
      snapshot: snapshotOf(1000),
      language: 'zh',
      now: NOON,
    }))
    assert.equal(container.querySelector('.dsc-usage-total-value')?.textContent, '0')
    assert.equal(container.querySelector('.dsc-usage-ring-value')?.textContent, '0%')

    h.pump(0)
    h.pump(800)
    assert.equal(container.querySelector('.dsc-usage-total-value')?.textContent, '1k')
    assert.equal(container.querySelector('.dsc-usage-ring-value')?.textContent, '100%')
    assert.equal(h.frames.size, 0)
  } finally {
    h.dispose()
  }
})
