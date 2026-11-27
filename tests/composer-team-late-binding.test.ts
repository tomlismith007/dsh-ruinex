import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { createHostServices } from '../src/client/compat/host-services.ts'
import type { RuntimeHostContext } from '../src/client/compat/host/context.ts'
import { composerModelFeature } from '../src/client/features/composer-model/mount.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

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

function createLateTeamHost() {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body>'
      + '<main data-conversation-session="s1"></main>'
      + '<div data-slot="conversation.input.model"><button id="native-model">Native model</button></div>'
      + '</body></html>',
    { url: 'http://localhost/' },
  )
  Object.assign(globalThis, { window: dom.window, document: dom.window.document })
  const elementProto = dom.window.Element.prototype as unknown as {
    attachEvent?: (...args: unknown[]) => void
    detachEvent?: (...args: unknown[]) => void
  }
  if (elementProto.attachEvent === undefined) elementProto.attachEvent = () => {}
  if (elementProto.detachEvent === undefined) elementProto.detachEvent = () => {}

  const directoryListeners = new Set<() => void>()
  const teamListeners = new Set<() => void>()
  const modelListeners = new Set<() => void>()
  const writes: { sessionId: string; enabled: boolean }[] = []
  let teamState = { enabled: false, tasks: [] as unknown[] }
  let modelState: { lastUsed: null | { provider: string; model: string } } = { lastUsed: null }
  let state: {
    current: { provider: string; model: string }
    groups: {
      id: string
      name: string
      models: {
        id: string
        name: string
        reasoning: { efforts: { id: string; name: string }[]; defaultEffort: string }
      }[]
    }[]
  } = {
    current: { provider: 'magpie', model: 'deepseek-chat' },
    groups: [{
      id: 'magpie',
      name: 'Magpie',
      models: [{
        id: 'deepseek-chat',
        name: 'DeepSeek Chat',
        reasoning: {
          efforts: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }],
          defaultEffort: 'low',
        },
      }],
    }],
  }
  const directory = {
    store: {
      getSnapshot: () => state,
      subscribe(listener: () => void) {
        directoryListeners.add(listener)
        return () => directoryListeners.delete(listener)
      },
    },
    select() {
      return Promise.resolve({ ok: true, value: undefined })
    },
    load() {
      return Promise.resolve(state)
    },
  }
  const sessionStore = {
    getSnapshot: () => ({ ids: ['s1'], byId: { s1: { origin: 'root' } }, current: 's1' }),
    subscribe() {
      return () => {}
    },
  }
  const teamStore = {
    getSnapshot: () => teamState,
    subscribe(listener: () => void) {
      teamListeners.add(listener)
      return () => teamListeners.delete(listener)
    },
  }
  const modelStore = {
    getSnapshot: () => modelState,
    subscribe(listener: () => void) {
      modelListeners.add(listener)
      return () => modelListeners.delete(listener)
    },
  }
  const sessions = {
    list: sessionStore,
    binding(id: string) {
      if (id !== 's1') return undefined
      return {
        session: {
          getSnapshot: () => ({ subagent: null }),
          projections: {
            faceOf(key: string) {
              return key === 'agentTeam' ? teamStore : modelStore
            },
          },
        },
      }
    },
  }
  const remote = {
    agentTeams: {
      async setEnabled(sessionId: string, enabled: boolean) {
        writes.push({ sessionId, enabled })
        teamState = { ...teamState, enabled }
        for (const listener of teamListeners) listener()
        return { ok: true as const, value: undefined }
      },
    },
  }
  const modelDirectories = { directoryFor: () => directory }
  let sessionsReady = false
  let directoriesReady = false
  const pendingSessions: (() => void)[] = []
  const pendingDirectories: (() => void)[] = []
  const scope = {
    sessions,
    remote,
    modelDirectories,
    get(name: string) {
      if (name === 'sessions') return sessions
      if (name === 'remote') return remote
      if (name === 'modelDirectories') return modelDirectories
      return undefined
    },
    inject(_dependencies: readonly string[], run: (next: RuntimeHostContext) => (() => void) | void) {
      run(scope as unknown as RuntimeHostContext)
    },
  } as unknown as RuntimeHostContext
  const context = {
    get() {
      return undefined
    },
    inject(dependencies: readonly string[], run: (next: RuntimeHostContext) => (() => void) | void) {
      if (dependencies.includes('sessions')) {
        if (sessionsReady) run(scope)
        else pendingSessions.push(() => run(scope))
        return
      }
      if (dependencies.includes('modelDirectories')) {
        if (directoriesReady) run(scope)
        else pendingDirectories.push(() => run(scope))
        return
      }
      run(scope)
    },
  } as unknown as RuntimeHostContext

  return {
    document: dom.window.document,
    context,
    writes,
    provideDirectories() {
      directoriesReady = true
      for (const run of pendingDirectories.splice(0)) run()
    },
    provideSessions() {
      sessionsReady = true
      for (const run of pendingSessions.splice(0)) run()
    },
  }
}

test('a late sessions service keeps the host Team switch inside the theme model menu', async () => {
  const harness = createHarness()
  const host = createLateTeamHost()
  const services = createHostServices(host.context, host.document)
  assert.ok(services.composerAgentTeam)
  assert.ok(services.composerModel)
  let dispose: (() => void) | undefined

  await act(async () => {
    dispose = activateTheme(harness.ctx, {
      document: host.document,
      features: [composerModelFeature],
      host: services,
      logger: harness.logger,
    })
  })

  await act(async () => host.provideDirectories())
  await act(async () => host.document.querySelector<HTMLButtonElement>('.dsc-model-trigger')?.click())

  const native = host.document.querySelector<HTMLButtonElement>('#native-model')
  assert.ok(native)
  assert.equal(native.hidden, true)
  assert.equal(
    host.document.querySelector('.dsc-model-team'),
    null,
    'the Team row waits for the sessions catalog',
  )

  await act(async () => host.provideSessions())

  const team = host.document.querySelector('.dsc-model-team')
  const teamSwitch = host.document.querySelector<HTMLButtonElement>('.dsc-model-team-switch')
  assert.ok(team, 'the Team row appears once the binding face exists')
  assert.ok(teamSwitch)
  assert.equal(teamSwitch.getAttribute('aria-checked'), 'false')
  assert.equal(services.composerAgentTeam.getSnapshot().available, true)

  await act(async () => teamSwitch.click())
  assert.deepEqual(host.writes, [{ sessionId: 's1', enabled: true }])

  act(() => dispose?.())
  harness.dispose()
})
