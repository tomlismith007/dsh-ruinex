import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import vm from 'node:vm'
import { JSDOM } from 'jsdom'
import * as React from 'react'
import * as ReactDOMClient from 'react-dom/client'
import * as JSXRuntime from 'react/jsx-runtime'
import type { ThemeHostContext } from '../src/client/activation.ts'

const bundlePath = resolve('lib/client.js')

interface LoadedModule {
  apply(ctx: ThemeHostContext, options?: { document?: Document }): void
  inject: string[]
}

interface LoaderEntry {
  id?: string
  factory?: (require: (id: string) => unknown) => unknown
}

test('built client bundle registers the public activation entry', { skip: !existsSync(bundlePath) }, () => {
  const code = readFileSync(bundlePath, 'utf8')
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  let loaded: LoaderEntry | undefined
  const window = {
    __ModuleLoader__: {
      load(entry: LoaderEntry) {
        loaded = entry
      },
    },
  }

  vm.runInNewContext(code, { window, console })

  assert.ok(loaded)
  assert.equal(loaded.id, 'dsh-deepclaude')
  const factory = loaded.factory
  if (factory === undefined) throw new Error('client bundle did not expose a factory')

  const module = factory((id) => {
    if (id === 'react') return React
    if (id === 'react-dom/client') return ReactDOMClient
    if (id === 'react/jsx-runtime') return JSXRuntime
    throw new Error(`unexpected external module request: ${id}`)
  }) as LoadedModule
  const disposers: (() => void)[] = []
  const ctx: ThemeHostContext = {
    effect(run) {
      const disposer = run()
      if (typeof disposer === 'function') disposers.push(disposer)
    },
  }

  module.apply(ctx, { document: dom.window.document })

  assert.equal(dom.window.document.body.getAttribute('data-dsh-deepclaude'), 'true')
  assert.deepEqual([...module.inject], [
    'slots', 'theme', 'locale',
    'uiWorkspace', 'configForms', 'sessions', 'workspaces', 'uiSession',
    'uiConversation', 'conversation',
    'remote', 'remote.commands', 'remote.schedule', 'remote.pluginManager',
    'layout', 'modelDirectories', 'sidebarRight', 'sidebarRightTabs',
  ])

  for (const disposer of disposers.splice(0).reverse()) disposer()
  assert.equal(dom.window.document.body.hasAttribute('data-dsc-theme'), false)
})
