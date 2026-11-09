import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeLogger } from '../src/client/activation.ts'
import { rightPanelFeature } from '../src/client/features/right-panel/mount.ts'
import { mountPanelSeam } from '../src/client/features/right-panel/panel-seam.ts'
import { FIELD_ATTRIBUTE, HEADER_ATTRIBUTE, NOMATCH_ATTRIBUTE, ROW_ATTRIBUTE, TOGGLE_ATTRIBUTE, TREE_ATTRIBUTE, mountFilesPane } from '../src/client/features/right-panel/files-pane.ts'
import { mountRightPanes } from '../src/client/features/right-panel/right-panes.ts'
import type { SidebarRightPort } from '../src/client/contracts/right-panel.ts'

const logger: ThemeLogger = { error() {} }
const report = (error: unknown) => logger.error('right panel', error)

function panelDocument() {
  return new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-dockkit-surface>
        <section data-dockkit-pane>
          <div data-dockkit-strip>
            <div data-dockkit-tab data-active="true"><span data-dockkit-tab-title><svg></svg>Files</span></div>
          </div>
          <div data-dockkit-content="files">
            <div data-files-root>
              <div class="header"><span>Files</span></div>
              <div data-files-body>
                <div data-files-entry="file" data-files-path="src/app.ts"><button>app.ts</button></div>
                <div data-files-entry="file" data-files-path="README.md"><button>README.md</button></div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  </body></html>`)
}

test('the right panel mounts the card, chrome and Files page-header sheets and releases them', () => {
  const dom = panelDocument()
  const document = dom.window.document
  const dispose = activateTheme({ effect() {} }, { document, logger, features: [rightPanelFeature], host: {} })

  const frame = document.querySelector('style[data-dsc-right-panel-frame]')
  const chrome = document.querySelector('style[data-dsc-right-panel-style]')
  const filesHeader = document.querySelector('style[data-dsc-right-panel-files-header]')
  assert.notEqual(frame, null)
  assert.notEqual(chrome, null)
  assert.notEqual(filesHeader, null)
  assert.match(frame?.textContent ?? '', /data-sidebar-right-panel/)
  assert.match(chrome?.textContent ?? '', /data-dockkit-surface/)
  assert.match(filesHeader?.textContent ?? '', /\[data-dsc-files-header\]/)

  dispose()
  assert.equal(document.querySelector('style[data-dsc-right-panel-frame]'), null)
  assert.equal(document.querySelector('style[data-dsc-right-panel-style]'), null)
  assert.equal(document.querySelector('style[data-dsc-right-panel-files-header]'), null)
})

test('a rendered document reads with the reply typography, not the host defaults', () => {
  const dom = panelDocument()
  const document = dom.window.document
  const dispose = activateTheme({ effect() {} }, { document, logger, features: [rightPanelFeature], host: {} })

  const markdown = document.querySelector('style[data-dsc-right-panel-markdown]')
  assert.notEqual(markdown, null)
  const css = markdown?.textContent ?? ''
  assert.match(css, /:is\(\[data-document-markdown\], \[data-plan-preview\]\) \[class\*="_markdown"\]/u)
  assert.match(css, /\[class\*="_fileMention"\]/)
  assert.match(css, /\[class\*="_linkIcon"\]/)
  assert.doesNotMatch(css, /_fileMention_1ypvv_85|_linkIcon_1ypvv_94/)
  assert.match(css, /line-height: var\(--dsc-tx-transcript-line-height\)/)
  assert.match(css, /border-left: 4px solid var\(--dsc-tx-border\)/)
  assert.match(css, /flex-direction: row-reverse/)
  assert.doesNotMatch(css, /\.gKv1-q_root/)

  dispose()
  assert.equal(document.querySelector('style[data-dsc-right-panel-markdown]'), null)
})

test('the plan tab reads as the same document and its code banner never pins to the pane', () => {
  const dom = panelDocument()
  const document = dom.window.document
  const dispose = activateTheme({ effect() {} }, { document, logger, features: [rightPanelFeature], host: {} })

  const css = document.querySelector('style[data-dsc-right-panel-markdown]')?.textContent ?? ''
  // The plan tab renders the host's MarkdownText under `[data-plan-preview]`.
  // Without this scope the host's sticky banner wrapper survives there and the
  // language row parks on the scrollport's top edge while the code scrolls under it.
  assert.match(css, /:is\(\[data-document-markdown\], \[data-plan-preview\]\) \[class\*="_markdown"\]/u)

  const wrapper = css.match(/\[data-code-wrap\] > :has\(> \[data-code-block-banner\]\) \{[^}]*\}/u)?.[0] ?? ''
  assert.match(wrapper, /position: static/u)
  assert.doesNotMatch(wrapper, /sticky/u)

  const label = css.match(/\[data-code-block-banner\] > :first-child \{[^}]*\}/u)?.[0] ?? ''
  assert.match(label, /display: none/u)

  // Every sticky banner in the app is the host's; this sheet is where they are
  // neutralised, so it must never introduce one of its own.
  assert.doesNotMatch(css, /position:\s*sticky/u)

  dispose()
  assert.equal(document.querySelector('style[data-dsc-right-panel-markdown]'), null)
})

test('the Files tree draws one hierarchy guide per open level, on the level itself', () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-files-root>
        <div class="header"><span>Files</span></div>
        <div data-files-body>
          <ul>
            <li data-files-entry="directory" data-files-path="src">
              <button type="button" aria-expanded="true">src</button>
              <ul>
                <li data-files-entry="directory" data-files-path="src/app">
                  <button type="button" aria-expanded="false">app</button>
                </li>
                <li data-files-entry="file" data-files-path="src/app.ts"><button type="button">app.ts</button></li>
              </ul>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const dispose = activateTheme({ effect() {} }, { document, logger, features: [rightPanelFeature], host: {} })

  // The host nests a directory's children in the `<ul>` after its row, so the
  // guide belongs to that level and to nothing else: the root list is not a
  // level and takes no line, and a level that is closed has no height to draw in.
  const levels = [...document.querySelectorAll('[data-files-body] [data-files-entry="directory"] > ul')]
  assert.equal(levels.length, 1)
  assert.equal(levels[0]?.parentElement?.getAttribute('data-files-path'), 'src')

  const tree = document.querySelector('style[data-dsc-right-panel-tree]')
  assert.notEqual(tree, null)
  const css = tree?.textContent ?? ''
  assert.match(css, /\[data-files-entry="directory"\] > ul::before/)
  // The line drops from the parent row's disclosure mark, inside the host's own
  // 18px step, and takes the pane's hairline ink — no colour of its own.
  assert.match(css, /left: calc\(3px \+ var\(--dsc-rp-files-glyph-size\) \/ 2\)/)
  assert.match(css, /background: var\(--dsc-rp-border\)/)
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i)
  assert.doesNotMatch(css, /\._[A-Za-z0-9]+_/)

  /* The takeover motion is this repo's own extension too: one transition on the
     tree's strip and on the document's offset, both gated by the mark the pane
     layer holds, and neither under a reduced-motion preference. */
  const motion = document.querySelector('style[data-dsc-right-panel-motion]')
  assert.notEqual(motion, null)
  const motionCss = motion?.textContent ?? ''
  assert.match(motionCss, /\[data-dsc-pane-motion\] \[data-dsc-pane-tree\]/)
  assert.match(motionCss, /transition: width 0\.2s/)
  assert.match(motionCss, /\[data-dsc-pane-preview\] > :nth-child\(2\)/)
  assert.match(motionCss, /transition: padding-left 0\.2s/)
  assert.match(motionCss, /@media \(prefers-reduced-motion: reduce\)/)
  assert.doesNotMatch(motionCss, /#[0-9a-f]{3,8}\b/i)

  dispose()
  assert.equal(document.querySelector('style[data-dsc-right-panel-tree]'), null)
  assert.equal(document.querySelector('style[data-dsc-right-panel-motion]'), null)
})

test('a host without floating panes keeps the card and installs no pane layer', () => {
  const dom = panelDocument()
  const document = dom.window.document
  const dispose = activateTheme({ effect() {} }, { document, logger, features: [rightPanelFeature], host: {} })

  assert.equal(document.querySelector('[data-dsc-panes]'), null)
  assert.equal(document.querySelector('[data-dsc-pane]'), null)
  dispose()
})

test('the pane layer installs nothing when the port cannot float a tab', () => {
  const dom = panelDocument()
  const document = dom.window.document
  const port: SidebarRightPort = {
    openTabs: { getSnapshot: () => [] },
    openTab() {},
    focus() {},
  }
  const dispose = mountRightPanes(port, document, report)
  assert.equal(document.querySelector('[data-dsc-panes]'), null)
  dispose()
})

function pageDocument() {
  return new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-files-page>
        <div class="header">
          <span data-files-path="D:\\dsh-deepclaude">D:\\dsh-deepclaude</span>
          <button type="button" data-files-reload>reload</button>
        </div>
        <div data-files-content>
          <div data-files-root>
            <div data-files-body>
              <div data-files-entry="file" data-files-path="README.md"><button>README.md</button></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </body></html>`)
}

