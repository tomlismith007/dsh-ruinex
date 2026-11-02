import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeFeature, ThemeLogger } from '../src/client/activation.ts'
import type { HostServices } from '../src/client/contracts/host.ts'
import { hostBuildFeature } from '../src/client/compat/host-build.ts'
import { themeTokensFeature } from '../src/client/theme/mount.ts'
import { rightSidebarStatusFeature } from '../src/client/features/right-sidebar-status/mount.ts'
import { rightSidebarThemeFeature } from '../src/client/features/right-sidebar/mount.ts'
import { bottomWorkbenchFeature } from '../src/client/features/bottom-workbench/mount.ts'
import { browserEntryFeature } from '../src/client/features/browser-entry/mount.ts'

const HOST_HTML = `<!doctype html><html lang="en"><head></head><body data-platform="win32">
<div data-slot="root"><div class="mP3x-q_frame">
  <aside data-slot="sidebar"><button data-row-key="session:s1">Alpha</button></aside>
  <main data-slot="main.conversation">
    <header data-slot="conversation.header">
      <div data-slot="conversation.session.header.utilities"></div>
    </header>
    <section data-slot="conversation.input.model"></section>
    <section data-slot="conversation.input.effort"></section>
    <section data-slot="conversation.input.permission"></section>
    <section data-slot="conversation.input.context"></section>
  </main>
  <aside data-sidebar-right-panel>
    <button role="tab" data-dockkit-tab="files">Files</button>
    <button role="tab" data-dockkit-tab="browser">Browser</button>
    <button role="tab" data-dockkit-tab="terminal">Terminal</button>
    <div data-dockkit-pane></div>
  </aside>
  <div data-dsh-bottom-panel id="bottom"><button data-dsh-bottom-toggle>Terminal</button></div>
</div></div>
</body></html>`

const COMPATIBILITY_FEATURES: readonly ThemeFeature[] = [
  themeTokensFeature,
  hostBuildFeature,
  rightSidebarStatusFeature,
  rightSidebarThemeFeature,
  bottomWorkbenchFeature,
  browserEntryFeature,
]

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
  return { ctx, logger, dispose() { for (const disposer of disposers.splice(0).reverse()) disposer() } }
}

function createDocument(html = HOST_HTML) {
  const dom = new JSDOM(html, { url: 'http://localhost/' })
  Object.assign(globalThis, { window: dom.window, document: dom.window.document })
  return dom.window.document
}

function createHost(omit: readonly (keyof HostServices)[] = []): HostServices {
  const host: Record<string, unknown> = {
    rightSidebarStatus: { getSnapshot: () => ({ available: true, tabs: ['files', 'browser', 'terminal'] }) },
    bottomWorkbench: { getSnapshot: () => ({ available: true, features: ['tabMeta'] }) },
    browserEntry: { available: true, open() {} },
  }
  for (const key of omit) delete host[key]
  return host as HostServices
}

function activate(document: Document, host: HostServices) {
  const harness = createHarness()
  const dispose = activateTheme(harness.ctx, {
    document,
    features: COMPATIBILITY_FEATURES,
    host,
    logger: harness.logger,
  })
  return { dispose, harness }
}

