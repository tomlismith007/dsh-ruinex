import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeLogger } from '../src/client/activation.ts'
import { rightPanelFeature } from '../src/client/features/right-panel/mount.ts'
import { mountPanelSeam } from '../src/client/features/right-panel/panel-seam.ts'
import { FIELD_ATTRIBUTE, HEADER_ATTRIBUTE, NOMATCH_ATTRIBUTE, ROW_ATTRIBUTE, TOGGLE_ATTRIBUTE, TREE_ATTRIBUTE, mountFilesPane } from '../src/client/features/right-panel/files-pane.ts'
import { mountPaneChrome } from '../src/client/features/right-panel/pane-chrome.ts'
import { mountRightPanes } from '../src/client/features/right-panel/right-panes.ts'
import { PANE_STATE_ATTRIBUTE } from '../src/client/features/right-panel/pane-state.ts'
import { PREVIEW_TREE_STATE_ATTRIBUTE } from '../src/client/features/right-panel/preview-tree-state.ts'
import { BROWSER_ACTION_STATE_ATTRIBUTE, BROWSER_ACTION_REASON_ATTRIBUTE } from '../src/client/features/right-panel/browser-action-state.ts'
import {
  PREVIEW_TREE_MOTION_ATTRIBUTE,
  PREVIEW_TREE_SOURCE_ATTRIBUTE,
  PREVIEW_TREE_SWITCH_ATTRIBUTE,
  mountPreviewTreeSide,
} from '../src/client/features/right-panel/preview-tree-side.ts'
import type { SidebarRightPort, SidebarTabRecord } from '../src/client/contracts/right-panel.ts'
import { recordingPort } from './support/port-double.ts'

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
              <div class="header"><span data-files-path>Files</span></div>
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

test('the right panel mounts its card and chrome sheets without a document Markdown override', () => {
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
  assert.equal(document.querySelector('style[data-dsc-right-panel-markdown]'), null)

  dispose()
  assert.equal(document.querySelector('style[data-dsc-right-panel-frame]'), null)
  assert.equal(document.querySelector('style[data-dsc-right-panel-style]'), null)
  assert.equal(document.querySelector('style[data-dsc-right-panel-files-header]'), null)
})

test('the preview navigator is dressed on the leading edge in host and theme modes', () => {
  const dom = panelDocument()
  const document = dom.window.document
  const dispose = activateTheme({ effect() {} }, { document, logger, features: [rightPanelFeature], host: {} })

  const css = document.querySelector('style[data-dsc-right-panel-files-header]')?.textContent ?? ''
  assert.match(css, /\[data-sidebar-right-panel\] \[data-textpreview-content\] > \[data-files-navigator\]/u)
  assert.match(css, /order: -1/u)
  assert.match(css, /border-right: 1px solid var\(--dsc-rp-border\)/u)
  assert.match(css, /\[data-files-navigator-mode="push"\],[\s\S]*position: relative/u)
  assert.match(css, /width: var\(--dsc-preview-tree-width, var\(--files-navigator-width\)\)/u)
  assert.match(css, /\[data-dsc-preview-tree-switch\]/u)
  assert.match(css, /\[data-dsc-preview-tree-motion="closing"\]/u)
  assert.match(css, /dsc-preview-tree-cover-in 280ms/u)
  assert.doesNotMatch(css, /\[data-dsc-preview-tree-toggle\]/u)
  assert.doesNotMatch(css, /\[data-dsc-files-navigator="theme"\]/u)

  dispose()
})

test('the Files tree leaves the host file-type artwork alone', () => {
  const dom = panelDocument()
  const document = dom.window.document
  const dispose = activateTheme({ effect() {} }, { document, logger, features: [rightPanelFeature], host: {} })

  const css = document.querySelector('style[data-dsc-right-panel-style]')?.textContent ?? ''
  assert.doesNotMatch(css, /\[data-files-entry="file"\][\s\S]*?> svg \{[^}]*display: none/u)
  assert.doesNotMatch(css, /\[data-files-entry="directory"\][\s\S]*?::before \{[^}]*mask:/u)
  assert.doesNotMatch(css, /--dsc-rp-icon-file(?:-code)?:/u)

  dispose()
})

test('the leading preview tree keeps the host resize direction', () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><body>
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-textpreview-content>
        <div data-textpreview-document></div>
        <aside data-files-navigator="pane" data-files-navigator-mode="push" data-files-root="D:\\repo">
          <div data-files-navigator-resize></div>
          <div data-files-body></div>
        </aside>
      </div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const seam = document.querySelector<HTMLElement>('[data-files-navigator-resize]')
  assert.notEqual(seam, null)
  if (seam === null) return

  let width = 260
  let origin = 0
  seam.addEventListener('pointerdown', event => { origin = (event as PointerEvent).clientX })
  seam.addEventListener('pointermove', event => { width = width + origin - (event as PointerEvent).clientX })
  seam.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') width += 20
    else if (event.key === 'ArrowLeft') width -= 20
  })

  const dispose = mountPreviewTreeSide(document)
  const pointer = (type: string, clientX: number) => {
    const event = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX })
    Object.defineProperty(event, 'pointerId', { value: 1 })
    return event
  }

  seam.dispatchEvent(pointer('pointerdown', 300))
  seam.dispatchEvent(pointer('pointermove', 340))
  assert.equal(width, 300, 'dragging the leading tree right widens it through the host handler')

  seam.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
  assert.equal(width, 320, 'the left arrow is mirrored to the host right arrow on a leading tree')

  assert.doesNotThrow(() => {
    document.body.dispatchEvent(pointer('pointerdown', 200))
    document.body.dispatchEvent(pointer('pointermove', 240))
  }, 'a pointer stream outside the navigator seam is left alone')

  dispose()
})