test('the Files pane adopts the host Files page header above the navigator', () => {
  const dom = pageDocument()
  const document = dom.window.document
  const dispose = mountFilesPane(document, report)

  const root = document.querySelector<HTMLElement>('[data-files-root]')
  const header = document.querySelector<HTMLElement>(`[${HEADER_ATTRIBUTE}]`)
  assert.notEqual(root, null)
  assert.notEqual(header, null)
  assert.equal(header?.parentElement?.getAttribute('data-files-page'), '')
  assert.equal(header?.querySelector(`[${TOGGLE_ATTRIBUTE}]`), header?.children[0])
  assert.equal(header?.querySelector(`[${FIELD_ATTRIBUTE}]`), header?.children[1])
  // The path label stays in the host row; the sheet hides it visually.
  assert.notEqual(header?.querySelector('[data-files-path]'), null)
  assert.equal(root?.querySelector(`[${TOGGLE_ATTRIBUTE}]`), null)

  header?.querySelector<HTMLElement>(`[${TOGGLE_ATTRIBUTE}]`)?.click()
  assert.equal(root?.hasAttribute(TREE_ATTRIBUTE), true)
  document.querySelector<HTMLElement>('[data-dsc-files-expand]')?.click()
  assert.equal(root?.hasAttribute(TREE_ATTRIBUTE), false)

  dispose()
  assert.equal(document.querySelector(`[${HEADER_ATTRIBUTE}]`), null)
  assert.equal(document.querySelector(`[${FIELD_ATTRIBUTE}]`), null)
  assert.equal(root?.hasAttribute(TREE_ATTRIBUTE), false)
})

