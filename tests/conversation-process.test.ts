import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { conversationProcessFeature } from '../src/client/features/conversation-process/mount.ts'
import {
  SUMMARY_ATTRIBUTE,
  SUMMARY_FIT_ATTRIBUTE,
  SUMMARY_WORDS_ATTRIBUTE,
  WORDS_ATTRIBUTE,
} from '../src/client/features/conversation-process/process-flat.ts'
import conversationCss from '../src/client/features/conversation/conversation.css'
import processFlatCss from '../src/client/features/conversation-process/process-flat.css'

/**
 * The adapter reads `MutationObserver` and `Element` as globals — exactly as it
 * does in the renderer. Node has neither, so a test lends the document's own
 * globals for its duration.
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

interface PageOptions {
  /** The header still shimmers: the turn is running. */
  readonly running?: boolean
  /** The host's own expanded tier. */
  readonly detailed?: boolean
  /** Whether the round has an answer row outside the group. */
  readonly answer?: boolean
  /** Whether the host left the group open. */
  readonly expanded?: boolean
  /** A row the host keeps in the DOM but hides; it is not work. */
  readonly hiddenRow?: boolean
  /** Omit the turn key, as a transcript outside a turn slot does. */
  readonly untagged?: boolean
}

/** A turn with one process group: a thought, the note, a tool call, and an answer. */
function page(options: PageOptions = {}): string {
  const {
    running = false,
    detailed = false,
    answer = true,
    expanded = true,
    hiddenRow = false,
    untagged = false,
  } = options
  const turn = untagged ? '' : ' data-chat-turn="t1"'
  return `<!doctype html><html><head></head><body>
  <main data-slot="main.conversation">
    <section>
      <div${turn}>
        <div data-step-process${turn}${detailed ? ' data-group-expanded-mode="detailed"' : ''}>
          <div><button data-process-activity aria-expanded="${expanded}">
            <span aria-hidden="true"><svg></svg></span>
            <span data-dsc-test-words${running ? ' data-shimmer' : ''}>ran a command, read files, updated the plan and more</span>
          </button></div>
          <div data-step-process-body>
            <div data-step-process-content>
              <div data-chat-flow-kind="assistant-step" data-chat-group-part="reasoning"></div>
              <div data-chat-flow-kind="assistant-step" data-chat-group-part="response"></div>
              <div data-chat-flow-kind="tool-call"></div>
              ${hiddenRow ? '<div data-chat-flow-kind="tool-call" hidden></div>' : ''}
            </div>
          </div>
        </div>
      </div>
      ${answer ? `<div data-chat-flow-kind="assistant-step"${turn}>answer</div>` : ''}
    </section>
  </main>
</body></html>`
}

function createDocument(markup = page()) {
  return new JSDOM(markup, { url: 'http://localhost/' })
}

/**
 * The host's own disclosure: a click flips `aria-expanded`. Recording the count
 * is how a test tells "the theme clicked this" from "the host had it open".
 */
function simulateHost(document: Document): Map<Element, number> {
  const clicks = new Map<Element, number>()
  for (const button of document.querySelectorAll('[data-process-activity]')) {
    button.addEventListener('click', () => {
      clicks.set(button, (clicks.get(button) ?? 0) + 1)
      const open = button.getAttribute('aria-expanded') === 'true'
      button.setAttribute('aria-expanded', open ? 'false' : 'true')
    })
  }
  return clicks
}

function createHarness() {
  const disposers: (() => void)[] = []
  const failures: [string, unknown][] = []
  const logger: ThemeLogger = {
    error(message: string, error?: unknown) {
      failures.push([message, error])
    },
  }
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
    failures,
    dispose() {
      for (const disposer of disposers.splice(0).reverse()) disposer()
    },
  }
}

/** Let the observer's microtask batch and the adapter's own queue drain. */
function flush(): Promise<void> {
  return new Promise(resolve => { setTimeout(resolve, 0) })
}

function mount(document: Document, harness: ReturnType<typeof createHarness>) {
  return activateTheme(harness.ctx, {
    document,
    features: [conversationProcessFeature],
    host: {},
    logger: harness.logger,
  })
}

