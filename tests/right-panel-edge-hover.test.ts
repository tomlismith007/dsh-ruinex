import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeLogger } from '../src/client/activation.ts'
import { rightPanelFeature } from '../src/client/features/right-panel/mount.ts'

const logger: ThemeLogger = { error() {} }

test('the rightbar drag band reaches the card border readers aim at', () => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-dockkit-surface></div>
    </div>
    <div data-side="rightbar"></div>
  </body></html>`)
  const document = dom.window.document
  const dispose = activateTheme({ effect() {} }, { document, logger, features: [rightPanelFeature], host: {} })

  const css = document.querySelector('style[data-dsc-right-panel-frame]')?.textContent ?? ''
  assert.match(css, /\[data-side="rightbar"\] \{[^}]*width: calc\(4px \+ var\(--dsc-rp-right-panel-inset, 8px\) \+ 1px\);/u)
  assert.match(css, /\[data-side="rightbar"\] \{[^}]*z-index: calc\(var\(--dsh-dockkit-float-layer, 60\) \+ 2\);/u)
  assert.match(css, /\[data-side="rightbar"\] \{[^}]*cursor: col-resize;/u)

  dispose()
})