test('the Files pane adds the reference filter field and narrows the tree', () => {
  const dom = panelDocument()
  const document = dom.window.document
  const dispose = mountFilesPane(document, report)

  const header = document.querySelector('.header')
  const toggle = header?.querySelector<HTMLElement>(`[${TOGGLE_ATTRIBUTE}]`)
  const field = header?.querySelector<HTMLElement>(`[${FIELD_ATTRIBUTE}]`)
  assert.notEqual(toggle, null)
  assert.notEqual(field, null)
  // The reference leads the header with the tree control, then the field.
  assert.equal(header?.children[0], toggle)
  assert.equal(header?.children[1], field)

  const input = field?.querySelector('input')
  assert.notEqual(input, null)
  if (input === null || input === undefined) return
  input.value = 'app'
  input.dispatchEvent(new dom.window.Event('input'))

  const rows = [...document.querySelectorAll<HTMLElement>('[data-files-entry]')]
  assert.equal(rows[0]?.hasAttribute(ROW_ATTRIBUTE), false)
  assert.equal(rows[1]?.hasAttribute(ROW_ATTRIBUTE), true)

  input.value = 'nothing-matches'
  input.dispatchEvent(new dom.window.Event('input'))
  assert.equal(document.querySelector<HTMLElement>(`[${NOMATCH_ATTRIBUTE}]`)?.hidden, false)

  input.value = ''
  input.dispatchEvent(new dom.window.Event('input'))
  assert.equal(rows[1]?.hasAttribute(ROW_ATTRIBUTE), false)
  assert.equal(document.querySelector<HTMLElement>(`[${NOMATCH_ATTRIBUTE}]`)?.hidden, true)

  dispose()
  assert.equal(document.querySelector(`[${FIELD_ATTRIBUTE}]`), null)
  assert.equal(rows[1]?.hasAttribute(ROW_ATTRIBUTE), false)
})

