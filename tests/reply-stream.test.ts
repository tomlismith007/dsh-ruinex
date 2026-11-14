import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import {
  advanceReplyStream,
  mountConversationStream,
  type ReplyStreamState,
} from '../src/client/features/conversation/conversation-stream.ts'
import { assertTransitions } from './support/transitions.ts'

interface HighlightLike {
  readonly ranges: Range[]
  add(range: Range): void
  clear(): void
}

function documentOf(): { dom: JSDOM; document: Document; registry: Map<string, HighlightLike> } {
  const dom = new JSDOM(`<!doctype html><html><body data-dsh-deepclaude>
    <div data-chat-flow-kind="assistant-step" data-chat-turn="t1" data-streaming>
      <div class="gKv1-q_root"><div class="_markdown_">hello</div></div>
    </div>
  </body></html>`, { url: 'http://localhost/' })
  const view = dom.window as unknown as {
    CSS?: { highlights?: Map<string, HighlightLike> }
    Highlight?: new () => HighlightLike
    requestAnimationFrame?: (callback: () => void) => number
    cancelAnimationFrame?: (handle: number) => void
    matchMedia?: (query: string) => MediaQueryList
  }
  const registry = new Map<string, HighlightLike>()
  Object.assign(globalThis, { MutationObserver: dom.window.MutationObserver })
  class TestHighlight implements HighlightLike {
    readonly ranges: Range[] = []
    add(range: Range) {
      this.ranges.push(range)
    }
    clear() {
      this.ranges.length = 0
    }
  }
  if (view.CSS === undefined) view.CSS = {}
  view.CSS.highlights = registry
  view.Highlight = TestHighlight
  view.matchMedia = query => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  })
  view.requestAnimationFrame = callback => dom.window.setTimeout(callback, 0)
  view.cancelAnimationFrame = handle => dom.window.clearTimeout(handle)
  return { dom, document: dom.window.document, registry }
}

async function flush(): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, 0))
}

function bodyOf(document: Document): Element {
  const body = document.querySelector('[class*="_markdown_"]')
  assert.ok(body)
  return body
}

test('reply-stream append and replay decisions are a transition table', () => {
  interface TableState {
    readonly baseline: string | null
    readonly action: 'seed' | 'unchanged' | 'append' | 'replay'
    readonly start: number | null
  }
  const reduce = (state: TableState, event: string): TableState => {
    const prior: ReplyStreamState | null = state.baseline === null ? null : { baseline: state.baseline }
    const step = advanceReplyStream(prior, event)
    return { baseline: step.state.baseline, action: step.action, start: step.start }
  }

  assertTransitions(reduce, [{
    name: 'seed, append, hold and replay',
    from: { baseline: null, action: 'seed', start: null },
    events: ['hello', 'hello world', 'hello world', 'rewritten'],
    expected: [
      { baseline: 'hello', action: 'seed', start: null },
      { baseline: 'hello world', action: 'append', start: 5 },
      { baseline: 'hello world', action: 'unchanged', start: null },
      { baseline: 'rewritten', action: 'replay', start: null },
    ],
  }])
})

test('a root first seen with rendered text is seeded without replaying it', async () => {
  const { document, registry } = documentOf()
  document.querySelector('[data-chat-turn]')?.remove()
  const dispose = mountConversationStream(document, () => {})

  const root = document.createElement('div')
  root.setAttribute('data-chat-flow-kind', 'assistant-step')
  root.setAttribute('data-chat-turn', 't2')
  root.setAttribute('data-streaming', '')
  root.innerHTML = '<div class="gKv1-q_root"><div class="_markdown_">hello world</div></div>'
  document.body.append(root)
  await flush()

  assert.equal(registry.size, 0)
  dispose()
})

test('one streaming stretch extends one fade instead of starting one per token', async () => {
  const { document, registry } = documentOf()
  const dispose = mountConversationStream(document, () => {})

  bodyOf(document).firstChild!.textContent = 'hello there'
  await flush()
  assert.equal(registry.size, 1)
  const [name, highlight] = [...registry.entries()][0]!

  bodyOf(document).firstChild!.textContent = 'hello there again'
  await flush()

  assert.equal(registry.size, 1)
  assert.equal(registry.get(name), highlight)
  assert.equal(highlight.ranges.at(-1)?.endOffset, 'hello there again'.length)
  dispose()
})

test('a replaced root starts from its own text rather than replaying the answer', async () => {
  const { document, registry } = documentOf()
  const dispose = mountConversationStream(document, () => {})
  const old = document.querySelector('[data-chat-turn]')
  assert.ok(old)
  const replacement = old.cloneNode(true) as Element
  const replacementBody = replacement.querySelector('[class*="_markdown_"]')
  assert.ok(replacementBody)
  replacementBody.textContent = 'hello and then more'
  old.replaceWith(replacement)
  await flush()

  assert.equal(registry.size, 0)
  dispose()
})

test('the stream leases one observer and cancels its pending frame on dispose', async () => {
  const { dom, document } = documentOf()
  const view = dom.window as unknown as {
    MutationObserver: typeof MutationObserver
    requestAnimationFrame: (callback: () => void) => number
    cancelAnimationFrame: (handle: number) => void
  }
  const Original = view.MutationObserver
  let constructed = 0
  let live = 0
  class Counting extends Original {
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
  const cancelled: number[] = []
  view.requestAnimationFrame = () => 42
  view.cancelAnimationFrame = handle => { cancelled.push(handle) }

  const dispose = mountConversationStream(document, () => {})
  assert.equal(constructed, 1)
  assert.equal(live, 1)

  bodyOf(document).firstChild!.textContent = 'hello there'
  await flush()
  dispose()
  assert.equal(live, 0)
  assert.deepEqual(cancelled, [42])
})
