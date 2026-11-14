import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { ANCHOR } from '../src/client/compat/host-dom.ts'
import { conversationProcessFeature } from '../src/client/features/conversation-process/mount.ts'
import { mountReasoningFold } from '../src/client/features/conversation-process/reasoning-fold.ts'
import { createProcessObserver } from '../src/client/features/conversation-process/observer.ts'
import conversationCss from '../src/client/features/conversation/conversation.css'
import processFlatCss from '../src/client/features/conversation-process/process-flat.css'
import reasoningWindowCss from '../src/client/features/conversation-process/reasoning-window.css'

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
  readonly control?: 'div' | 'button' | 'none'
  readonly disabled?: boolean
}

function thinkingRow(index: number, options: RowOptions = {}): string {
  const {
    state = 'running',
    expanded = false,
    control = 'div',
    disabled = false,
  } = options
  const stateAttribute = state === '' ? '' : ` data-state="${state}"`
  const expandedAttribute = expanded ? ' data-expanded' : ''
  const row = (body: string) =>
    `<div data-chat-flow-kind="assistant-step" data-chat-group-part="reasoning" data-chat-turn="t1">
      <div data-variant="think"${stateAttribute}${expandedAttribute} data-test-think="${index}">
        ${body}
        <div data-disclosure-header></div>
        <div data-disclosure-body>detail ${index}</div>
      </div>
    </div>`
  if (control === 'none') return row('')
  if (control === 'button') {
    return row(`<button data-disclosure-row type="button" aria-expanded="${expanded}"${disabled ? ' disabled' : ''}>Thought</button>`)
  }
  return row(`<div data-disclosure-row role="button" tabindex="0" aria-expanded="${expanded}">Thought</div>`)
}

function page(rows: readonly string[]): string {
  return `<!doctype html><html><head></head><body>
    <main data-conversation-region="chat">${rows.join('')}</main>
  </body></html>`
}

function createDocument(markup = page([thinkingRow(0)])): JSDOM {
  return new JSDOM(markup, { url: 'http://localhost/' })
}

function createHarness() {
  const failures: unknown[] = []
  const logger: ThemeLogger = {
    error(_message: string, error?: unknown) {
      failures.push(error)
    },
  }
  const ctx: ThemeHostContext = {
    effect(run) {
      return run()
    },
    logger,
  }
  return { ctx, logger, failures }
}

function flush(): Promise<void> {
  return new Promise(resolve => { setTimeout(resolve, 0) })
}

function rowOf(document: Document, index = 0): HTMLElement {
  const row = document.querySelector<HTMLElement>(`[data-test-think="${index}"]`)
  assert.ok(row)
  return row
}

function controlOf(row: HTMLElement): HTMLElement {
  const control = row.querySelector<HTMLElement>('[data-disclosure-row]')
  assert.ok(control)
  return control
}

/** The host owns the disclosure: a click flips `data-expanded` and records itself. */
function simulateHost(document: Document, options: { focusControl?: boolean } = {}): Map<Element, number> {
  const clicks = new Map<Element, number>()
  for (const control of document.querySelectorAll<HTMLElement>('[data-disclosure-row]')) {
    control.addEventListener('click', () => {
      const row = control.closest<HTMLElement>('[data-variant="think"]')
      if (row === null) return
      clicks.set(row, (clicks.get(row) ?? 0) + 1)
      const open = row.hasAttribute('data-expanded')
      if (open) row.removeAttribute('data-expanded')
      else row.setAttribute('data-expanded', '')
      control.setAttribute('aria-expanded', String(!open))
      if (options.focusControl === true) control.focus()
    })
  }
  return clicks
}

function mountFeature(document: Document, harness: ReturnType<typeof createHarness>, features: readonly typeof conversationProcessFeature[] = [conversationProcessFeature]) {
  return activateTheme(harness.ctx, { document, features, host: {}, logger: harness.logger })
}

