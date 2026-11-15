import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { mountToolRowOpen, toolPhaseOf } from '../src/client/features/tool-calls/row-open.ts'

/**
 * The adapter is renderer code: it reads `MutationObserver` and `Element` as
 * globals. Node has neither, so a test lends the document its own for its
 * duration.
 */
function useDomGlobals(dom: JSDOM): () => void {
  const scope = globalThis as unknown as Record<string, unknown>
  const names = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node'] as const
  const saved = names.map(name => [name, scope[name]] as const)
  scope.window = dom.window
  scope.document = dom.window.document
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.HTMLElement = dom.window.HTMLElement
  scope.Node = dom.window.Node
  return () => {
    for (const [name, value] of saved) {
      if (value === undefined) delete scope[name]
      else scope[name] = value
    }
  }
}

/** Let the observer's microtask batch and the adapter's own queue drain. */
function flush(): Promise<void> {
  return new Promise(resolve => { setTimeout(resolve, 0) })
}

const FLOW = `<!doctype html><html lang="zh-CN"><head></head><body data-dsh-deepclaude></body></html>`

/**
 * One host tool row. The host owns the disclosure: pressing its control toggles
 * `aria-expanded` here the way the renderer would, and the adapter is expected
 * to press it rather than to write the attribute itself.
 */
function setup(attributes: Record<string, string>): {
  dom: JSDOM
  row: Element
  control: HTMLElement
  dispose(): void
} {
  const dom = new JSDOM(FLOW, { url: 'http://localhost/' })
  const document = dom.window.document
  const row = document.createElement('div')
  row.setAttribute('data-chat-flow-kind', 'tool-call')
  for (const [name, value] of Object.entries(attributes)) row.setAttribute(name, value)
  const control = document.createElement('div')
  control.setAttribute('data-disclosure-row', '')
  control.setAttribute('aria-expanded', 'false')
  control.textContent = 'bash'
  const body = document.createElement('div')
  body.textContent = 'ls'
  row.append(control, body)
  document.body.append(row)
  control.addEventListener('click', () => {
    control.setAttribute('aria-expanded', control.getAttribute('aria-expanded') === 'true' ? 'false' : 'true')
  })

  const restore = useDomGlobals(dom)
  const dispose = mountToolRowOpen(document, error => { throw error })
  return {
    dom,
    row,
    control,
    dispose() {
      dispose()
      restore()
      dom.window.close()
    },
  }
}

test('a tool row opens while it runs and closes when it settles', async () => {
  const { row, control, dispose } = setup({ 'data-state': 'preparing' })
  try {
    await flush()
    assert.equal(control.getAttribute('aria-expanded'), 'true')

    row.setAttribute('data-state', 'running')
    await flush()
    assert.equal(control.getAttribute('aria-expanded'), 'true')

    row.setAttribute('data-state', 'ok')
    await flush()
    assert.equal(control.getAttribute('aria-expanded'), 'false')
  } finally {
    dispose()
  }
})

test('a client-side call opens on the cordis status the host publishes', async () => {
  const { row, control, dispose } = setup({ 'data-cordis-status': 'client-pending' })
  try {
    await flush()
    assert.equal(control.getAttribute('aria-expanded'), 'true')

    row.setAttribute('data-cordis-status', 'ok')
    await flush()
    assert.equal(control.getAttribute('aria-expanded'), 'false')
  } finally {
    dispose()
  }
})

test('the reader closes the row and it stays closed for that phase', async () => {
  const { row, control, dispose } = setup({ 'data-state': 'running' })
  try {
    await flush()
    assert.equal(control.getAttribute('aria-expanded'), 'true')

    control.click()
    assert.equal(control.getAttribute('aria-expanded'), 'false')
    // A transcript mutation during the same phase must not reopen it.
    row.append(row.ownerDocument.createElement('span'))
    await flush()
    assert.equal(control.getAttribute('aria-expanded'), 'false')

    // A new phase is a fresh stretch: the adapter may open again.
    row.setAttribute('data-state', 'preparing')
    await flush()
    assert.equal(control.getAttribute('aria-expanded'), 'true')
  } finally {
    dispose()
  }
})

test('a thinking row inside the flow is left alone', async () => {
  const { control, dispose } = setup({ 'data-state': 'running', 'data-variant': 'think' })
  try {
    await flush()
    assert.equal(control.getAttribute('aria-expanded'), 'false')
  } finally {
    dispose()
  }
})

test('dispose closes the row it opened', async () => {
  const { control, dispose } = setup({ 'data-state': 'running' })
  await flush()
  assert.equal(control.getAttribute('aria-expanded'), 'true')
  dispose()
  assert.equal(control.getAttribute('aria-expanded'), 'false')
})

test('dispose leaves a row the reader changed in the reader\'s state', async () => {
  const { control, dispose } = setup({ 'data-state': 'running' })
  await flush()
  assert.equal(control.getAttribute('aria-expanded'), 'true')
  control.click()
  assert.equal(control.getAttribute('aria-expanded'), 'false')
  dispose()
  assert.equal(control.getAttribute('aria-expanded'), 'false')
})

test('a row that publishes no phase is never pressed', async () => {
  const { control, dispose } = setup({})
  try {
    await flush()
    assert.equal(control.getAttribute('aria-expanded'), 'false')
  } finally {
    dispose()
  }
})

test('the phase reads the host hooks, and only those', () => {
  const dom = new JSDOM(FLOW)
  const document = dom.window.document
  const row = document.createElement('div')
  assert.equal(toolPhaseOf(row), null)
  row.setAttribute('data-state', 'preparing')
  assert.equal(toolPhaseOf(row), 'preparing')
  row.setAttribute('data-state', 'running')
  assert.equal(toolPhaseOf(row), 'running')
  row.setAttribute('data-state', 'ok')
  assert.equal(toolPhaseOf(row), 'settled')
  row.removeAttribute('data-state')
  row.setAttribute('data-cordis-status', 'client-pending')
  assert.equal(toolPhaseOf(row), 'pending')
  row.setAttribute('data-cordis-status', 'error')
  assert.equal(toolPhaseOf(row), 'settled')
  dom.window.close()
})