test('the preview tree narrows to 120px before animating the cover, and the Files tab reopens it', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-dockkit-pane>
        <div data-dockkit-strip>
          <div data-dockkit-tab data-dsc-files-tab aria-selected="true"><span data-dockkit-tab-title><span data-dsc-files-mark></span>Files</span></div>
        </div>
        <div data-dockkit-content="preview">
          <button type="button" data-files-navigator-toggle aria-expanded="true">Hide file tree</button>
          <div data-textpreview-content>
            <div data-textpreview-document></div>
            <aside data-files-navigator="pane" data-files-navigator-mode="push" data-files-root="D:\\repo">
              <div data-files-navigator-resize role="separator" aria-valuemin="180" aria-valuemax="400" aria-valuenow="260"></div>
              <div data-files-body></div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const source = document.querySelector<HTMLButtonElement>('[data-files-navigator-toggle]')
  const navigator = document.querySelector<HTMLElement>('[data-files-navigator]')
  const seam = document.querySelector<HTMLElement>('[data-files-navigator-resize]')
  const mark = document.querySelector<HTMLElement>('[data-dsc-files-mark]')
  const panel = document.querySelector<HTMLElement>('[data-sidebar-right-panel]')
  const tab = document.querySelector<HTMLElement>('[data-dsc-files-tab]')
  const content = document.querySelector<HTMLElement>('[data-dockkit-content="preview"]')
  assert.ok(source)
  assert.ok(navigator)
  assert.ok(seam)
  assert.ok(mark)
  assert.ok(panel)
  assert.ok(tab)
  assert.ok(content)
  if (source === null || navigator === null || seam === null || mark === null || panel === null || tab === null || content === null) return

  let width = 260
  let origin = 0
  seam.addEventListener('pointerdown', event => { origin = (event as PointerEvent).clientX })
  seam.addEventListener('pointermove', event => {
    width = Math.max(180, Math.min(400, width + origin - (event as PointerEvent).clientX))
    seam.setAttribute('aria-valuenow', String(width))
  })
  source.addEventListener('click', () => {
    const open = source.getAttribute('aria-expanded') !== 'true'
    source.setAttribute('aria-expanded', String(open))
    navigator.hidden = !open
  })

  const dispose = mountPreviewTreeSide(document, report)
  const pointer = (type: string, clientX: number) => {
    const event = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX })
    Object.defineProperty(event, 'pointerId', { value: 1 })
    return event
  }

  seam.dispatchEvent(pointer('pointerdown', 400))
  seam.dispatchEvent(pointer('pointermove', 330))
  assert.equal(width, 190, 'travel inside the host range still resizes')
  assert.equal(navigator.hidden, false)
  assert.equal(navigator.style.getPropertyValue('--dsc-preview-tree-width'), '', 'above the host floor the host owns the width')

  seam.dispatchEvent(pointer('pointermove', 319))
  assert.equal(source.getAttribute('aria-expanded'), 'true', 'the theme can carry the tree below the host floor')
  assert.equal(panel.hasAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE), false)
  assert.equal(navigator.style.getPropertyValue('--dsc-preview-tree-width'), '179px')
  assert.equal(content.style.getPropertyValue('--dsc-preview-tree-width'), '179px', 'the content carries the width across a navigator remount')
  assert.equal(width, 190, 'the host stops receiving moves once the theme takes the narrow band')

  seam.dispatchEvent(pointer('pointermove', 261))
  assert.equal(navigator.style.getPropertyValue('--dsc-preview-tree-width'), '121px')
  assert.equal(panel.hasAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE), false)

  seam.dispatchEvent(pointer('pointermove', 260))
  assert.equal(navigator.style.getPropertyValue('--dsc-preview-tree-width'), '120px')
  assert.equal(panel.hasAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE), false)

  seam.dispatchEvent(pointer('pointermove', 258))
  assert.equal(source.getAttribute('aria-expanded'), 'true', 'the host waits for the closing motion at the theme floor')
  assert.equal(navigator.hidden, false)
  assert.equal(panel.getAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE), 'closing')
  assert.equal(panel.getAttribute(PREVIEW_TREE_STATE_ATTRIBUTE), 'closing')
  assert.equal(width, 190, 'the closing move is not replayed as another width')

  await new Promise(resolve => setTimeout(resolve, 320))
  assert.equal(source.getAttribute('aria-expanded'), 'false', 'the host toggle closes the tree after the motion')
  assert.equal(navigator.hidden, true)
  assert.equal(mark.getAttribute('aria-expanded'), 'false')
  assert.equal(navigator.hidden, true, 'the automatic open does not undo the drag close')
  assert.equal(panel.hasAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE), false)
  assert.equal(panel.getAttribute(PREVIEW_TREE_STATE_ATTRIBUTE), 'closed')

  tab.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }))
  assert.equal(source.getAttribute('aria-expanded'), 'true', 'the whole Files tab brings the tree back')
  assert.equal(navigator.hidden, false)
  assert.equal(mark.getAttribute('aria-expanded'), 'true')
  assert.equal(panel.getAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE), 'opening')
  assert.equal(panel.getAttribute(PREVIEW_TREE_STATE_ATTRIBUTE), 'open')
  assert.equal(navigator.style.getPropertyValue('--dsc-preview-tree-width'), '120px')

  await new Promise(resolve => setTimeout(resolve, 320))
  assert.equal(panel.hasAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE), false)
  assert.equal(panel.getAttribute(PREVIEW_TREE_STATE_ATTRIBUTE), 'open')

  seam.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
  assert.equal(navigator.style.getPropertyValue('--dsc-preview-tree-width'), '140px', 'keyboard resize continues from the theme width')

  dispose()
  assert.equal(navigator.style.getPropertyValue('--dsc-preview-tree-width'), '', 'teardown hands the width back to the host')
  assert.equal(content.style.getPropertyValue('--dsc-preview-tree-width'), '')
})

test('preview-tree click, Escape and a host remount keep one open state', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-dockkit-pane>
        <div data-dockkit-strip>
          <div data-dockkit-tab data-dsc-files-tab aria-selected="true"><span data-dockkit-tab-title><span data-dsc-files-mark></span>Files</span></div>
        </div>
        <div data-dockkit-content="preview">
          <button type="button" data-files-navigator-toggle aria-expanded="false">Show file tree</button>
          <div data-textpreview-content>
            <div data-textpreview-document></div>
            <aside data-files-navigator="pane" data-files-navigator-mode="push" data-files-root="D:\\repo" hidden>
              <div data-files-navigator-resize></div>
              <div data-files-body></div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const panel = document.querySelector<HTMLElement>('[data-sidebar-right-panel]')
  const strip = document.querySelector<HTMLElement>('[data-dockkit-strip]')
  const content = document.querySelector<HTMLElement>('[data-dockkit-content="preview"]')
  const source = document.querySelector<HTMLButtonElement>('[data-files-navigator-toggle]')
  const navigator = document.querySelector<HTMLElement>('[data-files-navigator]')
  const mark = document.querySelector<HTMLElement>('[data-dsc-files-mark]')
  assert.ok(panel)
  assert.ok(strip)
  assert.ok(content)
  assert.ok(source)
  assert.ok(navigator)
  assert.ok(mark)
  const wire = (toggle: HTMLButtonElement, tree: HTMLElement) => {
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true'
      toggle.setAttribute('aria-expanded', String(open))
      tree.hidden = !open
    })
    tree.addEventListener('keydown', event => {
      if (event.key === 'Escape') toggle.click()
    })
  }
  wire(source, navigator)
  const dispose = mountPreviewTreeSide(document, report)
  const settle = () => new Promise(resolve => setTimeout(resolve, 30))
  try {
    await settle()
    assert.equal(panel.getAttribute(PREVIEW_TREE_STATE_ATTRIBUTE), 'open')
    assert.equal(mark.getAttribute('aria-expanded'), 'true')

    mark.click()
    await settle()
    assert.equal(panel.getAttribute(PREVIEW_TREE_STATE_ATTRIBUTE), 'closed')
    assert.equal(navigator.hidden, true)

    mark.click()
    await settle()
    assert.equal(panel.getAttribute(PREVIEW_TREE_STATE_ATTRIBUTE), 'open')
    navigator.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await settle()
    assert.equal(panel.getAttribute(PREVIEW_TREE_STATE_ATTRIBUTE), 'closed')

    strip.innerHTML = '<div data-dockkit-tab data-dsc-files-tab aria-selected="true"><span data-dockkit-tab-title><span data-dsc-files-mark></span>Files</span></div>'
    content.innerHTML = `<button type="button" data-files-navigator-toggle aria-expanded="true">Hide file tree</button>
      <div data-textpreview-content>
        <div data-textpreview-document></div>
        <aside data-files-navigator="pane" data-files-navigator-mode="push" data-files-root="D:\\repo">
          <div data-files-navigator-resize></div>
          <div data-files-body></div>
        </aside>
      </div>`
    const remountedSource = content.querySelector<HTMLButtonElement>('[data-files-navigator-toggle]')
    const remountedNavigator = content.querySelector<HTMLElement>('[data-files-navigator]')
    assert.ok(remountedSource)
    assert.ok(remountedNavigator)
    wire(remountedSource, remountedNavigator)
    await new Promise(resolve => setTimeout(resolve, 340))
    assert.equal(panel.getAttribute(PREVIEW_TREE_STATE_ATTRIBUTE), 'closed')
    assert.equal(remountedNavigator.hidden, true, 'the host remount does not reopen a reader-closed tree')
    assert.equal(document.querySelector<HTMLElement>('[data-dsc-files-mark]')?.getAttribute('aria-expanded'), 'false')
  } finally {
    dispose()
  }
})