test('the pane layer floats host tabs into tiles, then docks them on teardown', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-slot="root"><div class="frame">
      <aside class="x_sidebarCol"></aside>
      <main class="x_centerCol"></main>
      <div data-sidebar-right-session="s1">
        <div data-sidebar-right-panel="push" data-sidebar-right-open>
          <div data-dockkit-surface>
            <div data-dockkit-strip><div data-dockkit-tab><span data-dockkit-tab-title>Files</span></div></div>
            <div data-dockkit-host>
              <div data-dockkit-content="files"><div data-files-root><div data-files-body></div></div></div>
              <div data-dockkit-content="t1">Terminal</div>
            </div>
          </div>
        </div>
      </div>
    </div></div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  assert.notEqual(surface, null)
  if (surface === null) return
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect

  const records = [
    { sessionId: 's1', tabId: 'files', kind: 'files' },
    { sessionId: 's1', tabId: 't1', kind: 'terminal' },
  ] as const
  const floated: { tab: string; width: number; height: number }[] = []
  const docked: string[] = []
  const port: SidebarRightPort = {
    openTabs: { getSnapshot: () => records },
    openTab() {},
    focus() {},
    float(tab, rect) {
      floated.push({ tab, width: rect?.width ?? 0, height: rect?.height ?? 0 })
      const node = document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)
      node?.setAttribute('data-dockkit-float', `pane-${tab}`)
    },
    dock(pane) {
      docked.push(pane)
      document.querySelector(`[data-dockkit-float="${pane}"]`)?.removeAttribute('data-dockkit-float')
    },
  }

  // The ported layer reads the browser globals the plugin runs with.
  const scope = globalThis as unknown as Record<string, unknown>
  const globals = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node'] as const
  const saved = globals.map(name => [name, scope[name]] as const)
  const failures: unknown[] = []
  const capture = (error: unknown) => { failures.push(error) }
  scope.window = dom.window
  scope.document = document
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.HTMLElement = dom.window.HTMLElement
  scope.Node = dom.window.Node
  let dispose = () => {}
  try {
    dispose = mountRightPanes(port, document, capture)
    await new Promise(resolve => setTimeout(resolve, 30))

    assert.deepEqual(failures, [])
    assert.deepEqual(floated.map(item => item.tab).sort(), ['files', 't1'])
    assert.ok(floated.every(item => item.width > 0 && item.height > 0))
    assert.equal(surface.hasAttribute('data-dsc-panes'), true)

    const panes = [...document.querySelectorAll<HTMLElement>('[data-dsc-pane]')]
    assert.equal(panes.length, 2)
    const rect = (pane: HTMLElement) => ({
      left: Number.parseFloat(pane.style.getPropertyValue('--dsc-rp-pane-left')),
      top: Number.parseFloat(pane.style.getPropertyValue('--dsc-rp-pane-top')),
      width: Number.parseFloat(pane.style.getPropertyValue('--dsc-rp-pane-width')),
      height: Number.parseFloat(pane.style.getPropertyValue('--dsc-rp-pane-height')),
    })
    const rects = panes.map(rect)
    const inside = (item: ReturnType<typeof rect>) => item.left >= box.left
      && item.top >= box.top
      && item.left + item.width <= box.right
      && item.top + item.height <= box.bottom
    assert.ok(rects.every(inside), 'every pane stays inside the panel')
    const [first, second] = rects
    assert.ok(first !== undefined && second !== undefined)
    if (first !== undefined && second !== undefined) {
      // Two tabs tile without overlapping: they differ on one axis and share the other.
      const stacked = first.top !== second.top && first.left === second.left
      const sideBySide = first.left !== second.left && first.top === second.top
      assert.ok(stacked || sideBySide, 'panes are tiled, not stacked on each other')
      assert.ok(first.width * first.height > 0 && second.width * second.height > 0)
    }

    const seams = [...document.querySelectorAll<HTMLElement>('[data-dsc-pane-seam]')]
    assert.ok(seams.length >= 1)
    assert.ok(seams.every(seam => seam.getAttribute('role') === 'separator'))
    assert.ok(seams.every(seam => Number(seam.getAttribute('aria-valuenow')) > 0))
  } finally {
    dispose()
    for (const [name, value] of saved) scope[name] = value
  }

  assert.deepEqual(docked.sort(), ['pane-files', 'pane-t1'])
  assert.equal(surface.hasAttribute('data-dsc-panes'), false)
})