test('the supported host matrix keeps host nodes and adds no duplicate pane UI', () => {
  const document = createDocument()
  const hostNodes = {
    root: document.querySelector('[data-slot="root"]'),
    sidebar: document.querySelector('[data-slot="sidebar"]'),
    conversation: document.querySelector('[data-slot="main.conversation"]'),
    header: document.querySelector('[data-slot="conversation.header"]'),
    rightPanel: document.querySelector('[data-sidebar-right-panel]'),
    bottomPanel: document.querySelector('#bottom'),
    tabs: Array.from(document.querySelectorAll('[role="tab"]')),
  }
  const { dispose, harness } = activate(document, createHost())

  assert.equal(document.body.getAttribute('data-dsc-host-build'), 'identified')
  assert.equal(document.body.getAttribute('data-dsc-host-support'), 'supported')
  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')
  assert.equal(document.body.getAttribute('data-dsc-theme'), 'true')
  assert.ok(document.querySelector('style[data-dsc-theme-tokens]'))
  assert.equal(document.body.getAttribute('data-dsc-right-sidebar'), 'available')
  assert.equal(document.body.getAttribute('data-dsc-bottom-workbench'), 'available')

  assert.equal(document.querySelector('[data-slot="root"]'), hostNodes.root)
  assert.equal(document.querySelector('[data-slot="sidebar"]'), hostNodes.sidebar)
  assert.equal(document.querySelector('[data-slot="main.conversation"]'), hostNodes.conversation)
  assert.equal(document.querySelector('[data-slot="conversation.header"]'), hostNodes.header)
  assert.equal(document.querySelector('[data-sidebar-right-panel]'), hostNodes.rightPanel)
  assert.equal(document.querySelector('#bottom'), hostNodes.bottomPanel)

  const tabs = Array.from(document.querySelectorAll('[role="tab"]'))
  assert.deepEqual(tabs, hostNodes.tabs)
  assert.equal(tabs.length, 3)
  assert.equal(document.querySelectorAll('[data-sidebar-right-panel] [data-dockkit-tab]').length, 3)

  assert.equal(document.querySelectorAll('[data-dsc-browser-entry]').length, 1)
  for (const selector of ['[data-dsc-tab]', '[data-dsc-file-viewer]', '[data-dsc-terminal]', '[data-dsc-context-panel]', '[data-dsc-cost]', '[data-dsc-balance]', '[data-dsc-peak]']) {
    assert.equal(document.querySelector(selector), null, `unexpected duplicate UI: ${selector}`)
  }
  const header = document.querySelector('[data-slot="conversation.session.header.utilities"]')
  assert.ok(header)
  assert.deepEqual(Array.from(header.querySelectorAll('button')).map(button => button.textContent), ['Browser'])

  dispose()
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
  assert.equal(document.body.hasAttribute('data-dsc-theme'), false)
  assert.equal(document.body.hasAttribute('data-dsc-host-build'), false)
  assert.equal(document.querySelector('style[data-dsc-theme-tokens]'), null)
  assert.equal(document.querySelector('[data-dsc-browser-entry]'), null)
  assert.equal(document.querySelector('[data-sidebar-right-panel]'), hostNodes.rightPanel)
  assert.equal(document.querySelector('#bottom'), hostNodes.bottomPanel)
  harness.dispose()
})

test('absent better-sidebar renders no bottom shell', () => {
  const document = createDocument()
  document.querySelector('[data-dsh-bottom-panel]')?.remove()
  const { dispose } = activate(document, createHost(['bottomWorkbench']))
  assert.equal(document.body.getAttribute('data-dsc-bottom-workbench'), 'unavailable')
  assert.equal(document.querySelector('style[data-dsc-bottom-workbench-style]'), null)
  assert.equal(document.querySelector('[data-dsh-bottom-panel]'), null)
  dispose()
})

test('absent host right sidebar and tabs render no theme entries', () => {
  const document = createDocument()
  const header = document.querySelector('[data-slot="conversation.session.header.utilities"]')
  assert.ok(header)
  const { dispose } = activate(document, createHost(['rightSidebarStatus', 'browserEntry']))
  assert.equal(document.body.getAttribute('data-dsc-right-sidebar'), 'unavailable')
  assert.equal(header.querySelectorAll('button, a').length, 0)
  assert.equal(document.querySelectorAll('[data-sidebar-right-panel] [role="tab"]').length, 3)
  dispose()
})

test('absent browser kind renders no browser entry', () => {
  const document = createDocument()
  const header = document.querySelector('[data-slot="conversation.session.header.utilities"]')
  assert.ok(header)
  const { dispose } = activate(document, createHost(['browserEntry']))
  assert.equal(header.querySelector('[data-dsc-browser-entry]'), null)
  assert.equal(document.querySelector('style[data-dsc-browser-style]'), null)
  dispose()
})

test('an unknown host build keeps tokens, reports a diagnostic, and cleans up', () => {
  const document = createDocument(HOST_HTML.replace('mP3x-q_frame', 'unknown_frame'))
  const { dispose } = activate(document, createHost())
  assert.equal(document.body.getAttribute('data-dsc-host-build'), 'unknown')
  assert.equal(document.body.getAttribute('data-dsc-host-support'), 'unknown')
  assert.ok(document.querySelector('[data-dsc-host-diagnostic]'))
  assert.ok(document.querySelector('style[data-dsc-theme-tokens]'))
  assert.equal(document.body.getAttribute('data-dsh-deepclaude'), 'true')

  dispose()
  assert.equal(document.querySelector('[data-dsc-host-diagnostic]'), null)
  assert.equal(document.querySelector('style[data-dsc-theme-tokens]'), null)
  assert.equal(document.body.hasAttribute('data-dsh-deepclaude'), false)
})

test('the web platform is not claimed as a supported build', () => {
  const document = createDocument(HOST_HTML.replace('data-platform="win32"', 'data-platform="web"'))
  const { dispose } = activate(document, createHost())
  assert.equal(document.body.dataset.platform, 'web')
  assert.equal(document.body.getAttribute('data-dsc-host-support'), 'unknown')
  dispose()
})
