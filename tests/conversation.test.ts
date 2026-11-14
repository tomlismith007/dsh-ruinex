import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { conversationFeature } from '../src/client/features/conversation/mount.ts'
import { FEATURE_TOGGLES } from '../src/client/contracts/settings.ts'

/**
 * The ported adapters are verbatim reference code, so they read `MutationObserver`
 * and `window` as globals — exactly as they do in the renderer. Node has neither,
 * so a test lends the document's own globals for its duration and restores them.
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
  const failures: unknown[] = []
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

const WIN32_FRAME = '<div data-slot="root"><div class="mP3x-q_frame"></div></div>'

test('the transcript stylesheet is rewritten for the host build before it mounts', async () => {
  const windowsDom = new JSDOM(
    `<!doctype html><html data-platform="win32"><head></head><body>${WIN32_FRAME}</body></html>`,
  )
  const restoreWindows = useDomGlobals(windowsDom)
  const windows = windowsDom.window.document
  try {
    const harness = createHarness()
    const dispose = activateTheme(harness.ctx, {
      document: windows,
      features: [conversationFeature],
      host: {},
      logger: harness.logger,
    })
    const style = windows.querySelector<HTMLStyleElement>('style[data-dsc-conversation-style]')
    assert.ok(style, 'windows build mounts the transcript stylesheet')
    assert.ok(style.textContent?.includes('an3WzG_body'), 'host classes carry the Windows prefix')
    assert.equal(style.textContent?.includes('.ST7X_W_body'), false, 'no authored prefix survives')
    assert.deepEqual(harness.failures, [])
    dispose()
    assert.equal(windows.querySelector('style[data-dsc-conversation-style]'), null)
  } finally {
    restoreWindows()
  }

  // A shell that has not identified its build keeps the authored prefixes.
  const pendingDom = new JSDOM('<!doctype html><html><head></head><body></body></html>')
  const restorePending = useDomGlobals(pendingDom)
  const pending = pendingDom.window.document
  try {
    const harness = createHarness()
    const dispose = activateTheme(harness.ctx, {
      document: pending,
      features: [conversationFeature],
      host: {},
      logger: harness.logger,
    })
    const style = pending.querySelector<HTMLStyleElement>('style[data-dsc-conversation-style]')
    assert.ok(style?.textContent?.includes('.ST7X_W_body'))

    // The host-build feature identifies the frame later; the mounted sheet must
    // re-alias then instead of staying on the authored prefixes forever.
    pending.body.innerHTML = WIN32_FRAME
    pending.body.setAttribute('data-dsc-host-build', 'identified')
    await new Promise(resolve => setTimeout(resolve, 25))
    assert.ok(style?.textContent?.includes('an3WzG_body'))
    assert.equal(style?.textContent?.includes('.ST7X_W_body'), false)
    assert.deepEqual(harness.failures, [])
    dispose()
  } finally {
    restorePending()
  }
})

test('the stylesheet keeps the reference values that differ from the host', () => {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>')
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  try {
    const harness = createHarness()
    const dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationFeature],
      host: {},
      logger: harness.logger,
    })
    const css = document.querySelector<HTMLStyleElement>('style[data-dsc-conversation-style]')?.textContent ?? ''
    assert.notEqual(css, '')

    // The host stacks a 36px language banner over the code; the reference keeps
    // that order and redraws the card around it, so the block is never reversed.
    // The card hangs on the literal `md-code-block` class: the host emits
    // `data-code-wrap` only when a labels config is passed, which chat does not.
    assert.match(css, /\[data-conversation-content\] \.md-code-block\s*\{[^}]*border-radius:\s*var\(--dsc-tx-code-radius\)/u)
    assert.doesNotMatch(css, /\[data-code-wrap\]/u)
    assert.doesNotMatch(css, /flex-direction:\s*row-reverse/u)
    assert.doesNotMatch(css, /\[data-code-block-banner\] > :first-child\s*\{[^}]*display:\s*none/u)
    // Code-block actions are the host's own: no replacement glyph, copied
    // attribute or button sizing is added by the theme.
    assert.doesNotMatch(css, /\[data-code-block-banner\] button/u)
    assert.doesNotMatch(css, /--dsc-copy-glyph/u)
    // The host hashes its frontend classes per build; the port must not pin one
    // build's hash or the whole transcript sheet goes dead again.
    assert.match(css, /\[class\*="_markdown_"\]/u)
    assert.match(css, /\[class\*="_fileMention"\]/u)
    assert.match(css, /\[class\*="_linkIcon"\]/u)
    assert.doesNotMatch(css, /_markdown_1ypvv_5|_fileMention_1ypvv_85|_linkIcon_1ypvv_94/u)
    // Inline code: the host's relaxed padding, but with a hairline border back.
    assert.match(css, /var\(--dsc-tx-inline-code-border\)/u)
    // Prose rhythm: headings 24/12, paragraphs 12, a 2px quote rule.
    assert.match(css, /:is\(h1, h2, h3\)\s*\{[^}]*margin-block:\s*24px 12px/u)
    assert.match(css, /:not\(\[data-markdown-variant="compact"\]\) p\s*\{[^}]*margin:\s*12px 0/u)
    assert.match(css, /blockquote\s*\{[^}]*border-left:\s*2px solid/u)
    assert.deepEqual(harness.failures, [])
    dispose()
  } finally {
    restore()
  }
})

test('the running indicator stays the host one', () => {
  const dom = new JSDOM(`
    <!doctype html><html><head></head><body>
      <div id="turn">
        <div id="seat" data-chat-running>
          <span id="view"><svg></svg>1m 20s</span>
          <div data-chat-flow-kind="assistant-step"><span data-streaming="true">hi</span></div>
        </div>
      </div>
    </body></html>
  `)
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  try {
    const harness = createHarness()
    const seat = document.querySelector<HTMLElement>('#seat')
    assert.ok(seat)

    const dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationFeature],
      host: {},
      logger: harness.logger,
    })

    assert.equal(seat.hasAttribute('data-dsc-running-style'), false, 'the host clock keeps its own seat')
    assert.equal(seat.querySelector('.dsc-running-content'), null, 'no star or phase label is drawn')
    assert.equal(seat.querySelector('#view')?.textContent, '1m 20s')
    assert.deepEqual(harness.failures, [])

    dispose()
    assert.equal(seat.querySelector('#view')?.isConnected, true)
  } finally {
    restore()
  }
})

test('a reply ends with the host turn tail, with no mark of the theme’s own', () => {
  const dom = new JSDOM(`
    <!doctype html><html><head></head><body>
      <div data-turn-tail data-actions-reveal="always">
        <div data-clock="end"><button><svg></svg></button></div>
      </div>
    </body></html>
  `)
  const restore = useDomGlobals(dom)
  const document = dom.window.document
  try {
    const harness = createHarness()
    const dispose = activateTheme(harness.ctx, {
      document,
      features: [conversationFeature],
      host: {},
      logger: harness.logger,
    })

    // The reference seats a decorative mark here; this repo does not port it.
    assert.equal(document.querySelector('[data-turn-tail] .dsc-reply-signature'), null)
    assert.equal(document.querySelector('style[data-dsc-conversation-signature]'), null)
    const css = document.querySelector<HTMLStyleElement>('style[data-dsc-conversation-style]')?.textContent ?? ''
    assert.equal(css.includes('dsc-reply-signature'), false, 'the port carries no mark rules')
    assert.equal(css.includes('claude-coral'), false, 'nor the starburst palette')
    // The strip is painted at rest: no hover gate hides the clock or the actions.
    assert.match(css, /\[data-clock\]\s*\{[^}]*opacity:\s*1\s*!important;/)
    assert.equal(/\[data-clock\]\s*\{[^}]*opacity:\s*0;/.test(css), false, 'nothing hides the strip')
    assert.deepEqual(harness.failures, [])

    dispose()
  } finally {
    restore()
  }
})

test('the transcript feature owns the conversation toggle', () => {
  assert.ok(FEATURE_TOGGLES.some(toggle => toggle.id === 'conversation'))
})
