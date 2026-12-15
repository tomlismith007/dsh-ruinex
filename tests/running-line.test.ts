import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { toolCallsFeature } from '../src/client/features/tool-calls/mount.ts'
import runningLineCss from '../src/client/features/tool-calls/running-line.css'
import { runningClock, runningPhrase } from '../src/client/features/tool-calls/running-phrase.ts'
import type { HostServices } from '../src/client/contracts/host.ts'
import type { RunningLinePort, RunningLineReading } from '../src/client/contracts/running-line.ts'

/**
 * The running line is renderer code: it reads `MutationObserver` and `Element`
 * as globals. Node has neither, so a test lends the document its own for its
 * duration.
 */
function useDomGlobals(dom: JSDOM): () => void {
  const scope = globalThis as unknown as Record<string, unknown>
  const names = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node'] as const
  const saved = names.map(name => [name, scope[name]] as const)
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
      <div data-chat-flow-kind="assistant-step" data-chat-turn="turn-1"></div>
    </div>
  </main>
</body></html>`

/**
 * The host row the line writes on: the host keeps rendering it, the sheet hides
 * the host's words inside the content strip and paints the phrase and clock
 * from the attributes, after the whale.
 */
function addHostRow(document: Document, text = '深度求索中 用时 3分42秒'): { row: Element; content: Element } {
  const built = buildHostRow(document, text)
  document.querySelector('#flow')!.append(built.row)
  return built
}

function buildHostRow(document: Document, text = '深度求索中 用时 3分42秒'): { row: Element; content: Element } {
  const row = document.createElement('div')
  row.className = 'icaHSq_running'
  row.setAttribute('data-chat-running', '')
  const content = document.createElement('span')
  content.className = 'icaHSq_runningContent'
  const icon = document.createElement('span')
  icon.className = 'icaHSq_runningIcon'
  const words = document.createElement('span')
  words.className = 'icaHSq_runningText'
  words.textContent = text
  content.append(icon, words)
  row.append(content)
  return { row, content }
}

function createDocument(withHostRow = true): { dom: JSDOM; row: Element | null; content: Element | null } {
  const dom = new JSDOM(FLOW, { url: 'http://localhost/' })
  if (!withHostRow) return { dom, row: null, content: null }
  const { row, content } = addHostRow(dom.window.document)
  return { dom, row, content }
}

/** Mount, run the assertions, and always release the observer and its ticker. */
async function withTheme(
  dom: JSDOM,
  harness: ReturnType<typeof createHarness>,
  body: (document: Document) => Promise<void>,
  host: HostServices = {},
): Promise<void> {
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  const dispose = activateTheme(harness.ctx, {
    document,
    features: [toolCallsFeature],
    host,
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

test('the line writes on the host row and its strip, and leaves both alone', async () => {
  const { dom, row, content } = createDocument()
  const harness = createHarness()

  await withTheme(dom, harness, async () => {
    assert.ok(row)
    assert.ok(content)
    assert.equal(row.getAttribute('data-dsc-running-line'), 'thinking')
    assert.equal(content.getAttribute('data-dsc-running-phrase'), '大肥鱼正在思考')
    assert.equal(content.getAttribute('data-dsc-running-clock'), '用时 3分42秒')
    // The host's own nodes stay: no clone, no replacement, no second row.
    assert.equal(row.children.length, 1)
    assert.equal(content.children.length, 2)
    assert.equal(row.textContent, '深度求索中 用时 3分42秒')
    assert.equal(document.documentElement.hasAttribute('data-dsc-running-active'), true)
  })

  assert.deepEqual(harness.failures, [])
})

test('a streaming answer renames the line, and releasing the stream gives it back', async () => {
  const { dom, content } = createDocument()
  const harness = createHarness()

  await withTheme(dom, harness, async document => {
    const reply = document.createElement('span')
    reply.setAttribute('data-streaming', '')
    reply.textContent = 'hi'
    document.querySelector('#flow > [data-chat-flow-kind]')!.append(reply)
    await flush()
    assert.equal(content?.getAttribute('data-dsc-running-phrase'), '大肥鱼在写回答')

    reply.remove()
    await flush()
    assert.equal(content?.getAttribute('data-dsc-running-phrase'), '大肥鱼正在思考')
  })

  assert.deepEqual(harness.failures, [])
})

test('a stream in another turn does not relabel this running row', async () => {
  const dom = new JSDOM(FLOW, { url: 'http://localhost/' })
  const document = dom.window.document
  const flow = document.querySelector('#flow')!
  const first = buildHostRow(document, '深度求索中 用时 2分')
  flow.append(first.row)
  const firstTurn = document.createElement('div')
  firstTurn.setAttribute('data-chat-flow-kind', 'assistant-step')
  firstTurn.setAttribute('data-chat-turn', 'turn-2')
  const streaming = document.createElement('span')
  streaming.setAttribute('data-streaming', '')
  streaming.textContent = 'streaming elsewhere'
  firstTurn.append(streaming)
  flow.append(firstTurn)
  const second = buildHostRow(document, '深度求索中 用时 1分')
  flow.append(second.row)

  const harness = createHarness()
  await withTheme(dom, harness, async () => {
    const first = document.querySelector('[data-chat-running]')
    assert.ok(first)
    assert.equal(first.getAttribute('data-dsc-running-line'), 'thinking')
    assert.equal(second.row.getAttribute('data-dsc-running-line'), 'reply')
  })

  assert.deepEqual(harness.failures, [])
})

test('a running row without a turn anchor rests instead of borrowing a stream', async () => {
  const dom = new JSDOM(FLOW, { url: 'http://localhost/' })
  const document = dom.window.document
  const flow = document.querySelector('#flow')!
  const streaming = document.createElement('span')
  streaming.setAttribute('data-streaming', '')
  streaming.textContent = 'streaming elsewhere'
  const other = document.createElement('div')
  other.setAttribute('data-chat-flow-kind', 'assistant-step')
  other.setAttribute('data-chat-turn', 'turn-2')
  other.append(streaming)
  flow.append(other)

  const isolated = document.createElement('section')
  const row = buildHostRow(document, '深度求索中 用时 1分')
  isolated.append(row.row)
  document.body.append(isolated)

  const harness = createHarness()
  await withTheme(dom, harness, async () => {
    assert.equal(row.row.hasAttribute('data-dsc-running-line'), false)
    assert.equal(row.content.hasAttribute('data-dsc-running-phrase'), false)
  })

  assert.deepEqual(harness.failures, [])
})

test('a row without the host strip keeps the host words rather than hiding them', async () => {
  const dom = new JSDOM(FLOW, { url: 'http://localhost/' })
  const document = dom.window.document
  const row = document.createElement('div')
  row.setAttribute('data-chat-running', '')
  row.textContent = '深度求索中'
  document.querySelector('#flow')!.append(row)
  const harness = createHarness()

  await withTheme(dom, harness, async () => {
    assert.equal(row.hasAttribute('data-dsc-running-line'), false)
    assert.equal(document.documentElement.hasAttribute('data-dsc-running-active'), false)
  })

  assert.deepEqual(harness.failures, [])
})

test('dispose takes the attributes back and leaves the host row as it was', async () => {
  const { dom, row, content } = createDocument()
  const harness = createHarness()

  await withTheme(dom, harness, async () => {
    assert.equal(row?.hasAttribute('data-dsc-running-line'), true)
  })

  assert.equal(row?.isConnected, true)
  assert.equal(row?.hasAttribute('data-dsc-running-line'), false)
  assert.equal(content?.hasAttribute('data-dsc-running-phrase'), false)
  assert.equal(content?.hasAttribute('data-dsc-running-clock'), false)
  assert.equal(dom.window.document.documentElement.hasAttribute('data-dsc-running-active'), false)
  assert.deepEqual(harness.failures, [])
})

test('without a host row nothing is written and nothing is hidden', async () => {
  const { dom } = createDocument(false)
  const harness = createHarness()

  await withTheme(dom, harness, async document => {
    assert.equal(document.documentElement.hasAttribute('data-dsc-running-active'), false)
    assert.equal(document.querySelector('[data-dsc-running-line]'), null)
  })

  assert.deepEqual(harness.failures, [])
})

test('the sheet paints the line inside the host strip, only while a row is written', () => {
  assert.match(
    runningLineCss,
    /html\[data-dsc-running-active\] \[class\*="_runningContent"\] > \[class\*="_runningText"\]\s*\{\s*display:\s*none/u,
  )
  assert.match(runningLineCss, /content:\s*attr\(data-dsc-running-phrase\)/u)
  assert.match(runningLineCss, /content:\s*attr\(data-dsc-running-clock\)/u)
  // The row keeps the host's own layout: no column squeeze, no hidden row.
  assert.doesNotMatch(runningLineCss, /\[data-chat-running\]\s*\{[^}]*display/u)
  assert.doesNotMatch(runningLineCss, /\[data-chat-running\]\s*\{\s*display:\s*none/u)
})

test('every activity has a phrase, and the clock reads the host duration', () => {
  assert.equal(runningPhrase('thinking', 'zh'), '大肥鱼正在思考')
  assert.equal(runningPhrase('reply', 'zh'), '大肥鱼在写回答')
  assert.equal(runningPhrase('thinking', 'en'), 'The big fat fish is thinking')
  assert.equal(runningClock('3分42秒', 'zh'), '用时 3分42秒')
  assert.equal(runningClock('1m 20s', 'en'), 'for 1m 20s')
  assert.equal(runningClock('', 'zh'), '')
})

/**
 * The chat target as the theme reads it: one reading at a time, a listener per
 * subscriber, and the same follow semantics as the host port.
 */
function fakeReading(initial: RunningLineReading): {
  port: RunningLinePort
  set(next: RunningLineReading): void
} {
  let current = initial
  const listeners = new Set<() => void>()
  return {
    port: {
      read: () => current,
      subscribe(listener) {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
    },
    set(next) {
      current = next
      for (const listener of [...listeners]) listener()
    },
  }
}

test('a running call names its own file on the row of its own turn', async () => {
  const { dom, row, content } = createDocument()
  const harness = createHarness()
  const reading = fakeReading({
    turn: 1,
    startTime: Date.now(),
    newestKind: 'tool-call',
    reasoningText: null,
    call: { name: 'read', phase: 'start', argsRaw: '{"file_path":"src/app.ts"}' },
  })

  await withTheme(dom, harness, async () => {
    assert.equal(content?.getAttribute('data-dsc-running-phrase'), '大肥鱼正在读取 app.ts')
    assert.equal(row?.getAttribute('data-dsc-running-line'), 'tools')
    assert.equal(content?.getAttribute('data-dsc-running-clock'), '用时 3分42秒')
    assert.equal(row?.hasAttribute('data-dsc-running-waiting'), false)
  }, { runningLine: reading.port })

  assert.deepEqual(harness.failures, [])
})

test('a turn that sits open with nothing to say says so, and stops saying it', async () => {
  const { dom, row } = createDocument()
  const harness = createHarness()
  const reading = fakeReading({
    turn: 1,
    startTime: Date.now() - 30_000,
    newestKind: null,
    reasoningText: null,
    call: null,
  })

  await withTheme(dom, harness, async () => {
    assert.equal(row?.getAttribute('data-dsc-running-waiting'), '暂未响应')
    // The plain wait keeps the fish's own words, not the badge's.
    assert.equal(row?.getAttribute('data-dsc-running-line'), 'thinking')

    reading.set({
      turn: 1,
      startTime: Date.now() - 30_000,
      newestKind: 'tool-call',
      reasoningText: null,
      call: { name: 'bash', phase: 'start', argsRaw: '{"description":"run the suite"}' },
    })
    await flush()
    assert.equal(row?.hasAttribute('data-dsc-running-waiting'), false)
    assert.equal(row?.getAttribute('data-dsc-running-line'), 'tools')
  }, { runningLine: reading.port })

  assert.deepEqual(harness.failures, [])
})

test('a reading about another turn leaves this row to the DOM', async () => {
  const { dom, row, content } = createDocument()
  const harness = createHarness()
  const reading = fakeReading({
    turn: 2,
    startTime: Date.now() - 30_000,
    newestKind: 'tool-call',
    reasoningText: null,
    call: { name: 'read', phase: 'start', argsRaw: '{"file_path":"src/other.ts"}' },
  })

  await withTheme(dom, harness, async () => {
    assert.equal(content?.getAttribute('data-dsc-running-phrase'), '大肥鱼正在思考')
    assert.equal(row?.getAttribute('data-dsc-running-line'), 'thinking')
    assert.equal(row?.hasAttribute('data-dsc-running-waiting'), false)
  }, { runningLine: reading.port })

  assert.deepEqual(harness.failures, [])
})

test('running line sheet truncates long clauses, dims clock, and uses warn tint badge', () => {
  assert.match(runningLineCss, /text-overflow:\s*ellipsis/u)
  assert.match(runningLineCss, /\[data-dsc-running-clock\]::after\s*\{[^}]*color:\s*var\(--dsc-tx-text-muted\)/u)
  assert.match(runningLineCss, /\[data-dsc-running-waiting\]::after\s*\{[^}]*color:\s*var\(--dsc-tx-warn\)/u)
})
