import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { rightSidebarThemeFeature } from '../src/client/features/right-sidebar/mount.ts'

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

test('right sidebar theme mounts DockKit token styles without touching host nodes', () => {
  const document = new JSDOM(
    '<!doctype html><html><head></head><body><aside data-sidebar-right-panel><header data-sidebar-right-header><button data-dockkit-tab data-active="true">Files</button></header><section data-dockkit-pane id="pane">Pane</section></aside></body></html>',
  ).window.document
  const harness = createHarness()
  const pane = document.querySelector('#pane')
  const tab = document.querySelector('[data-dockkit-tab]')

  const dispose = activateTheme(harness.ctx, {
    document,
    features: [rightSidebarThemeFeature],
    host: {},
    logger: harness.logger,
  })

  const style = document.querySelector('style[data-dsc-right-sidebar-style]')
  assert.ok(style)
  assert.match(style.textContent ?? '', /\[data-sidebar-right-panel\]/)
  assert.match(style.textContent ?? '', /\[data-rightbar-collapsed\].*aria-hidden="true"/)
  assert.match(style.textContent ?? '', /\[data-dockkit-tab\]/)
  assert.match(style.textContent ?? '', /--dsc-surface/)
  assert.match(style.textContent ?? '', /data-dsc-file-open="true"/)
  /* The resize seam: the host's 8px handle is centred on the panel's layout
     edge, which the card's inset leaves 8px away from the border the reader
     aims at, so the handle is widened to reach it and the card answers the
     gesture through one inherited token. */
  assert.match(style.textContent ?? '', /\[data-side="rightbar"\] \{[^}]*width: 20px/)
  assert.match(style.textContent ?? '', /--dsc-panel-edge: var\(--dsc-border-strong\)/)
  assert.match(style.textContent ?? '', /--dsc-panel-edge: var\(--dsc-accent\)/)
  assert.match(style.textContent ?? '', /--dsc-panel-shadow: none/)
  assert.equal(document.querySelector('#pane'), pane)
  assert.equal(document.querySelector('[data-dockkit-tab]'), tab)

  dispose()
  assert.equal(document.querySelector('style[data-dsc-right-sidebar-style]'), null)
  assert.equal(document.querySelector('#pane'), pane)
})
