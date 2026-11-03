import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { rightFilesFeature } from '../src/client/features/right-files/mount.ts'
import { DEFAULT_FEATURE_FLAGS, FEATURE_TOGGLES } from '../src/client/contracts/settings.ts'
import { ACTIVE_FILE_ATTRIBUTE, ANCESTOR_FILE_ATTRIBUTE, BREADCRUMB_ATTRIBUTE, FILE_OPEN_ATTRIBUTE, TREE_DOCK_ATTRIBUTE, TREE_WIDTH_PROPERTY, mountFileWorkbench, syncFileWorkbench } from '../src/client/compat/file-workbench.ts'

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

function editorDocument() {
  return new JSDOM(`<!doctype html><html><head></head><body data-dsh-deepclaude="true">
    <aside data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-dockkit-surface>
        <section data-dockkit-pane>
          <div data-dockkit-strip>
            <div data-dockkit-tab data-active="true">
              <span data-dockkit-tab-title><svg></svg>README.md</span>
            </div>
          </div>
          <div data-dockkit-content>
            <div data-dsh-native-tab-host>
              <div class="nArs4W_editor">
                <div class="nArs4W_editorHeader">
                  <input class="nArs4W_editorPathInput" value="README.md">
                  <div class="nArs4W_editorModeToggle"><button class="nArs4W_editorModeButton nArs4W_editorModeActive">预览</button></div>
                  <button aria-label="保存"></button>
                </div>
                <div class="nArs4W_editorBody">
                  <div class="nArs4W_editorMain">
                    <div class="nArs4W_editorMd" data-dsh-md-surface><h1>Memoria</h1><p>Body</p><pre><code>const x = 1</code></pre></div>
                  </div>
                  <div class="nArs4W_editorTreePanel">
                    <div class="nArs4W_editorTreeSearch"><input class="nArs4W_editorSearchInput"></div>
                    <div class="nArs4W_explorerBody"><div class="nArs4W_explorerRow"><span class="nArs4W_explorerName">README.md</span></div></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </aside>
    <aside data-sidebar-right-panel="push">
      <div data-files-root><div data-files-path>src</div><div data-files-body><div data-files-entry="file" data-files-path="src/a.ts"><button>A.ts</button></div></div></div>
      <div data-document-preview><div data-textpreview-body><div data-textpreview-line>const x = 1</div></div></div>
    </aside>
  </body></html>`).window.document
}

test('file workbench styles the real Better Sidebar editor and the native Files fallback', () => {
  const document = editorDocument()
  const harness = createHarness()
  const header = document.querySelector('.nArs4W_editorHeader')
  const surface = document.querySelector('[data-dsh-md-surface]')
  const row = document.querySelector('[data-files-entry]')

  const dispose = activateTheme(harness.ctx, {
    document,
    features: [rightFilesFeature],
    host: {},
    logger: harness.logger,
  })

  const style = document.querySelector('style[data-dsc-right-files-style]')
  assert.ok(style)
  const css = style.textContent ?? ''
  assert.match(css, /\[data-dsh-native-tab-host\]/)
  assert.match(css, /\[class\*="editorHeader"\]/)
  assert.match(css, /\[class\*="explorerRow"\]/)
  assert.match(css, /\[data-dsh-md-surface\]/)
  assert.match(css, /\[data-files-root\]/)
  assert.match(css, /\[data-document-preview\]/)
  assert.match(css, /container-type: inline-size/)
  assert.match(css, /@container \(max-width: 560px\)/)
  assert.match(css, /\[class\*="editorTreeDock"\]/)
  assert.match(css, /flex-direction: row-reverse/)
  assert.match(css, /data-dsc-active-file="true"/)
  assert.match(css, /data-dsc-breadcrumb/)
  assert.match(css, /--dsc-preview-font-size/)
  assert.match(css, /--dsc-file-row-height/)
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i)
  assert.equal(document.querySelector('.nArs4W_editorHeader'), header)
  assert.equal(document.querySelector('[data-dsh-md-surface]'), surface)
  assert.equal(document.querySelector('[data-files-entry]'), row)

  dispose()
  assert.equal(document.querySelector('style[data-dsc-right-files-style]'), null)
  assert.equal(document.querySelector('.nArs4W_editorHeader'), header)
  assert.equal(document.querySelector('[data-dsh-md-surface]'), surface)
})