test('the Files tab mark is the persistent preview-tree switch', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-dockkit-pane>
        <div data-dockkit-strip>
          <div data-dockkit-tab data-dsc-files-tab aria-selected="true"><span data-dockkit-tab-title><span data-dsc-files-mark></span>Files</span></div>
          <div data-dockkit-tab><span data-dockkit-tab-title>AGENTS.md</span></div>
        </div>
        <div data-dockkit-content="preview">
          <button type="button" data-files-navigator-toggle aria-expanded="true">Hide file tree</button>
          <div data-textpreview-content>
            <div data-textpreview-document></div>
            <aside data-files-navigator="pane" data-files-navigator-mode="overlay" data-files-root="D:\\repo">
              <div data-files-navigator-resize></div>
              <div data-files-body></div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const tab = document.querySelector<HTMLElement>('[data-dsc-files-tab]')
  const mark = document.querySelector<HTMLElement>('[data-dsc-files-mark]')
  const source = document.querySelector<HTMLButtonElement>('[data-files-navigator-toggle]')
  const navigator = document.querySelector<HTMLElement>('[data-files-navigator]')
  assert.ok(tab)
  assert.ok(mark)
  assert.ok(source)
  assert.ok(navigator)
  if (tab === null || mark === null || source === null || navigator === null) return
  let tabClicks = 0
  tab.addEventListener('click', () => { tabClicks += 1 })
  source.addEventListener('click', () => {
    const open = source.getAttribute('aria-expanded') !== 'true';
    source.setAttribute('aria-expanded', String(open));
    navigator.hidden = !open;
  });
  navigator.hidden = false;

  const dispose = mountPreviewTreeSide(document, report)
  assert.equal(mark.getAttribute(PREVIEW_TREE_SWITCH_ATTRIBUTE), '')
  assert.equal(mark.getAttribute('aria-expanded'), 'true')
  assert.equal(mark.title, 'Hide file tree')
  assert.equal(document.querySelector('[data-dsc-preview-tree-toggle]'), null)
  assert.equal(source.getAttribute(PREVIEW_TREE_SOURCE_ATTRIBUTE), '')

  mark.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }))
  assert.equal(source.getAttribute('aria-expanded'), 'false')
  assert.equal(navigator.hidden, true)
  assert.equal(mark.getAttribute('aria-expanded'), 'false')
  assert.equal(mark.title, 'Show file tree')
  assert.equal(tabClicks, 0, 'the mark toggles without activating its tab')

  mark.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }))
  assert.equal(source.getAttribute('aria-expanded'), 'true')
  assert.equal(navigator.hidden, false)
  assert.equal(mark.getAttribute('aria-expanded'), 'true')

  document.querySelector('[data-dockkit-content="preview"]')?.remove()
  await new Promise(resolve => setTimeout(resolve, 10))
  assert.equal(mark.hasAttribute(PREVIEW_TREE_SWITCH_ATTRIBUTE), false)

  dispose()
  assert.equal(source.hasAttribute(PREVIEW_TREE_SOURCE_ATTRIBUTE), false)
})

test('opening a file from the Files page brings the preview tree up with it', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-dockkit-pane>
        <div data-dockkit-strip>
          <div data-dockkit-tab data-dsc-files-tab aria-selected="true"><span data-dockkit-tab-title><span data-dsc-files-mark></span>Files</span></div>
        </div>
        <div data-dockkit-content="files">
          <div data-files-root>
            <div data-files-body>
              <div data-files-entry="file" data-files-path="AGENTS.md"><button>AGENTS.md</button></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const panel = document.querySelector<HTMLElement>('[data-sidebar-right-panel]')
  const pane = document.querySelector<HTMLElement>('[data-dockkit-pane]')
  const row = document.querySelector<HTMLElement>('[data-files-entry="file"]')
  assert.ok(panel)
  assert.ok(pane)
  assert.ok(row)
  if (panel === null || pane === null || row === null) return
  const dispose = mountPreviewTreeSide(document, report)

  row.querySelector('button')?.click()
  const preview = document.createElement('div')
  preview.setAttribute('data-dockkit-content', 'preview')
  preview.innerHTML = `
    <button type="button" data-files-navigator-toggle aria-expanded="false">Show file tree</button>
    <div data-textpreview-content>
      <div data-textpreview-document></div>
      <aside data-files-navigator="pane" data-files-navigator-mode="overlay" data-files-root="D:\\repo" hidden>
        <div data-files-navigator-resize></div>
        <div data-files-body></div>
      </aside>
    </div>`
  pane.append(preview)
  const source = preview.querySelector<HTMLButtonElement>('[data-files-navigator-toggle]')
  const navigator = preview.querySelector<HTMLElement>('[data-files-navigator]')
  assert.ok(source)
  assert.ok(navigator)
  if (source === null || navigator === null) return
  source.addEventListener('click', () => {
    const open = source.getAttribute('aria-expanded') !== 'true'
    source.setAttribute('aria-expanded', String(open))
    navigator.hidden = !open
  })

  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(source.getAttribute('aria-expanded'), 'true', 'the host navigator opens once for the selected file')
  assert.equal(navigator.hidden, false)
  const mark = document.querySelector<HTMLElement>('[data-dsc-files-mark]')
  assert.equal(mark?.getAttribute('aria-expanded'), 'true')

  mark?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }))
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(source.getAttribute('aria-expanded'), 'false')
  assert.equal(navigator.hidden, true, 'a reader close is not forced open again')

  document.body.append(document.createElement('div'))
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(navigator.hidden, true)

  row.querySelector('button')?.click()
  document.body.append(document.createElement('div'))
  await new Promise(resolve => setTimeout(resolve, 60))
  assert.equal(navigator.hidden, false, 'choosing another file from the Files page reopens the tree')

  dispose()
})

test('the Files page is adopted while the preview navigator is left to the host', () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-files-page>
        <div class="header"><span data-files-path="D:\\repo">D:\\repo</span></div>
        <div data-files-content>
          <div data-files-root>
            <div data-files-body>
              <div data-files-entry="file" data-files-path="README.md"><button>README.md</button></div>
            </div>
          </div>
        </div>
      </div>
      <div data-dockkit-content="preview">
        <div data-textpreview-content>
          <aside data-files-navigator="preview" data-files-navigator-mode="push" data-files-root="D:\\repo">
            <div data-files-navigator-resize></div>
            <div data-files-body>
              <div data-files-entry="file" data-files-path="src/app.ts"><button>app.ts</button></div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const dispose = mountFilesPane(document, report)

  const page = document.querySelector<HTMLElement>('[data-files-page] [data-files-root]')
  const navigator = document.querySelector<HTMLElement>('[data-files-navigator]')
  assert.ok(page)
  assert.ok(navigator)
  const pageHeader = page.closest('[data-files-page]')?.querySelector<HTMLElement>(`[${HEADER_ATTRIBUTE}]`)
  assert.notEqual(pageHeader?.querySelector(`[${FIELD_ATTRIBUTE}]`), null)
  assert.notEqual(pageHeader?.querySelector(`[${TOGGLE_ATTRIBUTE}]`), null)
  assert.equal(navigator.querySelector(`[${FIELD_ATTRIBUTE}]`), null)
  assert.equal(navigator.querySelector(`[${TOGGLE_ATTRIBUTE}]`), null)
  assert.equal(navigator.querySelector('[data-dsc-files-landing]'), null)
  assert.equal(navigator.querySelector(`[${HEADER_ATTRIBUTE}]`), null)
  assert.equal(navigator.querySelector('[data-files-navigator-resize]')?.getAttribute(HEADER_ATTRIBUTE), null)

  dispose()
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

test('a file click never opens or closes the preview navigator itself', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><body>
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-dockkit-content="preview">
        <button type="button" data-files-navigator-toggle aria-expanded="true"></button>
        <button type="button" data-files-navigator-toggle aria-expanded="false"></button>
      </div>
      <div data-files-body>
        <div data-files-entry="file" data-files-path="README.md"><button type="button">README.md</button></div>
      </div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const toggle = document.querySelectorAll<HTMLButtonElement>('[data-files-navigator-toggle]')[1]
  assert.ok(toggle)
  if (toggle === undefined) return
  toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', 'true'))

  const dispose = mountFilesPane(document, report)
  document.querySelector<HTMLButtonElement>('[data-files-entry="file"] button')?.click()
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(toggle.getAttribute('aria-expanded'), 'false', 'the host owns the navigator state')

  dispose()
})

test('a tree hidden by the reader is not forced open by an unrelated pass', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><body>
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-dockkit-content="preview">
        <aside data-files-navigator="pane" data-files-navigator-mode="push" data-files-root="D:\\repo">
          <div data-files-body></div>
        </aside>
        <button type="button" data-files-navigator-toggle aria-expanded="true"></button>
      </div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const toggle = document.querySelector<HTMLButtonElement>('[data-files-navigator-toggle]')
  assert.notEqual(toggle, null)
  if (toggle === null) return
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', toggle.getAttribute('aria-expanded') === 'true' ? 'false' : 'true')
  })

  const dispose = mountFilesPane(document, report)
  toggle.click()
  document.body.append(document.createElement('div'))
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(toggle.getAttribute('aria-expanded'), 'false')

  dispose()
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