test('the tree control hides the tree and its label follows the state', () => {
  const dom = panelDocument()
  const document = dom.window.document
  const dispose = mountFilesPane(document, report)

  const root = document.querySelector('[data-files-root]')
  const toggle = document.querySelector<HTMLElement>(`[${TOGGLE_ATTRIBUTE}]`)
  assert.equal(toggle?.getAttribute('aria-expanded'), 'true')

  toggle?.click()
  assert.equal(root?.hasAttribute(TREE_ATTRIBUTE), true)
  assert.equal(toggle?.getAttribute('aria-expanded'), 'false')

  document.querySelector<HTMLElement>(`[data-dsc-files-expand]`)?.click()
  assert.equal(root?.hasAttribute(TREE_ATTRIBUTE), false)
  assert.equal(toggle?.getAttribute('aria-expanded'), 'true')

  dispose()
})

test('a drag past the end of the tree travel collapses the tree, and the Files control reopens it', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-session="s1">
      <div data-sidebar-right-panel="push" data-sidebar-right-open>
        <div data-dockkit-surface>
          <div data-dockkit-content="files">
            <div data-dockkit-float-grip><span data-dockkit-float-title>Files</span><button type="button" data-dockkit-float-close>x</button></div>
            <div data-files-page>
              <div class="header">
                <span data-files-path="D:\\dsh-deepclaude">D:\\dsh-deepclaude</span>
                <button type="button" data-files-reload>reload</button>
              </div>
              <div data-files-content>
                <div data-files-root>
                  <div data-files-body>
                    <div data-files-entry="file" data-files-path="src/app.ts"><button>app.ts</button></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div data-dockkit-content="p1">
            <div data-dockkit-float-grip><span data-dockkit-float-title>app.ts</span><button type="button" data-dockkit-float-close>x</button></div>
            <div data-textpreview-path="src/app.ts"></div>
          </div>
        </div>
      </div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  assert.notEqual(surface, null)
  if (surface === null) return
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect

  const records = [
    { sessionId: 's1', tabId: 'files', kind: 'files' },
    { sessionId: 's1', tabId: 'p1', kind: 'text', contentId: 'dsh-resource://file/session/s1/src/app.ts' },
  ] as const
  const port: SidebarRightPort = {
    openTabs: { getSnapshot: () => records },
    openTab() {},
    focus() {},
    float(tab) {
      document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.setAttribute('data-dockkit-float', `pane-${tab}`)
    },
    dock(pane) {
      document.querySelector(`[data-dockkit-float="${pane}"]`)?.removeAttribute('data-dockkit-float')
    },
  }

  const scope = globalThis as unknown as Record<string, unknown>
  const globals = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node', 'AbortController', 'requestAnimationFrame', 'cancelAnimationFrame'] as const
  const saved = globals.map(name => [name, scope[name]] as const)
  const failures: unknown[] = []
  const capture = (error: unknown) => { failures.push(error) }
  scope.window = dom.window
  scope.document = document
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.HTMLElement = dom.window.HTMLElement
  scope.Node = dom.window.Node
  // The drag listener is registered with an AbortSignal, and jsdom only accepts
  // a signal from its own realm.
  scope.AbortController = dom.window.AbortController
  // jsdom paints nothing, so the chrome's frame callback is a timeout here.
  scope.requestAnimationFrame = (callback: (time: number) => void) => setTimeout(() => callback(0), 0)
  scope.cancelAnimationFrame = (handle: number) => clearTimeout(handle)
  // The layer coalesces a drag into one pass per frame; jsdom has no frames
  // unless one is asked for, so the same shim answers the layer's scheduler.
  dom.window.requestAnimationFrame = (callback: (time: number) => void) => setTimeout(() => callback(0), 0) as unknown as number
  dom.window.cancelAnimationFrame = (handle: number) => clearTimeout(handle)
  const frame = () => new Promise(resolve => setTimeout(resolve, 0))
  dom.window.Element.prototype.scrollIntoView = () => {}
  let dispose = () => {}
  let disposeFiles = () => {}
  try {
    disposeFiles = mountFilesPane(document, report)
    dispose = mountRightPanes(port, document, capture)
    await new Promise(resolve => setTimeout(resolve, 30))

    const root = document.querySelector<HTMLElement>('[data-files-root]')
    const width = () => Number.parseFloat(root?.style.getPropertyValue('--dsc-rp-files-tree-width') ?? 'NaN')
    const seam = () => document.querySelector<HTMLElement>('[data-dsc-pane-seam="files:tree"]')
    assert.deepEqual(failures, [])
    const filesHeader = document.querySelector<HTMLElement>(`[${HEADER_ATTRIBUTE}]`)
    assert.notEqual(filesHeader, null)
    assert.equal(filesHeader?.querySelector(`[${TOGGLE_ATTRIBUTE}]`)?.parentElement, filesHeader)
    assert.notEqual(seam(), null)
    // 600px card at the default 0.4 share.
    assert.equal(width(), 240)

    /* A synthetic pointer: jsdom has no PointerEvent, and the layer only reads
       the pointer id and the client coordinate. */
    const pointer = (type: string, clientX: number) => {
      const event = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX })
      Object.defineProperty(event, 'pointerId', { value: 1 })
      return event
    }
    const seamX = box.x + 240 - 6
    seam()?.dispatchEvent(pointer('pointerdown', seamX))

    const near = (value: number, expected: number) => assert.ok(Math.abs(value - expected) < 0.01, `${value} is not ${expected}`)

    // Travel inside the range still resizes: 240px down to the 140px floor.
    dom.window.dispatchEvent(pointer('pointermove', seamX - 80))
    await frame()
    assert.equal(root?.hasAttribute(TREE_ATTRIBUTE), false)
    near(width(), 160)

    /* A drag delivers many moves between two paints. Each pass reads layout
       after the previous pass wrote it, so the layer has to read the surface
       once per frame, not once per move. */
    let reads = 0
    const measure = surface.getBoundingClientRect.bind(surface)
    surface.getBoundingClientRect = (() => { reads += 1; return measure() }) as typeof surface.getBoundingClientRect
    for (let step = 1; step <= 5; step += 1) dom.window.dispatchEvent(pointer('pointermove', seamX - 80 - step))
    await frame()
    assert.equal(reads, 1, 'five moves in one task read the surface once')
    surface.getBoundingClientRect = measure as typeof surface.getBoundingClientRect

    // Past the floor the travel used to end; now it ends the tree.
    dom.window.dispatchEvent(pointer('pointermove', seamX - 120))
    await frame()
    assert.equal(root?.hasAttribute(TREE_ATTRIBUTE), true)
    assert.equal(width(), 0)
    assert.equal(seam(), null, 'a collapsed tree leaves no dead seam behind')
    /* The takeover is drawn rather than switched: the layer marks the surface
       for one transition, and only when the tree's own state flips. */
    assert.equal(surface?.hasAttribute('data-dsc-pane-motion'), true)

    // The caption control (the menu item clicks the same toggle) is the way back.
    const chip = document.querySelector<HTMLElement>('[data-dsc-files-switch]')
    assert.equal(chip?.getAttribute('aria-expanded'), 'false')
    chip?.click()
    await frame()
    assert.equal(root?.hasAttribute(TREE_ATTRIBUTE), false)
    // Reopening returns to the width the drag last held, which the extra moves
    // in the coalescing check pulled down to 155px.
    near(width(), 155)
    assert.notEqual(seam(), null)
    assert.equal(surface?.hasAttribute('data-dsc-pane-motion'), true)

    // The mark leaves with the transition, so a drag or a resize that follows
    // moves the same boxes frame for frame.
    await new Promise(resolve => setTimeout(resolve, 320))
    assert.equal(surface?.hasAttribute('data-dsc-pane-motion'), false)

    /* A narrower card raises the floor above the share the last drag left
       behind. The seam then measures the next pull from the width it draws,
       so a rightward pull still grows the tree instead of ending the drag. */
    box.width = 400
    box.right = box.x + 400
    dom.window.dispatchEvent(new dom.window.Event('resize'))
    await new Promise(resolve => setTimeout(resolve, 30))
    near(width(), 140)
    const narrowX = box.x + 140 - 6
    seam()?.dispatchEvent(pointer('pointerdown', narrowX))
    dom.window.dispatchEvent(pointer('pointermove', narrowX + 6))
    await frame()
    assert.equal(root?.hasAttribute(TREE_ATTRIBUTE), false, 'a rightward pull never collapses the tree')
    near(width(), 146)
    dom.window.dispatchEvent(pointer('pointerup', narrowX + 6))
  } finally {
    dispose()
    disposeFiles()
    for (const [name, value] of saved) scope[name] = value
  }
})