function header(document: Document): HTMLButtonElement {
  const button = document.querySelector<HTMLButtonElement>('[data-process-activity]')
  assert.ok(button)
  return button
}

test('a settled group folds on mount, and its header carries the counted sentence', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const button = header(document)
  const group = document.querySelector('[data-step-process]')
  assert.ok(group)

  const dispose = mount(document, harness)
  await flush()

  assert.equal(button.getAttribute('aria-expanded'), 'false')
  assert.equal(group.hasAttribute(SUMMARY_ATTRIBUTE), true)
  assert.equal(
    group.querySelector(`[${SUMMARY_WORDS_ATTRIBUTE}]`)?.textContent,
    '执行 1 次思考，输出 1 段文字，调用 1 次工具',
  )
  // The host's own wording is marked for the sheet to hide; the icon is not.
  assert.equal(document.querySelector('[data-dsc-test-words]')?.getAttribute(WORDS_ATTRIBUTE), '')
  assert.equal(document.querySelector('[aria-hidden="true"]')?.hasAttribute(WORDS_ATTRIBUTE), false)
  assert.ok(document.querySelector('style[data-dsc-process-flat]'))
  // The header stays on the page: it is the only control left for the rows.
  assert.ok(button.isConnected)

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a running group stays open and keeps the host wording', async () => {
  const dom = createDocument(page({ running: true }))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const button = header(document)
  const group = document.querySelector('[data-step-process]')
  assert.ok(group)

  const dispose = mount(document, harness)
  await flush()

  assert.equal(button.getAttribute('aria-expanded'), 'true')
  assert.equal(group.hasAttribute(SUMMARY_ATTRIBUTE), false)

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('an ungrouped run keeps its body open, and its header counts the work', async () => {
  const dom = createDocument(page({ detailed: true }))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const button = header(document)
  const group = document.querySelector('[data-step-process]')
  assert.ok(group)

  const dispose = mount(document, harness)
  await flush()

  // The host left this run ungrouped, so there is no fold to press: the body
  // stays as the host painted it, and only the header wording is replaced.
  assert.equal(button.getAttribute('aria-expanded'), 'true')
  assert.equal(clicks.get(button), undefined)
  assert.equal(group.hasAttribute(SUMMARY_ATTRIBUTE), true)
  assert.equal(
    group.querySelector(`[${SUMMARY_WORDS_ATTRIBUTE}]`)?.textContent,
    '执行 1 次思考，输出 1 段文字，调用 1 次工具',
  )
  assert.equal(document.querySelector('[data-dsc-test-words]')?.getAttribute(WORDS_ATTRIBUTE), '')

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a settled round folds even without an answer, and its header keeps the count', async () => {
  const dom = createDocument(page({ answer: false, expanded: false }))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const button = header(document)
  const group = document.querySelector('[data-step-process]')
  assert.ok(group)

  const dispose = mount(document, harness)
  await flush()

  // The counted header is the work's sign; leaving the body open would make
  // every panel drag re-lay-out the whole group (ADR 0037).
  assert.equal(button.getAttribute('aria-expanded'), 'false')
  assert.equal(group.hasAttribute(SUMMARY_ATTRIBUTE), true)
  assert.equal(
    group.querySelector(`[${SUMMARY_WORDS_ATTRIBUTE}]`)?.textContent,
    '执行 1 次思考，输出 1 段文字，调用 1 次工具',
  )

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a running round without an answer still stays open for its live words', async () => {
  const dom = createDocument(page({ running: true, answer: false, expanded: false }))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const button = header(document)
  const group = document.querySelector('[data-step-process]')
  assert.ok(group)

  const dispose = mount(document, harness)
  await flush()

  assert.equal(button.getAttribute('aria-expanded'), 'true')
  assert.equal(group.hasAttribute(SUMMARY_ATTRIBUTE), false)

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a reader who opens the folded group keeps it open for that stretch', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const button = header(document)
  const group = document.querySelector('[data-step-process]')
  assert.ok(group)

  const dispose = mount(document, harness)
  await flush()
  assert.equal(button.getAttribute('aria-expanded'), 'false')

  button.click()
  await flush()
  assert.equal(button.getAttribute('aria-expanded'), 'true')
  // Opening the rows does not swap the header back to the host's wording.
  assert.equal(group.hasAttribute(SUMMARY_ATTRIBUTE), true)

  // A later flow row re-reads the transcript, and the reader's choice holds.
  const row = document.createElement('div')
  row.setAttribute('data-chat-flow-kind', 'turn-process')
  document.body.append(row)
  await flush()
  assert.equal(button.getAttribute('aria-expanded'), 'true')

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('the running phase is a fresh stretch: the reader choice does not carry into it', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const button = header(document)
  assert.ok(button)

  const dispose = mount(document, harness)
  await flush()
  assert.equal(button.getAttribute('aria-expanded'), 'false')

  // The next run reuses the group and marks the header as running again.
  button.querySelector('[data-dsc-test-words]')?.setAttribute('data-shimmer', '')
  await flush()
  assert.equal(button.getAttribute('aria-expanded'), 'true')

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('dispose gives the host its disclosures back and takes the sentence with it', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const button = header(document)
  const group = document.querySelector('[data-step-process]')
  assert.ok(group)

  const dispose = mount(document, harness)
  await flush()
  assert.equal(button.getAttribute('aria-expanded'), 'false')

  dispose()
  harness.dispose()

  assert.equal(button.getAttribute('aria-expanded'), 'true')
  assert.equal(group.hasAttribute(SUMMARY_ATTRIBUTE), false)
  assert.equal(group.querySelector(`[${SUMMARY_WORDS_ATTRIBUTE}]`), null)
  assert.equal(document.querySelector('style[data-dsc-process-flat]'), null)

  // The adapter released its observer: a later fold stays folded.
  button.setAttribute('aria-expanded', 'false')
  await flush()
  assert.equal(button.getAttribute('aria-expanded'), 'false')

  restore()
  assert.deepEqual(harness.failures, [])
})

test('the sheet moves the 8px gap, pins one overflow axis and leaves the cap alone', () => {
  const dom = createDocument()
  const harness = createHarness()
  const document = dom.window.document

  const dispose = mount(document, harness)
  const css = document.querySelector('style[data-dsc-process-flat]')?.textContent ?? ''

  assert.ok(css.includes('[data-step-process]:not([data-group-expanded-mode]) > div > button[data-process-activity][aria-expanded="true"]'))
  assert.ok(css.includes('padding-bottom: 0'))
  assert.ok(css.includes('[data-step-process]:not([data-group-expanded-mode]) > [data-step-process-body]:not([hidden])'))
  assert.ok(css.includes('margin-top: 8px'))
  assert.ok(css.includes('overflow-x: hidden'))
  assert.ok(css.includes('[data-dsc-process-words]'))
  // The host owns the height limit; this sheet must not restate it.
  assert.equal(css.includes('max-height:'), false)
  // Every geometry rule steps around the detailed tier the host asked for.
  const rules = css.split('}').filter(rule => rule.includes('data-step-process-body'))
  assert.ok(rules.length > 0)
  for (const rule of rules) assert.ok(rule.includes(':not([data-group-expanded-mode])'))

  dispose()
  harness.dispose()
})

test('a hidden row is not counted as work', async () => {
  const dom = createDocument(page({ hiddenRow: true }))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const group = document.querySelector('[data-step-process]')
  assert.ok(group)

  const dispose = mount(document, harness)
  await flush()

  assert.equal(
    group.querySelector(`[${SUMMARY_WORDS_ATTRIBUTE}]`)?.textContent,
    '执行 1 次思考，输出 1 段文字，调用 1 次工具',
  )

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a narrow header falls back to the compact figures', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const button = header(document)
  const group = document.querySelector('[data-step-process]')
  assert.ok(group)

  // A document with a layout: 120px of header, and the full sentence needs 400.
  Object.defineProperty(button, 'clientWidth', { configurable: true, value: 120 })
  const original = dom.window.Element.prototype.getBoundingClientRect
  dom.window.Element.prototype.getBoundingClientRect = function measure(this: Element) {
    const width = this.hasAttribute(SUMMARY_FIT_ATTRIBUTE) ? 400 : 0
    return { width, height: 0, top: 0, left: 0, right: width, bottom: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect
  }

  const dispose = mount(document, harness)
  await flush()

  assert.equal(
    group.querySelector(`[${SUMMARY_WORDS_ATTRIBUTE}]`)?.textContent,
    '思考×1 · 输出×1 · 工具×1',
  )
  assert.equal(group.querySelector(`[${SUMMARY_FIT_ATTRIBUTE}]`), null)

  dom.window.Element.prototype.getBoundingClientRect = original
  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a phase change clears the reader choice, so the next settle decides again', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const button = header(document)
  const group = document.querySelector('[data-step-process]')
  assert.ok(group)

  const dispose = mount(document, harness)
  await flush()
  assert.equal(button.getAttribute('aria-expanded'), 'false')

  // The reader opens the folded group: that choice belongs to the settled phase.
  button.click()
  await flush()
  assert.equal(button.getAttribute('aria-expanded'), 'true')

  // A new run reuses the group; the phase change drops the choice.
  const words = document.querySelector('[data-dsc-test-words]')
  words?.setAttribute('data-shimmer', '')
  await flush()
  assert.equal(button.getAttribute('aria-expanded'), 'true')

  // Settled again: with the choice gone, the adapter folds again.
  words?.removeAttribute('data-shimmer')
  await flush()
  assert.equal(button.getAttribute('aria-expanded'), 'false')

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a host that does not move on a click is not clicked again in the same phase', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const button = header(document)
  let clicks = 0
  button.addEventListener('click', () => {
    clicks += 1
  })

  const dispose = mount(document, harness)
  await flush()
  assert.equal(clicks, 1)

  // Another re-read arrives; the button still reads as open, so no second click.
  for (let index = 0; index < 3; index += 1) {
    const row = document.createElement('div')
    row.setAttribute('data-chat-flow-kind', 'turn-process')
    document.body.append(row)
    await flush()
  }
  assert.equal(clicks, 1)

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('without the feature, the host keeps its own folded presentation', () => {
  const dom = createDocument()
  const harness = createHarness()
  const document = dom.window.document

  const dispose = activateTheme(harness.ctx, {
    document,
    features: [],
    host: {},
    logger: harness.logger,
  })

  assert.equal(document.querySelector('style[data-dsc-process-flat]'), null)
  assert.equal(document.querySelector(`[${SUMMARY_ATTRIBUTE}]`), null)
  assert.equal(header(document).getAttribute('aria-expanded'), 'true')
  dispose()
  harness.dispose()
})

test('the note shares the answer prose, with no selector of its own', () => {
  // The note is an assistant step row; the answer prose is keyed on the host's
  // markdown root, so both hit the same paragraph rule and the same line-height.
  assert.ok(conversationCss.includes('.gKv1-q_root'))
  assert.ok(conversationCss.includes('li > p'))
  assert.equal(conversationCss.includes('data-chat-group-part'), false)
  assert.equal(processFlatCss.includes('data-chat-group-part'), false)
  assert.equal(processFlatCss.includes('assistant-step'), false)
})

test('a document without a browsing context still gets the sheet', () => {
  const dom = createDocument()
  const harness = createHarness()
  const document = dom.window.document
  const button = header(document)
  const group = document.querySelector('[data-step-process]')
  assert.ok(group)

  const dispose = mount(document, harness)

  assert.ok(document.querySelector('style[data-dsc-process-flat]'))
  assert.equal(button.getAttribute('aria-expanded'), 'true')
  // Without the ambient observer API the adapters never mount, so the group is
  // the host's: no sentence, and no click either.
  assert.equal(group.hasAttribute(SUMMARY_ATTRIBUTE), false)
  dispose()
  harness.dispose()
})
