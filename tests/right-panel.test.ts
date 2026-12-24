import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeLogger } from '../src/client/activation.ts'
import { rightPanelFeature } from '../src/client/features/right-panel/mount.ts'

const logger: ThemeLogger = { error() {} }

function panelDocument() {
  return new JSDOM(`<!doctype html><html lang="en" data-windows-titlebar><head></head><body data-dsh-ruinex="true">
    <div data-slot="root">
      <div>
        <div class="host_centerCol"></div>
        <div class="host_rightbarCol">
          <div data-sidebar-right-panel="push" data-sidebar-right-open>
            <div data-dockkit-surface>
              <section data-dockkit-pane>
                <div data-dockkit-strip>
                  <div data-dockkit-tab data-active="true"><span data-dockkit-tab-title>Files</span></div>
                  <div data-dockkit-strip-chrome><button type="button">Collapse</button></div>
                </div>
                <div data-dockkit-content="files">
                  <div data-files-root>
                    <div class="header"><span data-files-path>D:\\dsh-ruinex</span></div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  </body></html>`)
}

test('right panel mounts the top-wrapped card shell without resize container queries or universal :has() selectors', () => {
  const dom = panelDocument()
  const document = dom.window.document
  const hostFilesRoot = document.querySelector('[data-files-root]')
  const dispose = activateTheme({ effect() {} }, { document, logger, features: [rightPanelFeature], host: {} })

  const shell = document.querySelector('style[data-dsc-right-panel-card-shell]')
  assert.notEqual(shell, null)
  assert.equal(document.querySelector('style[data-dsc-right-panel-frame]'), null)
  assert.equal(document.querySelector('style[data-dsc-right-panel-style]'), null)
  assert.equal(document.querySelector('style[data-dsc-right-panel-files-header]'), null)
  assert.equal(document.querySelector('style[data-dsc-right-panel-tree]'), null)
  assert.equal(document.querySelector('style[data-dsc-right-panel-motion]'), null)
  assert.equal(document.querySelector('style[data-dsc-right-panel-popover]'), null)

  const css = (shell?.textContent ?? '').replace(/\/\*[\s\S]*?\*\//g, '')
  // Top-wrapped rounded card geometry and uniform inter-card gutter via O(1) host attribute.
  assert.match(css, /\[class\*="_rightbarCol"\] \{\s*background: var\(--dsc-rp-canvas\);/)
  assert.match(css, /padding: var\(--dsc-shell-top, 4px\) var\(--dsc-rp-right-panel-inset\) var\(--dsc-shell-bottom, 6px\) var\(--dsc-rp-right-panel-inset\);/)
  assert.match(css, /\[data-sidebar-right-panel\]\[data-sidebar-right-open\] \[data-dockkit-surface\] \{[^}]*border-radius: var\(--dsc-rp-right-panel-radius\);/s)
  assert.match(css, /\[data-slot="root"\] > div:not\(\[data-rightbar-collapsed\]\) > \[class\*="_centerCol"\] \{\s*padding-right: 0;/)

  // Windows top titlebar strip alignment, concentric 24px/7px tabs, WCO & fullscreen clearances.
  assert.match(css, /html\[data-windows-titlebar\] body\[data-dsh-ruinex\] \[data-sidebar-right-panel\] \[data-dockkit-strip\] \{[^}]*height: var\(--dsc-header-height, 32px\);[^}]*padding: 0 var\(--dsc-wco-inset, 136px\) var\(--dsc-header-bottom-pad, 0px\) 4px;[^}]*gap: 2px;[^}]*-webkit-app-region: drag;/s)
  assert.match(css, /\[data-dockkit-strip\] \[data-dockkit-tab\] \{[^}]*height: 24px;[^}]*border-radius: 7px;[^}]*background: transparent;/s)
  assert.match(css, /\[data-dockkit-tab\]:is\(\[aria-selected="true"\], \[data-active="true"\], \[data-active=""\], \[data-state="active"\]\) \{[^}]*background: var\(--dsc-rp-tab-active\);/s)
  assert.match(css, /padding-inline-start: calc\(var\(--dsc-windows-menu-right, 156px\) \+ 4px\);/)
  assert.match(css, /-webkit-app-region: no-drag !important;/)

  // Guard against resize-lag patterns: no container queries, no root :has(), and no universal-subject :has().
  assert.doesNotMatch(css, /container:\s*dsc-right-card/)
  assert.doesNotMatch(css, /@container\s+dsc-right-card/)
  assert.doesNotMatch(css, /div:has\(\[data-sidebar-right-panel\]/)
  assert.doesNotMatch(css, /\s:has\(/)

  // Host DOM interior stays untouched.
  assert.equal(document.querySelector('[data-files-root]'), hostFilesRoot)
  assert.equal(document.querySelector('[data-dsc-files-header]'), null)
  assert.equal(document.querySelector('[data-dsc-pane-chrome]'), null)

  dispose()
  assert.equal(document.querySelector('style[data-dsc-right-panel-card-shell]'), null)
})
