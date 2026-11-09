import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { toolCallsFeature } from '../src/client/features/tool-calls/mount.ts'
import { hostSelectors } from '../src/client/compat/host-dom.ts'
import { runningActivity, runningClock, runningPhrase } from '../src/client/features/tool-calls/running-phrase.ts'

/**
 * The grouping adapter and the running line are renderer code: they read
 * `MutationObserver` and `Element` as globals. Node has neither, so a test
 * lends the document's own globals for its duration.
 */
function useDomGlobals(dom: JSDOM): () => void {
  const scope = globalThis as unknown as Record<string, unknown>
  const names = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node'] as const
  const saved = names.map(name => [name, scope[name]] as const)
  // jsdom has no media queries; the adapters only ask whether motion is reduced.
  const view = dom.window as unknown as { matchMedia?: unknown }
  if (typeof view.matchMedia !== 'function') {
    view.matchMedia = (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    })
  }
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

const FLOW = `<!doctype html><html lang="zh-CN"><head></head><body data-dsh-deepclaude>
  <main data-slot="main.conversation">
    <div data-slot="conversation.chat.flow" id="flow">
      <div data-chat-flow-kind="assistant-step" data-chat-group-part="reasoning" data-chat-turn="turn-1">
        <div data-variant="think" data-state="STATE"><div data-disclosure-row="true"><span>思考</span></div></div>
      </div>
    </div>
  </main>
</body></html>`

/**
 * The host row the line borrows from: it stays in the DOM (hidden by the
 * running-line sheet) and remains the only source of the elapsed time.
 */
function addHostRow(document: Document, text = '深度求索中 用时 3分42秒'): Element {
  const host = hostSelectors(document)
  const row = document.createElement('div')
  row.setAttribute('data-chat-running', '')
  row.className = host.chatViewRunning.slice(1)
  const icon = document.createElement('span')
  icon.className = host.chatViewRunningIcon.slice(1)
  const content = document.createElement('span')
  content.textContent = text
  row.append(icon, content)
  document.querySelector('#flow')!.append(row)
  return row
}

function createDocument(state: 'running' | 'ok', withHostRow = true): JSDOM {
  const dom = new JSDOM(FLOW.replace('STATE', state), { url: 'http://localhost/' })
  if (withHostRow) addHostRow(dom.window.document)
  return dom
}

/** Mount, run the assertions, and always release the observer and its ticker. */
async function withTheme(
  dom: JSDOM,
  harness: ReturnType<typeof createHarness>,
  body: (document: Document) => Promise<void>,
): Promise<void> {
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  const dispose = activateTheme(harness.ctx, {
    document,
    features: [toolCallsFeature],
    host: {},
    logger: harness.logger,
  })
  try {
    await flush()
    await body(document)
  } finally {
    dispose()
    harness.dispose()
    restore()
  }
}