function mountRows(document: Document, harness: ReturnType<typeof createHarness>) {
  const report = (error: unknown) => harness.failures.push(error)
  const observer = createProcessObserver(document, report)
  if (observer === null) throw new Error('observer unavailable')
  const dispose = mountReasoningFold(document, report, observer)
  return () => {
    dispose()
    observer.dispose()
  }
}

test('a running thought opens once and does not keep clicking', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()

  assert.equal(row.hasAttribute('data-expanded'), true)
  assert.equal(clicks.get(row), 1)
  await flush()
  assert.equal(clicks.get(row), 1)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a reader who closes a running thought keeps it closed for that phase', async () => {
  const dom = createDocument(page([thinkingRow(0, { expanded: true })]))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)
  const control = controlOf(row)

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(clicks.get(row), undefined)

  control.click()
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.equal(clicks.get(row), 1)

  // The observer sees data-expanded change; the reader's choice wins.
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.equal(clicks.get(row), 1)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('clicking or selecting text in the row body is not a disclosure choice', async () => {
  const dom = createDocument(page([thinkingRow(0, { expanded: true })]))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)
  assert.equal(clicks.get(row), undefined)

  const body = row.querySelector('[data-disclosure-body]')
  assert.ok(body)
  body.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  row.removeAttribute('data-expanded')
  controlOf(row).setAttribute('aria-expanded', 'false')
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)
  assert.equal(clicks.get(row), 1)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a non-activation key on the disclosure is not a reader choice', async () => {
  const dom = createDocument(page([thinkingRow(0, { expanded: true })]))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)
  assert.equal(clicks.get(row), undefined)

  controlOf(row).dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
  row.removeAttribute('data-expanded')
  controlOf(row).setAttribute('aria-expanded', 'false')
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)
  assert.equal(clicks.get(row), 1)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('Enter on the disclosure is an explicit reader choice', async () => {
  const dom = createDocument(page([thinkingRow(0, { expanded: true })]))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)
  const control = controlOf(row)

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(clicks.get(row), undefined)

  control.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  row.removeAttribute('data-expanded')
  control.setAttribute('aria-expanded', 'false')
  await flush()
  row.setAttribute('data-state', 'ok')
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.equal(clicks.get(row), undefined)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('focus returns to the element the reader was using', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  document.body.insertAdjacentHTML('beforeend', '<input id="caret" />')
  const caret = document.querySelector<HTMLInputElement>('#caret')
  assert.ok(caret)
  caret.focus()
  simulateHost(document, { focusControl: true })
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()

  assert.equal(row.hasAttribute('data-expanded'), true)
  assert.equal(document.activeElement, caret)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('an input-method composition pauses the press until it ends', async () => {
  const dom = createDocument(page([thinkingRow(0, { state: 'ok' })]))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), false)

  document.dispatchEvent(new dom.window.Event('compositionstart', { bubbles: true }))
  row.setAttribute('data-state', 'running')
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.equal(clicks.get(row), undefined)

  document.dispatchEvent(new dom.window.Event('compositionend', { bubbles: true }))
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)
  assert.equal(clicks.get(row), 1)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('one broken thought does not stop the next one', async () => {
  const dom = createDocument(page([thinkingRow(0), thinkingRow(1)]))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const broken = controlOf(rowOf(document, 0))
  Object.defineProperty(broken, 'click', {
    value() { throw new Error('host refused') },
  })

  const dispose = mountRows(document, harness)
  await flush()

  assert.equal(rowOf(document, 0).hasAttribute('data-expanded'), false)
  assert.equal(rowOf(document, 1).hasAttribute('data-expanded'), true)
  assert.equal(harness.failures.length, 1)

  dispose()
  restore()
})

test('a settled thought closes once, and a reader can reopen it', async () => {
  const dom = createDocument(page([thinkingRow(0, { expanded: true })]))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(clicks.get(row), undefined)

  row.setAttribute('data-state', 'ok')
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.equal(clicks.get(row), 1)
  await flush()
  assert.equal(clicks.get(row), 1)

  controlOf(row).click()
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)
  assert.equal(clicks.get(row), 2)
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('any non-running state closes the row', async () => {
  const dom = createDocument(page([thinkingRow(0, { expanded: true })]))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(clicks.get(row), undefined)

  row.setAttribute('data-state', 'error')
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.equal(clicks.get(row), 1)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('an unrecognized host state leaves the row untouched', async () => {
  const dom = createDocument(page([thinkingRow(0, { expanded: true })]))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(clicks.get(row), undefined)

  row.setAttribute('data-state', 'paused')
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)
  assert.equal(clicks.get(row), undefined)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a reader who closed a running thought is not reopened when it settles', async () => {
  const dom = createDocument(page([thinkingRow(0, { expanded: true })]))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()
  controlOf(row).click()
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), false)

  row.setAttribute('data-state', 'ok')
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.equal(clicks.get(row), 1)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a reused row opens in its next running stretch', async () => {
  const dom = createDocument(page([thinkingRow(0, { expanded: true })]))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()

  row.setAttribute('data-state', 'ok')
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), false)

  row.setAttribute('data-state', 'running')
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)
  assert.equal(clicks.get(row), 2)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('teardown restores only the state this adapter left in place', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)

  dispose()
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.equal(clicks.get(row), 2)

  restore()
  assert.deepEqual(harness.failures, [])
})