test('a pane keeps the host sidebar collapse control reachable', () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><body>
    <div data-sidebar-right-panel>
      <button type="button" data-sidebar-right-toggle aria-label="Hide sidebar"></button>
    </div>
    <section data-dockkit-content="preview">
      <div data-dockkit-float-grip>
        <span data-dockkit-float-title>app.ts</span>
        <button type="button" data-dockkit-float-close></button>
      </div>
      <div data-textpreview-tool="reload"></div>
    </section>
  </body></html>`)
  const document = dom.window.document
  const node = document.querySelector<HTMLElement>('[data-dockkit-content="preview"]')
  const panel = document.querySelector<HTMLElement>('[data-sidebar-right-panel]')
  const toggle = document.querySelector<HTMLButtonElement>('[data-sidebar-right-toggle]')
  assert.ok(node)
  assert.ok(panel)
  assert.ok(toggle)
  let collapses = 0
  toggle.addEventListener('click', () => { collapses += 1 })

  const scope = globalThis as unknown as Record<string, unknown>
  const globals = ['HTMLElement', 'MutationObserver', 'Element', 'Node'] as const
  const saved = globals.map(name => [name, scope[name]] as const)
  scope.HTMLElement = dom.window.HTMLElement
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.Node = dom.window.Node
  try {
    const chrome = mountPaneChrome(node)
    assert.ok(chrome)
    chrome.update({
      kind: 'text',
      title: 'app.ts',
      filesRoot: null,
      zoomed: false,
      onZoom() {},
      onNew() {},
      onSelect() {},
      onClose() {},
      onCloseGroup() {},
      terminals: [],
      browsers: [],
      files: [],
      panel,
    })

    const collapse = node.querySelector<HTMLButtonElement>('[data-dsc-pane-collapse]')
    assert.ok(collapse)
    assert.equal(collapse.getAttribute('aria-label'), 'Hide sidebar')
    collapse.click()
    assert.equal(collapses, 1)
    chrome.release()
  } finally {
    for (const [name, value] of saved) scope[name] = value
  }
})

test('browser actions wait on their operation and expose a missing or refused port', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><body>
    <div data-sidebar-right-panel>
      <button type="button" data-sidebar-right-toggle aria-label="Hide sidebar"></button>
    </div>
    <section data-dockkit-content="browser">
      <div data-dockkit-float-grip>
        <span data-dockkit-float-title>Browser</span>
        <button type="button" data-dockkit-float-close></button>
      </div>
      <div aria-busy="false"></div>
    </section>
  </body></html>`)
  const document = dom.window.document
  const node = document.querySelector<HTMLElement>('[data-dockkit-content="browser"]')
  const panel = document.querySelector<HTMLElement>('[data-sidebar-right-panel]')
  const area = document.querySelector<HTMLElement>('[aria-busy]')
  assert.ok(node)
  assert.ok(panel)
  assert.ok(area)
  const scope = globalThis as unknown as Record<string, unknown>
  const globals = ['HTMLElement', 'MutationObserver', 'Element', 'Node'] as const
  const saved = globals.map(name => [name, scope[name]] as const)
  scope.HTMLElement = dom.window.HTMLElement
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.Node = dom.window.Node
  const chrome = mountPaneChrome(node)
  assert.ok(chrome)
  let resolveOperation = () => {}
  const pending = new Promise<void>(resolve => { resolveOperation = resolve })
  const update = (onNew?: () => void | Promise<void>) => chrome.update({
    kind: 'browser',
    title: 'Browser',
    filesRoot: null,
    zoomed: false,
    onZoom() {},
    ...(onNew === undefined ? {} : { onNew }),
    onSelect() {},
    onClose() {},
    onCloseGroup() {},
    terminals: [],
    browsers: [],
    files: [],
    panel,
  })
  const add = () => node.querySelector<HTMLButtonElement>('[data-dsc-browser-add]')
  const wait = () => area.querySelector<HTMLElement>('[data-dsc-browser-wait]')
  try {
    update(() => pending)
    add()?.click()
    assert.equal(node.getAttribute(BROWSER_ACTION_STATE_ATTRIBUTE), 'waiting')
    assert.equal(wait()?.getAttribute('data-dsc-browser-wait'), 'loading')
    area.setAttribute('aria-busy', 'false')
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.equal(node.getAttribute(BROWSER_ACTION_STATE_ATTRIBUTE), 'waiting', 'the host busy value is not the operation state')

    resolveOperation()
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.equal(node.getAttribute(BROWSER_ACTION_STATE_ATTRIBUTE), 'idle')
    assert.equal(wait(), null)

    update(async () => { throw new Error('refused') })
    add()?.click()
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.equal(node.getAttribute(BROWSER_ACTION_STATE_ATTRIBUTE), 'unavailable')
    assert.equal(node.getAttribute(BROWSER_ACTION_REASON_ATTRIBUTE), 'refused')
    assert.match(wait()?.textContent ?? '', /unavailable/iu)

    update()
    add()?.click()
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.equal(node.getAttribute(BROWSER_ACTION_STATE_ATTRIBUTE), 'unavailable')
    assert.equal(node.getAttribute(BROWSER_ACTION_REASON_ATTRIBUTE), 'noPort')
    assert.match(wait()?.textContent ?? '', /unavailable/iu)
  } finally {
    chrome.release()
    for (const [name, value] of saved) scope[name] = value
  }
})

test('all Files records and previews share one card', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-slot="root"><div class="frame">
      <aside class="x_sidebarCol"></aside>
      <main class="x_centerCol"></main>
      <div data-sidebar-right-session="s1">
        <div data-sidebar-right-panel="push" data-sidebar-right-open>
          <div data-dockkit-surface>
            <div data-dockkit-strip><div data-dockkit-tab><span data-dockkit-tab-title>Files</span></div></div>
            <div data-dockkit-host>
              <div data-dockkit-content="files1"><div data-files-root><div data-files-body></div></div></div>
              <div data-dockkit-content="preview"><div data-textpreview-path>AGENTS.md</div></div>
              <div data-dockkit-content="files2"><div data-files-root><div data-files-body></div></div></div>
            </div>
          </div>
        </div>
      </div>
    </div></div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  assert.ok(surface)
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect
  const records = [
    { sessionId: 's1', tabId: 'files1', kind: 'files' },
    { sessionId: 's1', tabId: 'preview', kind: 'text', contentId: 'dsh-resource://file/session/s1/AGENTS.md' },
    { sessionId: 's1', tabId: 'files2', kind: 'files' },
  ] as const
  const port: SidebarRightPort = {
    openTabs: { getSnapshot: () => records },
    openTab() {},
    focus() {},
    float(tab) {
      document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.setAttribute('data-dockkit-float', `pane-${tab}`)
    },
    dock() {},
  }
  const scope = globalThis as unknown as Record<string, unknown>
  const globals = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node'] as const
  const saved = globals.map(name => [name, scope[name]] as const)
  scope.window = dom.window
  scope.document = document
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.HTMLElement = dom.window.HTMLElement
  scope.Node = dom.window.Node
  let dispose = () => {}
  try {
    dispose = mountRightPanes(port, document, report)
    await new Promise(resolve => setTimeout(resolve, 30))
    const trees = [...document.querySelectorAll<HTMLElement>('[data-dockkit-content="files1"], [data-dockkit-content="files2"]')]
    assert.ok(trees.length === 2)
    assert.ok(trees.every(tree => tree.getAttribute('data-dsc-pane') === 'files'))
    assert.equal(document.querySelectorAll('[data-dsc-pane-preview]').length, 1)
    assert.equal(document.querySelector('[data-dockkit-content="preview"]')?.getAttribute('data-dsc-pane'), 'files')
  } finally {
    dispose()
    for (const [name, value] of saved) scope[name] = value
  }
})

