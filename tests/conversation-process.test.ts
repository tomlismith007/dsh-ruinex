import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { conversationProcessFeature } from '../src/client/features/conversation-process/mount.ts'

/**
 * The ported adapter is verbatim reference code, so it reads `MutationObserver`
 * and `Element` as globals — exactly as it does in the renderer. Node has
 * neither, so a test lends the document's own globals for its duration.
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

const FIXTURE = `<!doctype html><html><head></head><body>
  <main data-slot="main.conversation">
    <section>
      <button data-turn-process aria-expanded="false">completed, took 24m51s</button>
      <div data-step-process>
        <div><button data-process-activity aria-expanded="false">ran a command, read files</button></div>
        <div data-step-process-body>steps</div>
      </div>
    </section>
  </main>
</body></html>`

function createDocument(markup = FIXTURE) {
  return new JSDOM(markup, { url: 'http://localhost/' })
}

/**
 * The host's own disclosure: a click flips `aria-expanded`. Recording the count
 * is how a test tells "the theme opened this" from "the host had it open".
 */
function simulateHost(document: Document): Map<Element, number> {
  const clicks = new Map<Element, number>()
  for (const button of document.querySelectorAll('[data-turn-process], [data-process-activity]')) {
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

test('a folded work-step disclosure is opened on mount, with the sheet that hides its header', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const turn = document.querySelector('[data-turn-process]')
  const step = document.querySelector('[data-process-activity]')
  assert.ok(turn && step)

  const dispose = mount(document, harness)
  await flush()

  assert.equal(turn.getAttribute('aria-expanded'), 'true')
  assert.equal(step.getAttribute('aria-expanded'), 'true')
  assert.equal(clicks.get(turn), 1)
  assert.equal(clicks.get(step), 1)
  assert.ok(document.querySelector('style[data-dsc-process-expanded]'))

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a disclosure the host folds after mount is opened again', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const turn = document.querySelector('[data-turn-process]')
  assert.ok(turn)

  const dispose = mount(document, harness)
  await flush()
  assert.equal(turn.getAttribute('aria-expanded'), 'true')

  turn.setAttribute('aria-expanded', 'false')
  await flush()
  assert.equal(turn.getAttribute('aria-expanded'), 'true')

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('a disclosure the reader already opened is left alone', async () => {
  const dom = createDocument(FIXTURE.replace('data-turn-process aria-expanded="false"', 'data-turn-process aria-expanded="true"'))
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  const clicks = simulateHost(document)
  const turn = document.querySelector('[data-turn-process]')
  const step = document.querySelector('[data-process-activity]')
  assert.ok(turn && step)

  const dispose = mount(document, harness)
  await flush()

  assert.equal(clicks.get(turn), undefined)
  assert.equal(turn.getAttribute('aria-expanded'), 'true')
  assert.equal(step.getAttribute('aria-expanded'), 'true')

  dispose()
  harness.dispose()
  restore()
  assert.deepEqual(harness.failures, [])
})

test('dispose folds back only what the theme opened, and takes its sheet with it', async () => {
  const dom = createDocument()
  const restore = useDomGlobals(dom)
  const harness = createHarness()
  const document = dom.window.document
  simulateHost(document)
  const turn = document.querySelector('[data-turn-process]')
  const step = document.querySelector('[data-process-activity]')
  assert.ok(turn && step)

  const dispose = mount(document, harness)
  await flush()
  assert.equal(turn.getAttribute('aria-expanded'), 'true')

  dispose()
  harness.dispose()

  assert.equal(turn.getAttribute('aria-expanded'), 'false')
  assert.equal(step.getAttribute('aria-expanded'), 'false')
  assert.equal(document.querySelector('style[data-dsc-process-expanded]'), null)

  // The adapter released its observer: a later fold stays folded.
  turn.setAttribute('aria-expanded', 'false')
  await flush()
  assert.equal(turn.getAttribute('aria-expanded'), 'false')

  restore()
  assert.deepEqual(harness.failures, [])
})

test('a document without a browsing context gets the sheet alone', async () => {
  const dom = createDocument()
  const harness = createHarness()
  const document = dom.window.document
  const turn = document.querySelector('[data-turn-process]')
  assert.ok(turn)

  const dispose = mount(document, harness)

  assert.ok(document.querySelector('style[data-dsc-process-expanded]'))
  assert.equal(turn.getAttribute('aria-expanded'), 'false')
  dispose()
  harness.dispose()
})
