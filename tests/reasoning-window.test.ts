import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createProcessObserver } from '../src/client/features/conversation-process/observer.ts'
import {
  mountReasoningWindow,
  REASON_CAPPED,
  REASON_TEXT,
  REASON_WINDOW,
} from '../src/client/features/conversation-process/reasoning-window.ts'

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

interface RowOptions {
  readonly state?: string
  readonly expanded?: boolean
}

function thinkingRow(index: number, options: RowOptions = {}): string {
  const { state = 'running', expanded = true } = options
  const stateAttribute = state === '' ? '' : ` data-state="${state}"`
  const expandedAttribute = expanded ? ' data-expanded' : ''
  return `<div data-chat-flow-kind="assistant-step" data-chat-group-part="reasoning" data-chat-turn="t1">
    <div data-variant="think"${stateAttribute}${expandedAttribute} data-test-think="${index}">
      <div data-disclosure-row role="button" tabindex="0" aria-expanded="${expanded}">Thought</div>
      <div data-disclosure-body data-test-body="${index}"><div data-markdown-variant>step</div></div>
    </div>
  </div>`
}

function page(rows: readonly string[]): string {
  return `<!doctype html><html><head></head><body>
    <main data-conversation-region="chat">${rows.join('')}</main>
  </body></html>`
}

function createDocument(markup = page([thinkingRow(0)])): JSDOM {
  return new JSDOM(markup, { url: 'http://localhost/' })
}

/** jsdom has no layout: stand in the measured height and the resulting scroll. */
function measure(body: HTMLElement, height: number): { top(): number; grow(to: number): void } {
  let measured = height
  let top = 0
  Object.defineProperty(body, 'scrollHeight', { configurable: true, get: () => measured })
  Object.defineProperty(body, 'scrollTop', {
    configurable: true,
    get: () => top,
    set: (next: number) => { top = next },
  })
  return { top: () => top, grow: (to: number) => { measured = to } }
}

function mountWindow(document: Document, report: (error: unknown) => void) {
  const observer = createProcessObserver(document, report)
  if (observer === null) throw new Error('observer unavailable')
  const dispose = mountReasoningWindow(document, report, observer)
  return () => {
    dispose()
    observer.dispose()
  }
}

function rowOf(document: Document, index = 0): HTMLElement {
  const row = document.querySelector<HTMLElement>(`[data-test-think="${index}"]`)
  assert.ok(row)
  return row
}

function bodyOf(document: Document, index = 0): HTMLElement {
  const body = document.querySelector<HTMLElement>(`[data-test-body="${index}"]`)
  assert.ok(body)
  return body
}

function flush(): Promise<void> {
  return new Promise(resolve => { setTimeout(resolve, 0) })
}

test('a tall running thought is capped at the reference window and follows its end', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  const row = rowOf(document)
  const body = bodyOf(document)
  const scroll = measure(body, 900)

  const failures: unknown[] = []
  const dispose = mountWindow(document, error => failures.push(error))
  await flush()

  assert.equal(row.hasAttribute(REASON_WINDOW), true)
  assert.equal(row.hasAttribute(REASON_CAPPED), true)
  assert.equal(body.hasAttribute(REASON_TEXT), true)
  assert.equal(body.style.getPropertyValue('--dsc-reason-window'), '400px')
  assert.equal(scroll.top(), 500)

  dispose()
  restore()
  assert.deepEqual(failures, [])
})

test('a thought that fits the window is left with the host layout', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  const row = rowOf(document)
  measure(bodyOf(document), 300)

  const dispose = mountWindow(document, () => {})
  await flush()

  assert.equal(row.hasAttribute(REASON_WINDOW), false)
  assert.equal(bodyOf(document).hasAttribute(REASON_TEXT), false)

  dispose()
  restore()
})

test('a settled thought returns its body', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  const row = rowOf(document)
  const body = bodyOf(document)
  measure(body, 900)

  const dispose = mountWindow(document, () => {})
  await flush()
  assert.equal(row.hasAttribute(REASON_WINDOW), true)

  row.setAttribute('data-state', 'ok')
  await flush()
  await flush()

  assert.equal(row.hasAttribute(REASON_WINDOW), false)
  assert.equal(body.hasAttribute(REASON_TEXT), false)
  assert.equal(body.style.getPropertyValue('--dsc-reason-window'), '')

  dispose()
  restore()
})

test('closing the row by hand returns its body', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  const row = rowOf(document)
  measure(bodyOf(document), 900)

  const dispose = mountWindow(document, () => {})
  await flush()

  row.removeAttribute('data-expanded')
  await flush()
  await flush()
  assert.equal(row.hasAttribute(REASON_WINDOW), false)

  dispose()
  restore()
})

test('a body the host already scrolls keeps its own window', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  const row = rowOf(document)
  const body = bodyOf(document)
  body.style.overflowY = 'auto'
  measure(body, 900)

  const dispose = mountWindow(document, () => {})
  await flush()

  assert.equal(row.hasAttribute(REASON_WINDOW), false)

  dispose()
  restore()
})

test('teardown hands every body back', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  const row = rowOf(document)
  const body = bodyOf(document)
  measure(body, 900)

  const dispose = mountWindow(document, () => {})
  await flush()
  assert.equal(row.hasAttribute(REASON_WINDOW), true)

  dispose()
  assert.equal(row.hasAttribute(REASON_WINDOW), false)
  assert.equal(body.hasAttribute(REASON_TEXT), false)
  restore()
})

test('text that grows without a row attribute keeps the window at its end', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  const body = bodyOf(document)
  const scroll = measure(body, 900)

  const dispose = mountWindow(document, () => {})
  await flush()
  assert.equal(scroll.top(), 500)

  scroll.grow(1100)
  body.append(document.createTextNode('more'))
  await flush()
  await flush()

  assert.equal(scroll.top(), 700)

  dispose()
  restore()
})

test('a later running row gets its own window', async () => {
  const dom = createDocument(page([]))
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  const host = document.querySelector('main')
  assert.ok(host)

  const dispose = mountWindow(document, () => {})
  await flush()

  host.insertAdjacentHTML('beforeend', thinkingRow(1))
  const row = rowOf(document, 1)
  measure(bodyOf(document, 1), 900)
  await flush()
  await flush()

  assert.equal(row.hasAttribute(REASON_WINDOW), true)

  dispose()
  restore()
})