test('a pure-thinking turn keeps one row, and that row is the running line', async () => {
  const dom = createDocument('running')
  const harness = createHarness()

  await withTheme(dom, harness, async document => {
    const toggle = document.querySelector<HTMLElement>('button[data-dsc-tool-group-toggle]')
    assert.ok(toggle)
    assert.equal(toggle.getAttribute('data-dsc-running-line'), 'thinking')
    assert.equal(toggle.hasAttribute('data-dsc-tool-live'), true)
    assert.equal(toggle.querySelector('[data-dsc-running-phrase]')?.textContent, '大肥鱼正在思考')
    // The thought itself folds into the row instead of staying a second indicator.
    const thought = document.querySelector('[data-chat-group-part="reasoning"]')
    assert.equal(thought?.getAttribute('data-dsc-tool-group-member'), 'closed')
    // One indicator: the host's own row is hidden by the sheet, never moved.
    const sheet = document.querySelector('style[data-dsc-running-line-style]')
    assert.ok(sheet)
    assert.match(sheet.textContent ?? '', /\[data-chat-running\]\s*\{\s*display: none !important/)
    assert.equal(document.querySelector('#flow > [data-chat-running]')?.parentElement?.id, 'flow')
    // The hide is gated on the line existing: no line, no takeover.
    assert.equal(document.documentElement.hasAttribute('data-dsc-running-active'), true)
  })

  assert.deepEqual(harness.failures, [])
})

test('the line borrows the host icon and clock, and gives them back on dispose', async () => {
  const dom = createDocument('running')
  const harness = createHarness()
  const host = hostSelectors(dom.window.document)

  await withTheme(dom, harness, async document => {
    const toggle = document.querySelector<HTMLElement>('button[data-dsc-tool-group-toggle]')
    assert.ok(toggle)
    const icon = toggle.querySelector('[data-dsc-running-icon]')
    assert.ok(icon)
    assert.equal(icon.className, host.chatViewRunningIcon.slice(1))
    assert.equal(icon.getAttribute('aria-hidden'), 'true')
    assert.equal(toggle.firstElementChild, icon)
    const clock = toggle.querySelector('[data-dsc-running-clock]')
    assert.equal(clock?.textContent, '用时 3分42秒')
    assert.equal(clock?.getAttribute('aria-hidden'), 'true')
    const phrase = toggle.querySelector('[data-dsc-running-phrase]')
    assert.equal(phrase?.getAttribute('role'), 'status')
  })

  const document = dom.window.document
  assert.equal(document.querySelector('[data-dsc-running-icon]'), null)
  assert.equal(document.querySelector('[data-dsc-running-clock]'), null)
  assert.equal(document.querySelector('[data-dsc-running-phrase]'), null)
  assert.equal(document.querySelector('style[data-dsc-running-line-style]'), null)
  assert.equal(document.documentElement.hasAttribute('data-dsc-running-active'), false)
  assert.deepEqual(harness.failures, [])
})

const RUN_WITH_REPLY = `<!doctype html><html lang="zh-CN"><head></head><body data-dsh-deepclaude>
  <main data-slot="main.conversation">
    <div data-slot="conversation.chat.flow" id="flow">
      <div data-chat-flow-kind="tool-call" data-chat-turn="turn-1">
        <div data-chat-call-id="call-1">
          <div data-tool="read" data-state="ok"><span class="_summary">读取 a.ts</span></div>
        </div>
      </div>
      <div data-chat-flow-kind="assistant-step" data-chat-turn="turn-1">正在写回答…</div>
    </div>
  </main>
</body></html>`

test('reply text does not end the turn: the line stays on the run and names the reply', async () => {
  const dom = new JSDOM(RUN_WITH_REPLY, { url: 'http://localhost/' })
  addHostRow(dom.window.document)
  const harness = createHarness()

  await withTheme(dom, harness, async document => {
    const toggle = document.querySelector<HTMLElement>('button[data-dsc-tool-group-toggle]')
    assert.ok(toggle)
    // The run is settled and the answer is streaming, but the turn is still open:
    // the row must not flip back to its counts summary while the turn works.
    assert.equal(toggle.getAttribute('data-dsc-running-line'), 'reply')
    assert.equal(toggle.querySelector('[data-dsc-running-phrase]')?.textContent, '大肥鱼在写回答')
  })

  assert.deepEqual(harness.failures, [])
})

test('a settled run with the turn still open shows the idle line', async () => {
  const dom = createDocument('ok')
  const harness = createHarness()

  await withTheme(dom, harness, async document => {
    const toggle = document.querySelector<HTMLElement>('button[data-dsc-tool-group-toggle]')
    assert.ok(toggle)
    assert.equal(toggle.getAttribute('data-dsc-running-line'), 'idle')
    assert.equal(toggle.querySelector('[data-dsc-running-phrase]')?.textContent, '大肥鱼在吃白饭')
  })

  assert.deepEqual(harness.failures, [])
})

test('once the turn ends the thought returns to its native disclosure', async () => {
  const dom = createDocument('ok', false)
  const harness = createHarness()

  await withTheme(dom, harness, async document => {
    assert.equal(document.querySelector('button[data-dsc-tool-group-toggle]'), null)
    const thought = document.querySelector('[data-chat-group-part="reasoning"]')
    assert.equal(thought?.hasAttribute('data-dsc-tool-group-member'), false)
    assert.equal(document.documentElement.hasAttribute('data-dsc-running-active'), false)
  })

  assert.deepEqual(harness.failures, [])
})

test('the activity names what the fish is doing', () => {
  assert.equal(runningActivity('reasoning', undefined, true), 'thinking')
  assert.equal(runningActivity('read', undefined, true), 'read')
  assert.equal(runningActivity('command', undefined, true), 'command')
  assert.equal(runningActivity('tool', undefined, true), 'tool')
  assert.equal(runningActivity('tool', { action: 'write', name: 'notes.txt' }, true), 'write')
  assert.equal(runningActivity('tool', { action: 'edit', name: 'notes.txt' }, true), 'edit')
  assert.equal(runningActivity('tool', { action: 'edit', name: 'src/client/index.ts' }, true), 'code')
  assert.equal(runningActivity('tool', undefined, false), 'idle')
})

test('every activity has a phrase, and the clock reads the host duration', () => {
  assert.equal(runningPhrase('thinking', 'zh'), '大肥鱼正在思考')
  assert.equal(runningPhrase('read', 'zh'), '大肥鱼在读文件')
  assert.equal(runningPhrase('write', 'zh'), '大肥鱼在写文件')
  assert.equal(runningPhrase('edit', 'zh'), '大肥鱼在改文件')
  assert.equal(runningPhrase('code', 'zh'), '大肥鱼在改代码')
  assert.equal(runningPhrase('command', 'zh'), '大肥鱼在运行命令')
  assert.equal(runningPhrase('tool', 'zh'), '大肥鱼在调用工具')
  assert.equal(runningPhrase('reply', 'zh'), '大肥鱼在写回答')
  assert.equal(runningPhrase('idle', 'zh'), '大肥鱼在吃白饭')
  assert.equal(runningPhrase('thinking', 'en'), 'The big fat fish is thinking')
  assert.equal(runningClock('3分42秒', 'zh'), '用时 3分42秒')
  assert.equal(runningClock('1m 20s', 'en'), 'for 1m 20s')
  assert.equal(runningClock('', 'zh'), '')
})