test('a preview carrying the host navigator stays docked and is never floated', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-slot="root"><div class="frame">
      <aside class="x_sidebarCol"></aside>
      <main class="x_centerCol"></main>
      <div data-sidebar-right-session="s2">
        <div data-sidebar-right-panel="push" data-sidebar-right-open>
          <div data-dockkit-surface>
            <div data-dockkit-strip><div data-dockkit-tab><span data-dockkit-tab-title>app.ts</span></div></div>
            <div data-dockkit-host>
              <div data-dockkit-content="preview">
                <aside data-files-navigator="pane-s2" data-files-navigator-mode="push" data-files-root="D:\\dsh">
                  <div data-files-navigator-resize></div>
                  <div data-files-body></div>
                </aside>
                <div data-textpreview-tool="reload"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div></div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  const navigator = document.querySelector<HTMLElement>('[data-files-navigator]')
  assert.notEqual(surface, null)
  assert.notEqual(navigator, null)
  if (surface === null || navigator === null) return
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect
  navigator.getBoundingClientRect = (() => ({ x: 600, y: 80, width: 200, height: 760, top: 80, left: 600, right: 800, bottom: 840, toJSON: () => ({}) })) as unknown as () => DOMRect

  const records = [
    { sessionId: 's2', tabId: 'preview', kind: 'text', contentId: 'dsh-resource://file/D:/dsh/app.ts' },
  ] as const
  const opened: string[] = []
  const floated: string[] = []
  const port: SidebarRightPort = {
    openTabs: { getSnapshot: () => records },
    openTab(tab) { opened.push(tab) },
    focus() {},
    float(tab, rect) {
      floated.push(tab)
      const node = document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)
      node?.setAttribute('data-dockkit-float', `pane-${tab}`)
      node?.setAttribute('data-dockkit-pane-rect', JSON.stringify(rect ?? {}))
    },
    dock() {},
  }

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
    // The host draws the tree inside the preview: opening a Files tab here is
    // what replaced the content and took the tree with it.
    assert.deepEqual(opened, [], 'no second Files tab is opened beside the navigator')
    assert.deepEqual(floated, [], 'the host navigator means the Files family stays docked')
    assert.equal(navigator.style.getPropertyValue('--dsc-rp-files-tree-width'), '')
    assert.equal(navigator.hasAttribute('data-dsc-files-combined'), false)
    assert.equal(document.querySelector('[data-dsc-pane-tree]'), null)
    assert.equal(document.querySelector('[data-dsc-panes]'), null)
    assert.equal(document.querySelector('[data-sidebar-right-panel]')?.getAttribute('data-dsc-files-navigator'), 'host')

    const seams = [...document.querySelectorAll<HTMLElement>('[data-dsc-pane-seam]')]
    assert.equal(seams.length, 0)
  } finally {
    dispose()
    for (const [name, value] of saved) scope[name] = value
  }
})

test('the known 0.2.2 build keeps Files docked before a navigator has rendered', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-slot="root"><div class="mP3x-q_frame">
      <aside class="x_sidebarCol"></aside>
      <main class="x_centerCol"></main>
      <div data-sidebar-right-session="s3">
        <div data-sidebar-right-panel="push" data-sidebar-right-open>
          <div data-dockkit-surface>
            <div data-dockkit-strip><div data-dockkit-tab><span data-dockkit-tab-title>Files</span></div></div>
            <div data-dockkit-host>
              <div data-dockkit-content="files"><div data-files-root><div data-files-body></div></div></div>
            </div>
          </div>
        </div>
      </div>
    </div></div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  assert.ok(surface)
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect
  const records = [{ sessionId: 's3', tabId: 'files', kind: 'files' }] as const
  const floated: string[] = []
  const port: SidebarRightPort = {
    openTabs: { getSnapshot: () => records },
    openTab() {},
    focus() {},
    float(tab) { floated.push(tab) },
    dock() {},
  }

  const scope = globalThis as unknown as Record<string, unknown>
  const globals = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node'] as const
  const saved = globals.map(name => [name, scope[name]] as const)
  scope.window = dom.window
  scope.document = document
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.HTMLElement = dom.window.HTMLElement
  scope.Node = dom.window.Node
  let dispose = () => {}
  try {
    dispose = mountRightPanes(port, document, report)
    await new Promise(resolve => setTimeout(resolve, 30))
    assert.deepEqual(floated, [])
    assert.equal(document.querySelector('[data-sidebar-right-panel]')?.getAttribute('data-dsc-files-navigator'), 'host')
    assert.equal(document.querySelector('[data-dsc-panes]'), null)
    assert.equal(document.querySelector('[data-dsc-pane]'), null)
    assert.equal(document.querySelector('[data-dsc-pane-seam]'), null)
  } finally {
    dispose()
    for (const [name, value] of saved) scope[name] = value
  }
})

test('a later host navigator docks the theme floats once and clears its markers', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-slot="root"><div class="frame">
      <aside class="x_sidebarCol"></aside>
      <main class="x_centerCol"></main>
      <div data-sidebar-right-session="s4">
        <div data-sidebar-right-panel="push" data-sidebar-right-open>
          <div data-dockkit-surface>
            <div data-dockkit-strip><div data-dockkit-tab><span data-dockkit-tab-title>Files</span></div></div>
            <div data-dockkit-host>
              <div data-dockkit-content="files"><div data-files-root><div data-files-body></div></div></div>
              <div data-dockkit-content="preview"><div data-textpreview-content></div></div>
            </div>
          </div>
        </div>
      </div>
    </div></div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  assert.ok(surface)
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect
  const records = [
    { sessionId: 's4', tabId: 'files', kind: 'files' },
    { sessionId: 's4', tabId: 'preview', kind: 'text', contentId: 'dsh-resource://file/session/s4/a.ts' },
  ] as const
  const docked: string[] = []
  const floats = new Map<string, string>()
  const port: SidebarRightPort = {
    openTabs: { getSnapshot: () => records },
    openTab() {},
    focus() {},
    float(tab) {
      const pane = `pane-${tab}`
      floats.set(tab, pane)
      document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.setAttribute('data-dockkit-float', pane)
    },
    dock(pane) {
      docked.push(pane)
      for (const [tab, id] of floats) {
        if (id !== pane) continue
        document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.removeAttribute('data-dockkit-float')
        floats.delete(tab)
      }
    },
  }

  const scope = globalThis as unknown as Record<string, unknown>
  const globals = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node'] as const
  const saved = globals.map(name => [name, scope[name]] as const)
  scope.window = dom.window
  scope.document = document
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.HTMLElement = dom.window.HTMLElement
  scope.Node = dom.window.Node
  let dispose = () => {}
  try {
    dispose = mountRightPanes(port, document, report)
    await new Promise(resolve => setTimeout(resolve, 30))
    assert.ok(floats.size > 0, 'the old host builds the two-card layout first')
    assert.equal(document.querySelector('[data-sidebar-right-panel]')?.getAttribute('data-dsc-files-navigator'), 'theme')

    const preview = document.querySelector<HTMLElement>('[data-dockkit-content="preview"] [data-textpreview-content]')
    const navigator = document.createElement('aside')
    navigator.setAttribute('data-files-navigator', 'preview')
    navigator.innerHTML = '<div data-files-navigator-resize></div><div data-files-body></div>'
    preview?.append(navigator)
    await new Promise(resolve => setTimeout(resolve, 30))

    assert.deepEqual(docked.sort(), ['pane-files', 'pane-preview'])
    assert.equal(document.querySelector('[data-sidebar-right-panel]')?.getAttribute('data-dsc-files-navigator'), 'host')
    assert.equal(document.querySelector('[data-dsc-panes]'), null)
    assert.equal(document.querySelector('[data-dockkit-float]'), null)
    assert.equal(document.querySelector('[data-dsc-pane]'), null)
    assert.equal(navigator.style.getPropertyValue('--dsc-rp-files-tree-width'), '')
  } finally {
    dispose()
    for (const [name, value] of saved) scope[name] = value
  }
})