test('file workbench is a default-on feature toggle', () => {
  const toggle = FEATURE_TOGGLES.find(item => item.id === 'right-files')
  assert.ok(toggle)
  assert.equal(toggle.label, 'File workbench')
  assert.equal(toggle.labelZh, '文件工作台')
  assert.equal(DEFAULT_FEATURE_FLAGS['right-files'], true)
})

test('file workbench follows the active file tab and marks its tree row', () => {
  const document = new JSDOM(`<!doctype html><html><head></head><body>
    <aside data-sidebar-right-panel="push">
      <div data-dockkit-strip>
        <div data-dockkit-tab="tab-files" aria-selected="false"><span data-dockkit-tab-title>文件</span></div>
        <div data-dockkit-tab="tab-file" aria-selected="true"><span data-dockkit-tab-title>README.md</span></div>
      </div>
      <div data-dockkit-content="tab-files"><div class="nArs4W_editorTreePanel"></div></div>
      <div data-dockkit-content="tab-file">
        <div data-dsh-native-tab-host>
          <div class="nArs4W_editorHeader"><input class="nArs4W_editorPathInput" title="D:\\repo\\src\\a.ts" value="src/a.ts"></div>
        </div>
      </div>
      <div class="nArs4W_explorerRow" title="D:\\repo"><span class="nArs4W_explorerName">repo</span></div>
      <div class="nArs4W_explorerRow nArs4W_explorerDir" title="D:\\repo\\src"><span class="nArs4W_explorerName">src</span></div>
      <div class="nArs4W_explorerRow" title="D:\\repo\\src\\a.ts"><span class="nArs4W_explorerName">a.ts</span></div>
    </aside>
  </body></html>`).window.document
  const panel = document.querySelector('[data-sidebar-right-panel]')
  const row = [...document.querySelectorAll('.nArs4W_explorerRow')]
    .find(node => node.getAttribute('title') === 'D:\\repo\\src\\a.ts')
  const dir = [...document.querySelectorAll('.nArs4W_explorerRow')]
    .find(node => node.getAttribute('title') === 'D:\\repo\\src')
  assert.ok(panel)
  assert.ok(row)
  assert.ok(dir)

  syncFileWorkbench(document)
  assert.equal(panel.getAttribute(FILE_OPEN_ATTRIBUTE), 'true')
  assert.equal(row.getAttribute(ACTIVE_FILE_ATTRIBUTE), 'true')
  assert.equal(dir.getAttribute(ANCESTOR_FILE_ATTRIBUTE), 'true')
  assert.equal(document.querySelector(`[${BREADCRUMB_ATTRIBUTE}]`)?.textContent, 'src/a.ts')
  /* The path takes the header's own first seat rather than a bar above it. */
  const header = document.querySelector('.nArs4W_editorHeader')
  assert.equal(header?.firstElementChild?.getAttribute(BREADCRUMB_ATTRIBUTE), '')
  assert.equal(document.querySelector(`[${BREADCRUMB_ATTRIBUTE}]`)?.getAttribute('title'), 'D:\\repo\\src\\a.ts')

  document.querySelector('[data-dockkit-tab="tab-files"]')?.setAttribute('aria-selected', 'true')
  document.querySelector('[data-dockkit-tab="tab-file"]')?.setAttribute('aria-selected', 'false')
  syncFileWorkbench(document)
  assert.equal(panel.getAttribute(FILE_OPEN_ATTRIBUTE), null)
  assert.equal(row.getAttribute(ACTIVE_FILE_ATTRIBUTE), null)
  assert.equal(dir.getAttribute(ANCESTOR_FILE_ATTRIBUTE), null)
  assert.equal(document.querySelector(`[${BREADCRUMB_ATTRIBUTE}]`), null)
})

