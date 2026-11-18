import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { apply } from '../src/client/index.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'

function createDocument() {
  return new JSDOM('<!doctype html><html><head></head><body><main id="host"></main></body></html>', {
    url: 'http://localhost/',
  }).window.document
}

function createHarness() {
  const disposers: (() => void)[] = []
  const logger: ThemeLogger = { error() {} }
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
    dispose() {
      for (const disposer of disposers.splice(0).reverse()) disposer()
    },
  }
}

test('theme tokens mount under the root markers and are removed on teardown', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const style = document.querySelector('style[data-dsc-theme-tokens]')
  assert.ok(document.querySelector('style[data-dsc-base-tokens]'))
  assert.ok(style)
  assert.match(style.textContent ?? '', /--dsc-accent:\s*#4d6bfe/i)
  assert.match(style.textContent ?? '', /--dsc-sidebar:\s*#fbfbf9/i)
  assert.match(style.textContent ?? '', /--dsc-sidebar:\s*#1b1b1b/i)
  assert.match(style.textContent ?? '', /--dsc-control:\s*#f0f0ef/i)
  assert.match(style.textContent ?? '', /--dsc-control:\s*#2a2a2a/i)
  assert.match(style.textContent ?? '', /--dsc-composer-width:\s*770px/i)
  assert.match(style.textContent ?? '', /--dsc-composer-min-height:\s*42px/i)
  assert.match(style.textContent ?? '', /--dsc-chip-height:\s*20px/i)
  assert.match(style.textContent ?? '', /--dsc-chip-gap:\s*6px/i)
  // The view-tabs capsule keeps its own surface tokens: the selected pill has to
  // stay lighter than the track in both palettes, so these cannot borrow the
  // page-surface values.
  assert.match(style.textContent ?? '', /--dsc-segment-track:\s*#ebebe9/i)
  assert.match(style.textContent ?? '', /--dsc-segment-track:\s*#262626/i)
  assert.match(style.textContent ?? '', /--dsc-segment-pill:\s*#ffffff/i)
  assert.match(style.textContent ?? '', /--dsc-segment-pill:\s*#333333/i)
  assert.match(style.textContent ?? '', /--dsc-segment-hover:\s*#e7e7e5/i)
  assert.match(style.textContent ?? '', /--dsc-segment-hover:\s*#2c2c2c/i)
  assert.match(style.textContent ?? '', /--dsc-segment-edge:\s*rgb\(0 0 0 \/ 14%\)/i)
  assert.match(style.textContent ?? '', /--dsc-segment-edge:\s*rgb\(255 255 255 \/ 14%\)/i)
  assert.match(style.textContent ?? '', /--dsc-segment-ink:\s*#6b6b6b/i)
  assert.match(style.textContent ?? '', /--dsc-segment-ink:\s*#a3a3a3/i)
  assert.match(style.textContent ?? '', /--dsc-segment-ink-active:\s*#1f1f1f/i)
  assert.match(style.textContent ?? '', /--dsc-segment-ink-active:\s*#f2f2f2/i)
  assert.match(style.textContent ?? '', /body\[data-dsh-deepclaude\]/)
  assert.match(style.textContent ?? '', /data-ds-dark-theme/)
  assert.match(style.textContent ?? '', /\[class\*="_logoRow"\]/)
  assert.match(style.textContent ?? '', /\[class\$="_newSession"\]/)
  assert.match(style.textContent ?? '', /button\[data-signed-out\]/)
  assert.match(style.textContent ?? '', /\[class\*="_avatar"\]/)
  assert.match(style.textContent ?? '', /\[data-composer-card\]/)
  assert.match(style.textContent ?? '', /button\[class\*="_primary"\]/)
  assert.match(style.textContent ?? '', /data-slot\^="conversation\.input\."/)
  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')

  harness.dispose()

  assert.equal(document.querySelector('style[data-dsc-theme-tokens]'), null)
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
})

test('the transcript column keeps the host measure and the Composer follows it', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  // The host owns the column clamp and both width handles. The theme leaves the
  // column alone and measures the Composer against it, so a resize moves one box
  // and the other follows instead of drifting apart.
  const css = Array.from(document.querySelectorAll('style'))
    .map(style => style.textContent ?? '')
    .join('\n')
  assert.doesNotMatch(css, /--dsh-chat-content-width:\s*var\(--dsc-composer-width\)/)
  assert.doesNotMatch(css, /--dsh-composer-card-max-width:\s*calc\(var\(--dsc-composer-width\)/)
  assert.match(css, /var\(--dsh-chat-content-width, 770px\) \+ 32px/)

  harness.dispose()
})

test('the New Session row meets the panel list without the host scroll-gap spacers', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const css = Array.from(document.querySelectorAll('style'))
    .map(style => style.textContent ?? '')
    .join('\n')
  assert.match(
    css,
    /:is\(\[class\$="_newSession"\], \[class\*="_newSession "\]\) \{\s*box-sizing: border-box;\s*height: 28px;\s*min-height: 28px;\s*margin: 0;/,
  )
  assert.match(css, /\[data-slot="sidebar"\] \[class\*="_scrollRegion"\] \{\s*margin-top: 0;/)
  assert.match(
    css,
    /\[data-slot="sidebar"\] \[class\*="_scrollArea"\] \{\s*grid-template-rows: 0 max-content 2px max-content;/,
  )

  harness.dispose()
})

test('the host fullscreen right panel keeps the centre column out of its paint', () => {
  const document = createDocument()
  document.body.insertAdjacentHTML('beforeend', `
    <div data-slot="root">
      <div id="frame" data-rightbar-fullscreen>
        <div id="centre" class="mP3x-q_centerCol"></div>
        <div class="mP3x-q_rightbarCol">
          <div id="panel" data-sidebar-right-panel data-sidebar-right-open></div>
        </div>
      </div>
    </div>
  `)
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const frame = document.querySelector<HTMLElement>('#frame')
  const centre = document.querySelector<HTMLElement>('#centre')
  const panel = document.querySelector<HTMLElement>('#panel')
  assert.ok(frame)
  assert.ok(centre)
  assert.ok(panel)
  assert.equal(document.defaultView?.getComputedStyle(centre).visibility, 'hidden')
  assert.equal(document.defaultView?.getComputedStyle(centre).pointerEvents, 'none')

  panel.removeAttribute('data-sidebar-right-open')
  assert.equal(document.defaultView?.getComputedStyle(centre).visibility, 'visible')
  panel.setAttribute('data-sidebar-right-open', '')

  frame.removeAttribute('data-rightbar-fullscreen')
  assert.equal(document.defaultView?.getComputedStyle(centre).visibility, 'visible')

  harness.dispose()
})

test('a blank session gives its height to the hero block and pins the Composer to the bottom', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const css = Array.from(document.querySelectorAll('style'))
    .map(style => style.textContent ?? '')
    .join('\n')
  // The host centres the hero block; the theme hands the free height to it instead.
  assert.match(css, /\[data-phase="hero"\] \[data-conversation-scroll\] \{\s*justify-content: flex-start;/)
  assert.match(css, /\[data-phase="hero"\] \[data-composer-seat\] \{\s*flex: 1 1 auto;/)
  assert.match(css, /\[data-phase="hero"\] \[class\*="_composerHero"\] \{\s*flex: 1 1 auto;/)
  // HeroShell keeps its own height and the auto margin absorbs the slack above the Composer.
  assert.match(
    css,
    /\[data-phase="hero"\] \[class\*="_composerHero"\] > :first-child \{[^}]*height: auto;[^}]*margin-bottom: auto;/,
  )

  harness.dispose()
})

test('the blank-session workspace row takes the Composer card\'s box, not the hero\'s', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const css = Array.from(document.querySelectorAll('style'))
    .map(style => style.textContent ?? '')
    .join('\n')
  // The host boxes the row with the hero — the Composer column plus one side
  // clearance per edge — so a row that inherits it sits in a gutter left of the
  // card. The theme measures the row against the host column and centres it on
  // the same axis; the clearance is subtracted so a narrow window keeps both
  // boxes equal.
  const row = css.match(/\[class\*="_heroWorkspaceRow"\] \{[^}]*\}/)?.[0] ?? ''
  assert.match(
    row,
    /width: min\(calc\(var\(--dsh-chat-content-width, 770px\) \+ 32px\), calc\(100% - 2 \* var\(--dsh-composer-side-clearance, 16px\)\)\);/,
  )
  assert.match(row, /margin: var\(--dsc-composer-row-gap\) auto 0;/)
  assert.match(row, /padding: 0;/)
  assert.doesNotMatch(row, /padding: 0 16px;/)
  // A long workspace name gives way inside its chip instead of overflowing the column.
  assert.match(
    css,
    /\[class\*="_heroWorkspaceRow"\] > \* \{[^}]*min-width: 0;/,
  )

  harness.dispose()
})

test('the workbench page takes the sidebar fill and leaves the Composer and right panel alone', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const css = Array.from(document.querySelectorAll('style'))
    .map(style => style.textContent ?? '')
    .join('\n')
  // The host paints the sidebar from --dsw-specific-sidebar-fill, so the workbench
  // borrows that token instead of a literal: it follows the host theme, and the
  // theme's own sidebar token is the fallback when the host publishes none.
  assert.match(
    css,
    /\[data-slot="main\.conversation"\] \{\s*--dsc-workbench: var\(--dsw-specific-sidebar-fill, var\(--dsc-sidebar\)\);/,
  )
  // The transcript edge fades end on the same fill rather than on the old canvas white.
  assert.match(css, /--dsc-tx-canvas: var\(--dsc-workbench\);/)
  // The fill is painted on the host's conversation root, the box that covers the page.
  assert.match(
    css,
    /\[data-slot="main\.conversation"\] > \[class\*="_root"\] \{\s*background: var\(--dsc-workbench\);/,
  )
  // The host's sticky Composer seat fades the transcript into its own page fill,
  // --dsw-alias-bg-base, which is white in the light theme: on the workbench the
  // bottom of a scrolled session then reads paler than the page behind it. End
  // that same 36px ramp on the workbench fill instead.
  assert.match(
    css,
    /\[data-content-phase="active"\] \[data-composer-seat\] \{\s*background: linear-gradient\(180deg, transparent 0px, var\(--dsc-workbench\) 36px\);/,
  )
  // The same alias fills an expanded reasoning row's sticky header, which read as
  // a white band over the workbench once the 思考 row was opened. Repaint that
  // strip with the page fill, scoped to the conversation slot and the open state.
  assert.match(
    css,
    /\[data-variant="think"\]\[data-expanded\] \[data-disclosure-header\] \{\s*background: var\(--dsc-workbench\);/,
  )
  // The fill must not reach the input face or the right panel.
  assert.doesNotMatch(css, /\[class\*="_scroll"\] \{[^}]*--dsc-workbench/)
  assert.doesNotMatch(css, /--dsc-rp-[a-z-]+: var\(--dsc-workbench\)/)

  harness.dispose()
})

test('the attachment rail and the editor share one painted surface', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const css = Array.from(document.querySelectorAll('style'))
    .map(style => style.textContent ?? '')
    .join('\n')
  // The host puts the attachment rail inside the card, before the editor. The
  // theme paints one surface behind both; two boxes would each cast a shadow at
  // their join and show a hairline between them.
  assert.match(
    css,
    /\[data-composer-card\]:has\(> \[data-slot="conversation\.input\.attachments"\] > \[class\*="_rail"\]\) \{\s*display: grid;/,
  )
  assert.match(
    css,
    /\[data-composer-card\]:has\(> \[data-slot="conversation\.input\.attachments"\] > \[class\*="_rail"\]\)::before \{\s*content: "";\s*grid-area: 2 \/ 1 \/ 4 \/ 2;/,
  )
  const backdrop = css.match(/::before \{[^}]*grid-area: 2 \/ 1 \/ 4 \/ 2;[^}]*\}/)?.[0] ?? ''
  assert.match(backdrop, /background: var\(--dsc-surface\);/)
  assert.match(backdrop, /box-shadow: var\(--dsc-composer-shadow\);/)
  // The backdrop is paint only: previews must stay clickable through it.
  assert.match(backdrop, /pointer-events: none;/)

  // The rail draws the top half of the border, the editor the bottom half, and
  // neither paints a surface of its own.
  const rail = css.match(/\[data-slot="conversation\.input\.attachments"\] > \[class\*="_rail"\] \{[^}]*\}/)?.[0] ?? ''
  assert.match(rail, /grid-area: 2 \/ 1;/)
  assert.match(rail, /margin: 0;/)
  assert.match(rail, /border-bottom: 0;/)
  assert.match(rail, /background: transparent;/)
  assert.match(rail, /box-shadow: none;/)
  const editor = css.match(/\[class\*="_scroll"\] \{\s*grid-area: 3 \/ 1;[^}]*\}/)?.[0] ?? ''
  assert.match(editor, /border-top: 0;/)
  assert.match(editor, /border-radius: 0 0 var\(--dsc-composer-radius\) var\(--dsc-composer-radius\);/)
  assert.match(editor, /background: transparent;/)
  assert.match(editor, /box-shadow: none;/)
  // The control row sits below the painted surface, outside it.
  const row = css.match(/\[data-composer-card\] > \[class\*="_row"\] \{[^}]*\}/)?.[0] ?? ''
  assert.match(row, /grid-area: 4 \/ 1;/)
  assert.match(row, /margin: var\(--dsc-composer-row-gap\) 0 0;/)

  // The whole cap lights up with the editor, and both keep the dashed workspace face.
  assert.match(
    css,
    /\[data-composer-card\]:has\(\[class\*="_input"\]:focus\) > \[class\*="_scroll"\] \{\s*border-color: var\(--dsc-border-strong\);/,
  )
  assert.match(
    css,
    /\[data-composer-card\]:has\(\[class\*="_input"\]:focus\) > \[data-slot="conversation\.input\.attachments"\] > \[class\*="_rail"\] \{\s*border-color: var\(--dsc-border-strong\);/,
  )
  assert.match(
    css,
    /\[data-composer-card\]\[class\*="_cardWorkspaceTrigger"\] > \[data-slot="conversation\.input\.attachments"\] > \[class\*="_rail"\] \{\s*border-style: dashed;/,
  )

  // Without attachments the editor is still the only box that paints.
  const base = css.match(/\[data-composer-card\] > \[class\*="_scroll"\] \{[^}]*\}/)?.[0] ?? ''
  assert.match(base, /background: var\(--dsc-surface\);/)
  assert.match(base, /box-shadow: var\(--dsc-composer-shadow\);/)

  harness.dispose()
})