test('teardown leaves a reader change alone', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)

  controlOf(row).click()
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.equal(clicks.get(row), 2)

  dispose()
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.equal(clicks.get(row), 2)

  restore()
  assert.deepEqual(harness.failures, [])
})

test('a reader who changes the row and changes it back still owns it', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)

  controlOf(row).click()
  await flush()
  controlOf(row).click()
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)
  assert.equal(clicks.get(row), 3)

  dispose()
  // The adapter opened it once, but the reader has since changed it twice.
  assert.equal(row.hasAttribute('data-expanded'), true)
  assert.equal(clicks.get(row), 3)

  restore()
  assert.deepEqual(harness.failures, [])
})

test('a row opened while running and closed when settled needs no teardown press', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const row = rowOf(document)

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), true)

  row.setAttribute('data-state', 'ok')
  await flush()
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.equal(clicks.get(row), 2)

  dispose()
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.equal(clicks.get(row), 2)

  restore()
  assert.deepEqual(harness.failures, [])
})

test('disconnected, empty and disabled rows are skipped without a report', async () => {
  const connected = createDocument(page([
    thinkingRow(0, { state: '', expanded: false }),
    thinkingRow(1, { control: 'none' }),
    thinkingRow(2, { control: 'button', disabled: true }),
  ]))
  const restore = useDomGlobals(connected)
  const harness = createHarness()
  const document = connected.window.document

  const dispose = mountRows(document, harness)
  await flush()
  assert.equal(rowOf(document, 0).hasAttribute('data-expanded'), false)
  assert.equal(rowOf(document, 1).hasAttribute('data-expanded'), false)
  assert.equal(rowOf(document, 2).hasAttribute('data-expanded'), false)

  const detached = thinkingRow(3)
  const template = new JSDOM(`<!doctype html><html><body>${detached}</body></html>`).window.document
  const row = template.querySelector<HTMLElement>('[data-test-think="3"]')
  assert.ok(row)
  row.setAttribute('data-state', 'running')
  assert.equal(row.isConnected, true)
  row.remove()
  assert.equal(row.isConnected, false)

  dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('the feature opens one transcript observer', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const view = dom.window as unknown as { MutationObserver: typeof MutationObserver }
  const original = view.MutationObserver
  let constructed = 0
  let live = 0
  class Counting extends original {
    private disconnected = false
    constructor(callback: MutationCallback) {
      super(callback)
      constructed += 1
      live += 1
    }
    disconnect() {
      if (this.disconnected) return
      this.disconnected = true
      live -= 1
      super.disconnect()
    }
  }
  view.MutationObserver = Counting

  const dispose = mountFeature(document, harness)
  await flush()
  assert.equal(constructed, 1)
  assert.equal(live, 1)

  dispose()
  await flush()
  assert.equal(live, 0)
  view.MutationObserver = original
  restore()
  assert.deepEqual(harness.failures, [])
})

test('without an observer the feature installs only its sheet', () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const row = rowOf(document)
  const scope = globalThis as unknown as Record<string, unknown>
  const saved = scope.MutationObserver
  delete scope.MutationObserver

  const dispose = mountFeature(document, harness)
  assert.ok(document.querySelector('style[data-dsc-process-flat]'))
  assert.equal(row.hasAttribute('data-expanded'), false)
  assert.deepEqual(harness.failures, [])

  dispose()
  scope.MutationObserver = saved
  restore()
})