test('a press on the card edge starts the host drag, a press inside the card does not', () => {
  const dom = panelDocument()
  const document = dom.window.document
  const panel = document.querySelector<HTMLElement>('[data-sidebar-right-panel]')
  const card = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  assert.ok(panel)
  assert.ok(card)

  /* jsdom lays nothing out, so the card gets the box the host gives it: a 400px
     column whose left edge is the track's edge, plus the inset the theme puts
     between that edge and the line a reader sees. */
  const box = { x: 1240, y: 100, left: 1240, top: 100, right: 1640, bottom: 900, width: 400, height: 800 }
  panel.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as typeof panel.getBoundingClientRect
  panel.style.paddingLeft = '8px'

  /* The host's handle, an 8px band centred on that same edge, answering the way
     the host's own handler does: it takes the press. */
  const handle = document.createElement('div')
  handle.setAttribute('data-side', 'rightbar')
  document.body.append(handle)
  const taken: PointerEvent[] = []
  handle.addEventListener('pointerdown', event => {
    taken.push(event as PointerEvent)
    event.preventDefault()
  })

  const dispose = mountPanelSeam(document, report)
  const press = (clientX: number, clientY = 500) =>
    card.dispatchEvent(
      new dom.window.PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        buttons: 1,
        pointerId: 7,
        clientX,
        clientY,
      }),
    )

  // 1248 is the line a reader sees: the card's left edge plus its inset.
  assert.equal(press(1249), false, 'the edge press is taken, not delivered to the card')
  assert.equal(taken.length, 1, 'the edge press reaches the host handle')
  assert.equal(taken[0]?.pointerId, 7, 'the host captures the pointer the reader is holding')
  assert.equal(taken[0]?.clientX, 1249)

  // 40px inside the card is an ordinary press and stays the card's.
  assert.equal(press(1280), true)
  assert.equal(taken.length, 1)

  // So is a press in the edge's column above the card.
  assert.equal(press(1249, 40), true)
  assert.equal(taken.length, 1)

  // A closed panel draws no edge to drag.
  panel.removeAttribute('data-sidebar-right-open')
  assert.equal(press(1249), true)
  assert.equal(taken.length, 1)
  panel.setAttribute('data-sidebar-right-open', '')

  dispose()
  assert.equal(press(1249), true, 'teardown takes the seam with it')
  assert.equal(taken.length, 1)
})

test('a panel without a host handle keeps its own presses', () => {
  const dom = panelDocument()
  const document = dom.window.document
  const panel = document.querySelector<HTMLElement>('[data-sidebar-right-panel]')
  const card = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  assert.ok(panel)
  assert.ok(card)
  const box = { x: 1240, y: 100, left: 1240, top: 100, right: 1640, bottom: 900, width: 400, height: 800 }
  panel.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as typeof panel.getBoundingClientRect

  /* No handle in the document means no track to drag — a full-screen panel, or a
     host build that keeps the panel out of the grid. The press is not taken. */
  const dispose = mountPanelSeam(document, report)
  const pass = card.dispatchEvent(
    new dom.window.PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: 1249, clientY: 500 }),
  )
  assert.equal(pass, true)
  dispose()
})