test('a host navigator mode flip can float the same Files surface again', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-slot="root"><div class="frame">
      <aside class="x_sidebarCol"></aside>
      <main class="x_centerCol"></main>
      <div data-sidebar-right-session="s5">
        <div data-sidebar-right-panel="push" data-sidebar-right-open>
          <div data-dockkit-surface>
            <div data-dockkit-strip><div data-dockkit-tab><span data-dockkit-tab-title>Files</span></div></div>
            <div data-dockkit-host>
              <div data-dockkit-content="files"><div data-files-root><div data-files-body></div></div></div>
              <div data-dockkit-content="p1"><div data-textpreview-path>one.ts</div></div>
              <div data-dockkit-content="p2"><div data-textpreview-content><div data-textpreview-path>two.ts</div></div></div>
            </div>
          </div>
        </div>
      </div>
    </div></div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  const panel = document.querySelector<HTMLElement>('[data-sidebar-right-panel]')
  const preview = document.querySelector<HTMLElement>('[data-dockkit-content="p2"] [data-textpreview-content]')
  assert.ok(surface)
  assert.ok(panel)
  assert.ok(preview)
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect

  const records = [
    { sessionId: 's5', tabId: 'files', kind: 'files' },
    { sessionId: 's5', tabId: 'p1', kind: 'text', contentId: 'dsh-resource://file/session/s5/one.ts' },
    { sessionId: 's5', tabId: 'p2', kind: 'text', contentId: 'dsh-resource://file/session/s5/two.ts' },
  ] as const
  const floats = new Map<string, string>()
  const floated: string[] = []
  const docked: string[] = []
  let retryLostPreview = false
  const port: SidebarRightPort = {
    openTabs: { getSnapshot: () => records },
    openTab() {},
    focus() {},
    float(tab) {
      floated.push(tab)
      if (tab === 'p2' && !retryLostPreview) return
      const pane = `pane-${tab}`
      floats.set(tab, pane)
      document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.setAttribute('data-dockkit-float', pane)
    },
    dock(pane) {
      docked.push(pane)
      for (const [tab, id] of floats) {
        if (id !== pane) continue
        document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.removeAttribute('data-dockkit-float')
        floats.delete(tab)
      }
    },
  }

  const scope = globalThis as unknown as Record<string, unknown>
  const globals = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node'] as const
  const saved = globals.map(name => [name, scope[name]] as const)
  scope.window = dom.window
  scope.document = document
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.HTMLElement = dom.window.HTMLElement
  scope.Node = dom.window.Node
  const settle = () => new Promise(resolve => setTimeout(resolve, 30))
  let dispose = () => {}
  try {
    dispose = mountRightPanes(port, document, report)
    await settle()
    assert.deepEqual([...floats.keys()].sort(), ['files', 'p1'], 'the host silently drops one float request')
    assert.equal(panel.getAttribute('data-dsc-files-navigator'), 'theme')
    assert.equal(document.querySelector('[data-dockkit-content="p2"]')?.hasAttribute('data-dsc-pane-preview'), false)

    const navigator = document.createElement('aside')
    navigator.setAttribute('data-files-navigator', 'preview')
    navigator.innerHTML = '<div data-files-navigator-resize></div><div data-files-body></div>'
    preview.append(navigator)
    await settle()
    assert.equal(panel.getAttribute('data-dsc-files-navigator'), 'host')
    assert.deepEqual(docked.sort(), ['pane-files', 'pane-p1'])
    for (const tab of ['files', 'p1', 'p2']) {
      assert.equal(document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.getAttribute(PANE_STATE_ATTRIBUTE), 'docked')
    }

    retryLostPreview = true
    navigator.remove()
    await settle()
    assert.equal(panel.getAttribute('data-dsc-files-navigator'), 'theme')
    assert.deepEqual([...floats.keys()].sort(), ['files', 'p1', 'p2'], 'the reset does not leave every pane docked')
    assert.ok(document.querySelector('[data-dockkit-content="p2"]')?.hasAttribute('data-dsc-pane-preview'), 'the selected preview returns')
    assert.equal(document.querySelector('[data-dockkit-content="p1"]')?.hasAttribute('data-dsc-pane-preview'), false)
    for (const tab of ['files', 'p1', 'p2']) {
      assert.equal(document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.getAttribute(PANE_STATE_ATTRIBUTE), 'floating')
    }

    preview.append(navigator)
    await settle()
    navigator.remove()
    await settle()
    assert.deepEqual([...floats.keys()].sort(), ['files', 'p1', 'p2'], 'a second mode change reuses no stale request bookkeeping')
    assert.equal(floated.filter(tab => tab === 'p2').length, 3, 'the lost request is retried once per reset, not accumulated')
  } finally {
    dispose()
    for (const [name, value] of saved) scope[name] = value
  }
})

test('opening a file preview from the conversation keeps terminal tiling and column geometry', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-slot="root"><div class="frame">
      <aside class="x_sidebarCol"></aside>
      <main class="x_centerCol"></main>
      <div data-sidebar-right-session="s6">
        <div data-sidebar-right-panel="push" data-sidebar-right-open>
          <div data-dockkit-surface>
            <div data-dockkit-strip><div data-dockkit-tab><span data-dockkit-tab-title>Terminal</span></div></div>
            <div data-dockkit-host>
              <div data-dockkit-content="t1">Terminal 1</div>
              <div data-dockkit-content="t2">Terminal 2</div>
              <div data-dockkit-content="b1">Browser</div>
              <div data-dockkit-content="task1">Tasks</div>
            </div>
          </div>
        </div>
      </div>
    </div></div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  const host = document.querySelector<HTMLElement>('[data-dockkit-host]')
  const panel = document.querySelector<HTMLElement>('[data-sidebar-right-panel]')
  assert.ok(surface)
  assert.ok(host)
  assert.ok(panel)
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect

  const records: SidebarTabRecord[] = [
    { sessionId: 's6', tabId: 't1', kind: 'terminal' },
    { sessionId: 's6', tabId: 't2', kind: 'terminal' },
    { sessionId: 's6', tabId: 'b1', kind: 'browser' },
    { sessionId: 's6', tabId: 'task1', kind: 'tasks' },
  ]
  const floats = new Map<string, string>()
  const floated: string[] = []
  const docked: string[] = []
  const port: SidebarRightPort = {
    openTabs: { getSnapshot: () => records },
    openTab() {},
    focus() {},
    float(tab) {
      const pane = `pane-${tab}`
      floats.set(tab, pane)
      floated.push(tab)
      document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.setAttribute('data-dockkit-float', pane)
    },
    dock(pane) {
      docked.push(pane)
      for (const [tab, id] of floats) {
        if (id !== pane) continue
        document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.removeAttribute('data-dockkit-float')
        floats.delete(tab)
      }
    },
  }

  const scope = globalThis as unknown as Record<string, unknown>
  const globals = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node', 'AbortController', 'requestAnimationFrame', 'cancelAnimationFrame'] as const
  const saved = globals.map(name => [name, scope[name]] as const)
  scope.window = dom.window
  scope.document = document
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.HTMLElement = dom.window.HTMLElement
  scope.Node = dom.window.Node
  scope.AbortController = dom.window.AbortController
  scope.requestAnimationFrame = (callback: (time: number) => void) => setTimeout(() => callback(0), 0)
  scope.cancelAnimationFrame = (handle: number) => clearTimeout(handle)
  dom.window.requestAnimationFrame = (callback: (time: number) => void) => setTimeout(() => callback(0), 0) as unknown as number
  dom.window.cancelAnimationFrame = (handle: number) => clearTimeout(handle)
  const settle = () => new Promise(resolve => setTimeout(resolve, 30))
  const pointer = (type: string, clientX: number) => {
    const event = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX })
    Object.defineProperty(event, 'pointerId', { value: 1 })
    return event
  }
  const geometry = (tab: string) => {
    const node = document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)
    assert.ok(node)
    return {
      left: node.style.getPropertyValue('--dsc-rp-pane-left'),
      top: node.style.getPropertyValue('--dsc-rp-pane-top'),
      width: node.style.getPropertyValue('--dsc-rp-pane-width'),
      height: node.style.getPropertyValue('--dsc-rp-pane-height'),
    }
  }
  let dispose = () => {}
  try {
    dispose = mountRightPanes(port, document, report)
    await settle()
    assert.deepEqual(floated.sort(), ['b1', 't1', 't2', 'task1'])

    const seam = document.querySelector<HTMLElement>('[data-dsc-pane-axis="column"]')
    assert.ok(seam)
    seam.dispatchEvent(pointer('pointerdown', box.x + 300))
    dom.window.dispatchEvent(pointer('pointermove', box.x + 390))
    await settle()
    dom.window.dispatchEvent(pointer('pointerup', box.x + 390))
    assert.ok(Number(seam.getAttribute('aria-valuenow')) > 60, 'the shared column model was moved before the preview opened')

    const before = new Map(['t1', 't2', 'b1', 'task1'].map(tab => [tab, geometry(tab)]))
    const column = seam.getAttribute('aria-valuenow')

    const preview = document.createElement('div')
    preview.setAttribute('data-dockkit-content', 'preview')
    preview.innerHTML = `<div data-textpreview-content>
      <aside data-files-navigator="pane-preview" data-files-navigator-mode="push" data-files-root="D:\\repo">
        <div data-files-navigator-resize></div>
        <div data-files-body></div>
      </aside>
      <div data-textpreview-path>app.ts</div>
    </div>`
    host.append(preview)
    records.push({ sessionId: 's6', tabId: 'preview', kind: 'text', contentId: 'dsh-resource://file/session/s6/app.ts' })
    await settle()

    assert.equal(panel.getAttribute('data-dsc-files-navigator'), 'host')
    assert.deepEqual(docked, [], 'the Files-only reset does not dock the workspace')
    assert.deepEqual([...floats.keys()].sort(), ['b1', 't1', 't2', 'task1'])
    for (const tab of ['t1', 't2', 'b1', 'task1']) {
      assert.equal(document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.hasAttribute('data-dockkit-float'), true)
      assert.deepEqual(geometry(tab), before.get(tab), `${tab} keeps its geometry`)
    }
    assert.equal(document.querySelector('[data-dsc-pane-axis="column"]')?.getAttribute('aria-valuenow'), column)
    assert.equal(surface.hasAttribute('data-dsc-panes'), true)
    assert.equal(preview.hasAttribute('data-dockkit-float'), false)
    assert.equal(preview.hasAttribute('data-dsc-pane'), false)
  } finally {
    dispose()
    for (const [name, value] of saved) scope[name] = value
  }
})