test('the feature sheet and adapter disappear together and come back together', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const row = rowOf(document)
  simulateHost(document)

  const first = mountFeature(document, harness)
  await flush()
  assert.ok(document.querySelector('style[data-dsc-process-flat]'))
  assert.equal(row.hasAttribute('data-expanded'), true)

  first()
  assert.equal(document.querySelector('style[data-dsc-process-flat]'), null)
  assert.equal(row.hasAttribute('data-expanded'), false)

  const second = mountFeature(document, harness, [])
  assert.equal(document.querySelector('style[data-dsc-process-flat]'), null)
  assert.equal(row.hasAttribute('data-expanded'), false)
  second()

  const third = mountFeature(document, harness)
  await flush()
  assert.ok(document.querySelector('style[data-dsc-process-flat]'))
  assert.equal(row.hasAttribute('data-expanded'), true)
  third()

  restore()
  assert.deepEqual(harness.failures, [])
})

test('the thinking body is flat and the host scroll cap stays', () => {
  assert.match(processFlatCss, /\[data-variant="think"\] \[data-disclosure-header\] \+ div/)
  for (const rule of [
    /border:\s*0 !important/,
    /border-radius:\s*0 !important/,
    /background:\s*transparent !important/,
    /box-shadow:\s*none !important/,
    /padding:\s*4px 0 4px calc\(22px \+ var\(--dsh-content-font-delta, 0px\)\) !important/,
  ]) {
    assert.match(processFlatCss, rule)
  }
  assert.match(reasoningWindowCss, /max-height:\s*var\(--dsc-reason-window,\s*400px\)/u)
  assert.match(reasoningWindowCss, /overflow:\s*hidden/u)
  assert.match(reasoningWindowCss, /mask-image:/u)
})

test('the theme never frames an assistant message', () => {
  const blocks = conversationCss.split('}').filter(block => block.includes('[data-chat-flow-kind="assistant-step"]'))
  for (const block of blocks) {
    assert.doesNotMatch(block, /(?:^|;)\s*border(?:-radius|-width|-style|-color)?\s*:/)
    assert.doesNotMatch(block, /(?:^|;)\s*background(?:-color)?\s*:/)
  }
  // The host marks user content with this attribute too; the ported rule is
  // scoped to the user bubble, so it must not become a generic message frame.
  for (const block of conversationCss.split('}').filter(candidate => candidate.includes('[data-message-bubble]'))) {
    assert.match(block, /:is\(\.IzP3Va_bubble, \[data-message-bubble\]\)/)
  }
})

test('the old expander has no new import', () => {
  for (const file of ['conversation-process/mount.ts', 'conversation/mount.ts']) {
    const source = readFileSync(new URL(`../src/client/features/${file}`, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /from\s+['"][^'"]*(?:process-expanded|compat\/conversation-process)[^'"]*['"]/)
  }
})

test('the host contract names the thinking row and its control', () => {
  assert.equal(ANCHOR.thinkRow, '[data-variant="think"]')
  assert.equal(ANCHOR.thinkRowControl, '[data-disclosure-row], [role="button"], button')
})