test('file workbench drags the left-docked tree towards the pointer', () => {
  const window = new JSDOM(`<!doctype html><html><head></head><body>
    <aside data-sidebar-right-panel="push">
      <div data-dsh-native-tab-host>
        <div class="nArs4W_editorBody">
          <div class="nArs4W_editorMain"></div>
          <div class="nArs4W_editorTreeDock">
            <div class="nArs4W_editorTreeResize"></div>
            <div class="nArs4W_editorTreePanel"></div>
          </div>
        </div>
      </div>
    </aside>
  </body></html>`).window
  const document = window.document
  const dock = document.querySelector<HTMLElement>('.nArs4W_editorTreeDock')
  const handle = document.querySelector<HTMLElement>('.nArs4W_editorTreeResize')
  assert.ok(dock)
  assert.ok(handle)
  /* jsdom lays nothing out, so the dock's own measured width is stubbed. */
  dock.getBoundingClientRect = () => ({ width: 240 }) as DOMRect

  let hostSawPointerDown = false
  handle.addEventListener('pointerdown', () => { hostSawPointerDown = true })

  const dispose = mountFileWorkbench(document, () => {})

  handle.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: 500 }))
  assert.equal(hostSawPointerDown, false, 'the host gesture must not start')
  assert.equal(dock.getAttribute(TREE_DOCK_ATTRIBUTE), 'true')
  assert.equal(dock.style.getPropertyValue(TREE_WIDTH_PROPERTY), '240px')

  /* A left dock widens as the pointer moves right. */
  window.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true, clientX: 560 }))
  assert.equal(dock.style.getPropertyValue(TREE_WIDTH_PROPERTY), '300px')

  /* The host's own 160–480 range still bounds the gesture. */
  window.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true, clientX: 900 }))
  assert.equal(dock.style.getPropertyValue(TREE_WIDTH_PROPERTY), '480px')

  window.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, clientX: 900 }))
  window.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true, clientX: 100 }))
  assert.equal(dock.style.getPropertyValue(TREE_WIDTH_PROPERTY), '480px', 'the gesture ends on release')

  dispose()
})

test('a reopened tree dock returns to the width the reader dragged', () => {
  const window = new JSDOM(`<!doctype html><html><head></head><body>
    <aside data-sidebar-right-panel="push">
      <div data-dockkit-tab="tab-file" aria-selected="true"></div>
      <div data-dockkit-content="tab-file">
        <div data-dsh-native-tab-host>
          <div class="nArs4W_editorHeader"><input class="nArs4W_editorPathInput" title="D:\\repo\\a.md" value="a.md"></div>
          <div class="nArs4W_editorBody">
            <div class="nArs4W_editorMain"></div>
            <div class="nArs4W_editorTreeDock"><div class="nArs4W_editorTreeResize"></div></div>
          </div>
        </div>
      </div>
    </aside>
  </body></html>`).window
  const document = window.document
  const panel = document.querySelector('[data-sidebar-right-panel]')
  const dock = document.querySelector<HTMLElement>('.nArs4W_editorTreeDock')
  const handle = document.querySelector<HTMLElement>('.nArs4W_editorTreeResize')
  assert.ok(panel)
  assert.ok(dock)
  assert.ok(handle)
  dock.getBoundingClientRect = () => ({ width: 240 }) as DOMRect

  const dispose = mountFileWorkbench(document, () => {})
  handle.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: 500 }))
  window.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true, clientX: 560 }))
  window.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, clientX: 560 }))
  assert.equal(dock.style.getPropertyValue(TREE_WIDTH_PROPERTY), '300px')

  /* Closing and reopening the tree builds a fresh dock at the host's own
     width; the panel's rail width is re-applied on the next sync. */
  dock.remove()
  const reopened = document.createElement('div')
  reopened.className = 'nArs4W_editorTreeDock'
  reopened.innerHTML = '<div class="nArs4W_editorTreeResize"></div>'
  document.querySelector('.nArs4W_editorBody')?.append(reopened)
  syncFileWorkbench(document)
  assert.equal(reopened.getAttribute(TREE_DOCK_ATTRIBUTE), 'true')
  assert.equal(reopened.style.getPropertyValue(TREE_WIDTH_PROPERTY), '300px')

  dispose()
})

test('file workbench observer removes its markers on teardown', () => {
  const document = new JSDOM(`<!doctype html><html><head></head><body>
    <aside data-sidebar-right-panel="push">
      <div data-dockkit-tab="tab-file" aria-selected="true"></div>
      <div data-dockkit-content="tab-file"><div data-dsh-native-tab-host><input class="nArs4W_editorPathInput" title="D:\\repo\\a.ts" value="a.ts"></div></div>
    </aside>
  </body></html>`).window.document
  const dispose = mountFileWorkbench(document, () => {})
  const panel = document.querySelector('[data-sidebar-right-panel]')
  assert.equal(panel?.getAttribute(FILE_OPEN_ATTRIBUTE), 'true')
  assert.ok(document.querySelector(`[${BREADCRUMB_ATTRIBUTE}]`))

  dispose()
  assert.equal(panel?.getAttribute(FILE_OPEN_ATTRIBUTE), null)
  assert.equal(document.querySelector(`[${BREADCRUMB_ATTRIBUTE}]`), null)
})