test('disposing during a group close leaves no scheduled close behind', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-slot="root"><div class="frame">
      <aside class="x_sidebarCol"></aside>
      <main class="x_centerCol"></main>
      <div data-sidebar-right-session="s7">
        <div data-sidebar-right-panel="push" data-sidebar-right-open>
          <div data-dockkit-surface>
            <div data-dockkit-host>
              <div data-dockkit-content="t1">
                <div data-dockkit-float-grip><span data-dockkit-float-title>Terminal 1</span><button type="button" data-dockkit-float-close></button></div>
              </div>
              <div data-dockkit-content="t2">
                <div data-dockkit-float-grip><span data-dockkit-float-title>Terminal 2</span><button type="button" data-dockkit-float-close></button></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div></div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  assert.ok(surface)
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect
  const records = [
    { sessionId: 's7', tabId: 't1', kind: 'terminal' },
    { sessionId: 's7', tabId: 't2', kind: 'terminal' },
  ] as const
  const record = recordingPort<SidebarRightPort>({
    openTabs: { getSnapshot: () => records },
    openTab() {},
    focus() {},
    float(tab) {
      document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.setAttribute('data-dockkit-float', `pane-${tab}`)
    },
    dock(pane) {
      document.querySelector(`[data-dockkit-float="${pane}"]`)?.removeAttribute('data-dockkit-float')
    },
  })

  const scope = globalThis as unknown as Record<string, unknown>
  const globals = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node'] as const
  const saved = globals.map(name => [name, scope[name]] as const)
  scope.window = dom.window
  scope.document = document
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.HTMLElement = dom.window.HTMLElement
  scope.Node = dom.window.Node
  let hostCloses = 0
  document.addEventListener('click', event => {
    if (event.target instanceof dom.window.Element && event.target.closest('[data-dockkit-float-close]') !== null) hostCloses += 1
  })
  let dispose = () => {}
  try {
    dispose = mountRightPanes(record.port, document, report)
    await new Promise(resolve => setTimeout(resolve, 30))
    const close = document.querySelector<HTMLButtonElement>('[data-dockkit-content="t2"] [data-dockkit-float-close]')
    assert.ok(close)
    close.click()
    for (const tab of ['t1', 't2']) {
      assert.equal(document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.getAttribute(PANE_STATE_ATTRIBUTE), 'closing')
    }
    assert.equal(hostCloses, 0, 'the reader click opens the close state instead of starting a callback chain')

    dispose()
    await new Promise(resolve => setTimeout(resolve, 30))
    assert.equal(hostCloses, 0, 'teardown leaves no scheduled host close')
  } finally {
    dispose()
    for (const [name, value] of saved) scope[name] = value
  }
})

test('a newer open supersedes a group close before its next step', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-slot="root"><div class="frame">
      <aside class="x_sidebarCol"></aside>
      <main class="x_centerCol"></main>
      <div data-sidebar-right-session="s8">
        <div data-sidebar-right-panel="push" data-sidebar-right-open>
          <div data-dockkit-surface>
            <div data-dockkit-host>
              <div data-dockkit-content="t1"><div data-dockkit-float-grip><span data-dockkit-float-title>Terminal 1</span><button type="button" data-dockkit-float-close></button></div></div>
              <div data-dockkit-content="t2"><div data-dockkit-float-grip><span data-dockkit-float-title>Terminal 2</span><button type="button" data-dockkit-float-close></button></div></div>
            </div>
          </div>
        </div>
      </div>
    </div></div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  const host = document.querySelector<HTMLElement>('[data-dockkit-host]')
  assert.ok(surface)
  assert.ok(host)
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect
  const records: SidebarTabRecord[] = [
    { sessionId: 's8', tabId: 't1', kind: 'terminal' },
    { sessionId: 's8', tabId: 't2', kind: 'terminal' },
  ]
  const record = recordingPort<SidebarRightPort>({
    openTabs: { getSnapshot: () => records },
    openTab() {},
    focus() {},
    float(tab) {
      document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.setAttribute('data-dockkit-float', `pane-${tab}`)
    },
    dock(pane) {
      document.querySelector(`[data-dockkit-float="${pane}"]`)?.removeAttribute('data-dockkit-float')
    },
    close(tab) {
      const index = records.findIndex(entry => entry.tabId === tab)
      if (index >= 0) records.splice(index, 1)
      document.querySelector(`[data-dockkit-content="${tab}"]`)?.remove()
    },
  })

  const scope = globalThis as unknown as Record<string, unknown>
  const globals = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node'] as const
  const saved = globals.map(name => [name, scope[name]] as const)
  scope.window = dom.window
  scope.document = document
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.HTMLElement = dom.window.HTMLElement
  scope.Node = dom.window.Node
  let dispose = () => {}
  try {
    dispose = mountRightPanes(record.port, document, report)
    await new Promise(resolve => setTimeout(resolve, 30))
    document.querySelector<HTMLButtonElement>('[data-dockkit-content="t2"] [data-dockkit-float-close]')?.click()

    const t3 = document.createElement('div')
    t3.setAttribute('data-dockkit-content', 't3')
    t3.innerHTML = '<div data-dockkit-float-grip><span data-dockkit-float-title>Terminal 3</span><button type="button" data-dockkit-float-close></button></div>'
    host.append(t3)
    records.push({ sessionId: 's8', tabId: 't3', kind: 'terminal' })
    await new Promise(resolve => setTimeout(resolve, 40))

    assert.deepEqual(record.calls.filter(call => call.method === 'close'), [], 'the stale close never reaches the host')
    assert.notEqual(document.querySelector('[data-dockkit-content="t1"]'), null)
    assert.notEqual(document.querySelector('[data-dockkit-content="t2"]'), null)
    assert.equal(t3.hasAttribute('data-dockkit-float'), true)
    assert.equal(t3.getAttribute(PANE_STATE_ATTRIBUTE), 'floating')
  } finally {
    dispose()
    for (const [name, value] of saved) scope[name] = value
  }
})

test('a closed group can float again in the same mount', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-slot="root"><div class="frame">
      <aside class="x_sidebarCol"></aside>
      <main class="x_centerCol"></main>
      <div data-sidebar-right-session="s9">
        <div data-sidebar-right-panel="push" data-sidebar-right-open>
          <div data-dockkit-surface>
            <div data-dockkit-host>
              <div data-dockkit-content="t1"><div data-dockkit-float-grip><span data-dockkit-float-title>Terminal 1</span><button type="button" data-dockkit-float-close></button></div></div>
              <div data-dockkit-content="t2"><div data-dockkit-float-grip><span data-dockkit-float-title>Terminal 2</span><button type="button" data-dockkit-float-close></button></div></div>
            </div>
          </div>
        </div>
      </div>
    </div></div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  const host = document.querySelector<HTMLElement>('[data-dockkit-host]')
  assert.ok(surface)
  assert.ok(host)
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect
  const records: SidebarTabRecord[] = [
    { sessionId: 's9', tabId: 't1', kind: 'terminal' },
    { sessionId: 's9', tabId: 't2', kind: 'terminal' },
  ]
  const record = recordingPort<SidebarRightPort>({
    openTabs: { getSnapshot: () => records },
    openTab() {},
    focus() {},
    float(tab) {
      document.querySelector<HTMLElement>(`[data-dockkit-content="${tab}"]`)?.setAttribute('data-dockkit-float', `pane-${tab}`)
    },
    dock(pane) {
      document.querySelector(`[data-dockkit-float="${pane}"]`)?.removeAttribute('data-dockkit-float')
    },
    close(tab) {
      const index = records.findIndex(entry => entry.tabId === tab)
      if (index >= 0) records.splice(index, 1)
      document.querySelector(`[data-dockkit-content="${tab}"]`)?.remove()
    },
  })

  const scope = globalThis as unknown as Record<string, unknown>
  const globals = ['window', 'document', 'MutationObserver', 'Element', 'HTMLElement', 'Node'] as const
  const saved = globals.map(name => [name, scope[name]] as const)
  scope.window = dom.window
  scope.document = document
  scope.MutationObserver = dom.window.MutationObserver
  scope.Element = dom.window.Element
  scope.HTMLElement = dom.window.HTMLElement
  scope.Node = dom.window.Node
  let dispose = () => {}
  try {
    dispose = mountRightPanes(record.port, document, report)
    await new Promise(resolve => setTimeout(resolve, 30))
    document.querySelector<HTMLButtonElement>('[data-dockkit-content="t2"] [data-dockkit-float-close]')?.click()
    await new Promise(resolve => setTimeout(resolve, 60))
    assert.equal(document.querySelector('[data-dockkit-content="t1"]'), null)
    assert.equal(document.querySelector('[data-dockkit-content="t2"]'), null)

    const t3 = document.createElement('div')
    t3.setAttribute('data-dockkit-content', 't3')
    t3.innerHTML = '<div data-dockkit-float-grip><span data-dockkit-float-title>Terminal 3</span><button type="button" data-dockkit-float-close></button></div>'
    host.append(t3)
    records.push({ sessionId: 's9', tabId: 't3', kind: 'terminal' })
    await new Promise(resolve => setTimeout(resolve, 40))
    assert.equal(t3.hasAttribute('data-dockkit-float'), true)
    assert.equal(t3.getAttribute(PANE_STATE_ATTRIBUTE), 'floating')
  } finally {
    dispose()
    for (const [name, value] of saved) scope[name] = value
  }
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

test('a surface collapsed to zero width hides the fixed panes until it has room again', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-session="s1">
      <div data-sidebar-right-panel="push" data-sidebar-right-open>
        <div data-dockkit-surface>
          <div data-dockkit-content="t1">
            <div data-dockkit-float-grip><span data-dockkit-float-title>Terminal</span><button type="button" data-dockkit-float-close>x</button></div>
            <div data-terminal><pre>t</pre></div>
          </div>
        </div>
      </div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  const panel = document.querySelector<HTMLElement>('[data-sidebar-right-panel]')
  assert.ok(surface)
  assert.ok(panel)
  if (surface === null || panel === null) return
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect

  const records = [{ sessionId: 's1', tabId: 't1', kind: 'terminal' }] as const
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
  scope.AbortController = dom.window.AbortController
  scope.requestAnimationFrame = (callback: (time: number) => void) => setTimeout(() => callback(0), 0)
  scope.cancelAnimationFrame = (handle: number) => clearTimeout(handle)
  dom.window.requestAnimationFrame = (callback: (time: number) => void) => setTimeout(() => callback(0), 0) as unknown as number
  dom.window.cancelAnimationFrame = (handle: number) => clearTimeout(handle)
  let dispose = () => {}
  try {
    dispose = mountRightPanes(port, document, capture)
    await new Promise(resolve => setTimeout(resolve, 30))
    assert.deepEqual(failures, [])
    assert.equal(document.querySelectorAll('[data-dsc-pane]').length, 1)
    assert.equal(panel.hasAttribute('data-dsc-panes-empty'), false)

    /* The host's `computeColumns` can drop the right track to zero while the
       panel is still open. A pane is `position: fixed`, so leaving its last
       rectangle behind paints it over the centre column. */
    box.width = 0
    box.right = box.x
    dom.window.dispatchEvent(new dom.window.Event('resize'))
    await new Promise(resolve => setTimeout(resolve, 30))
    assert.equal(panel.hasAttribute('data-dsc-panes-empty'), true, 'a zero-width surface marks the pane layer empty')

    box.width = 600
    box.right = box.x + 600
    dom.window.dispatchEvent(new dom.window.Event('resize'))
    await new Promise(resolve => setTimeout(resolve, 30))
    assert.deepEqual(failures, [])
    assert.equal(panel.hasAttribute('data-dsc-panes-empty'), false, 'room returns the layer to the card')
    assert.equal(document.querySelectorAll('[data-dsc-pane]').length, 1)
  } finally {
    dispose()
    for (const [name, value] of saved) scope[name] = value
  }
})

test('a resize across the compact threshold flips the Files layout once per direction', async () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-session="s1">
      <div data-sidebar-right-panel="push" data-sidebar-right-open>
        <div data-dockkit-surface>
          <div data-dockkit-content="files">
            <div data-dockkit-float-grip><span data-dockkit-float-title>Files</span><button type="button" data-dockkit-float-close>x</button></div>
            <div data-files-root>
              <div data-dsc-files-header><span data-files-path="D:\\repo">D:\\repo</span></div>
              <div data-files-body>
                <div data-files-entry="file" data-files-path="README.md"><button>README.md</button></div>
              </div>
              <div data-dsc-files-landing>Choose a file</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </body></html>`)
  const document = dom.window.document
  const surface = document.querySelector<HTMLElement>('[data-dockkit-surface]')
  const root = document.querySelector<HTMLElement>('[data-files-root]')
  assert.ok(surface)
  assert.ok(root)
  if (surface === null || root === null) return
  const box = { x: 600, y: 40, width: 600, height: 800, top: 40, left: 600, right: 1200, bottom: 840 }
  surface.getBoundingClientRect = (() => ({ ...box, toJSON: () => box })) as unknown as () => DOMRect

  const records = [{ sessionId: 's1', tabId: 'files', kind: 'files' }] as const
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
  scope.AbortController = dom.window.AbortController
  scope.requestAnimationFrame = (callback: (time: number) => void) => setTimeout(() => callback(0), 0)
  scope.cancelAnimationFrame = (handle: number) => clearTimeout(handle)
  dom.window.requestAnimationFrame = (callback: (time: number) => void) => setTimeout(() => callback(0), 0) as unknown as number
  dom.window.cancelAnimationFrame = (handle: number) => clearTimeout(handle)
  let dispose = () => {}
  try {
    dispose = mountRightPanes(port, document, capture)
    await new Promise(resolve => setTimeout(resolve, 30))
    assert.deepEqual(failures, [])

    const at = async (width: number) => {
      box.width = width
      box.right = box.x + width
      dom.window.dispatchEvent(new dom.window.Event('resize'))
      await new Promise(resolve => setTimeout(resolve, 30))
      return root.hasAttribute('data-dsc-files-compact')
    }
    const sweep = async (widths: readonly number[]) => {
      let flips = 0
      let last = root.hasAttribute('data-dsc-files-compact')
      for (const width of widths) {
        const now = await at(width)
        if (now !== last) flips += 1
        last = now
      }
      return flips
    }

    assert.equal(root.hasAttribute('data-dsc-files-compact'), false, 'a wide card keeps the two halves')
    const down = await sweep([500, 440, 420, 419, 400, 300])
    assert.equal(down, 1, 'one-way narrowing flips the layout once, at the 420px threshold')
    assert.equal(root.hasAttribute('data-dsc-files-compact'), true)
    const up = await sweep([400, 419, 420, 440, 500, 600])
    assert.equal(up, 1, 'one-way widening flips it back once')
    assert.equal(root.hasAttribute('data-dsc-files-compact'), false)
    assert.equal(surface.hasAttribute('data-dsc-pane-motion'), false, 'a resize draws no takeover motion')
    assert.deepEqual(failures, [])
  } finally {
    dispose()
    for (const [name, value] of saved) scope[name] = value
  }
})

