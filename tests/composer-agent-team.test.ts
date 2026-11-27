import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createComposerAgentTeamPort, createDeferredComposerAgentTeamPort } from '../src/client/compat/host/composer-agent-team.ts'
import type { RuntimeHostContext } from '../src/client/compat/host/context.ts'

function createStore<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => value,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(next: T) {
      value = next
      for (const listener of listeners) listener()
    },
  }
}

function createHarness() {
  const dom = new JSDOM(
    '<!doctype html><html><body><div data-conversation-session="s1"></div></body></html>',
    { url: 'http://localhost/' },
  )
  const team = createStore<unknown>({ enabled: false, tasks: [] })
  const model = createStore<unknown>(undefined)
  let sessionSnapshot: { subagent?: unknown } = { subagent: null }
  const calls: { sessionId: string; enabled: boolean }[] = []
  const binding = {
    session: {
      getSnapshot: () => sessionSnapshot,
      projections: {
        faceOf: (key: string) => key === 'agentTeam' ? team : model,
      },
    },
  }
  const sessions = {
    list: createStore({
      ids: ['s1'],
      byId: { s1: { origin: 'root' } },
      current: 's1',
    }),
    binding: (id: string) => id === 's1' ? binding : undefined,
  }
  const remote = {
    agentTeams: {
      async setEnabled(sessionId: string, enabled: boolean) {
        calls.push({ sessionId, enabled })
        const current = team.getSnapshot() as { tasks: unknown[] }
        team.set({ enabled, tasks: current.tasks })
        return { ok: true, value: undefined }
      },
    },
  }
  const context = {
    sessions,
    remote,
    get(name: string) {
      if (name === 'sessions') return sessions
      if (name === 'remote') return remote
      return undefined
    },
  } as unknown as RuntimeHostContext
  return {
    document: dom.window.document,
    context,
    team,
    model,
    calls,
    setSubagent(value: unknown) {
      sessionSnapshot = { subagent: value }
      team.set({ ...team.getSnapshot() as object })
    },
  }
}

test('the agent-team port mirrors the host projection and writes the same session selection', async () => {
  const host = createHarness()
  const port = createComposerAgentTeamPort(host.context, host.document)
  assert.ok(port)
  const seen: string[] = []
  const off = port.subscribe(() => seen.push(JSON.stringify(port.getSnapshot())))

  assert.deepEqual(port.getSnapshot(), {
    available: true,
    enabled: false,
    disabled: true,
    requiresConfirmation: false,
  })
  host.model.set(null)
  assert.equal(port.getSnapshot().disabled, false)
  host.team.set({ enabled: true, tasks: [] })
  assert.equal(port.getSnapshot().enabled, true)
  host.model.set({ lastUsed: { provider: 'magpie', model: 'deepseek' } })
  assert.equal(port.getSnapshot().requiresConfirmation, true)

  assert.deepEqual(await port.setEnabled(false), { ok: true })
  assert.deepEqual(host.calls, [{ sessionId: 's1', enabled: false }])
  assert.equal(port.getSnapshot().enabled, false)
  assert.ok(seen.length >= 3)

  host.setSubagent({ id: 'child' })
  assert.equal(port.getSnapshot().available, false)
  off()
})

test('the agent-team port is absent without a session binding face', () => {
  const host = createHarness()
  const context = {
    remote: (host.context as unknown as { remote: unknown }).remote,
    get(name: string) {
      return name === 'remote' ? (host.context as unknown as { remote: unknown }).remote : undefined
    },
  } as RuntimeHostContext
  assert.equal(createComposerAgentTeamPort(context, host.document), null)
})

test('the agent-team write face resolves through lazy remote injection', async () => {
  const host = createHarness()
  const remote = (host.context as unknown as { remote: unknown }).remote
  let install: (() => void) | undefined
  const context = {
    get(name: string) {
      return name === 'sessions' ? host.context.sessions : undefined
    },
    inject(dependencies: readonly string[], run: (scope: RuntimeHostContext) => (() => void) | void) {
      assert.deepEqual(dependencies, ['remote', 'remote.agentTeams'])
      install = () => {
        run({
          remote,
          get(name: string) {
            return name === 'remote' ? remote : undefined
          },
        } as unknown as RuntimeHostContext)
      }
    },
  } as unknown as RuntimeHostContext

  const port = createComposerAgentTeamPort(context, host.document)
  assert.ok(port)
  const off = port.subscribe(() => {})
  assert.equal(port.getSnapshot().available, false)
  install?.()
  assert.equal(port.getSnapshot().available, true)
  assert.deepEqual(await port.setEnabled(false), { ok: true })
  assert.deepEqual(host.calls, [{ sessionId: 's1', enabled: false }])
  off()
})

test('the deferred agent-team port attaches once the host publishes sessions', async () => {
  const host = createHarness()
  const sessions = (host.context as unknown as { sessions: unknown }).sessions
  const remote = (host.context as unknown as { remote: unknown }).remote
  const scope = {
    sessions,
    remote,
    get(name: string) {
      if (name === 'sessions') return sessions
      if (name === 'remote') return remote
      return undefined
    },
    inject(_dependencies: readonly string[], run: (next: RuntimeHostContext) => (() => void) | void) {
      run(scope as unknown as RuntimeHostContext)
    },
  } as unknown as RuntimeHostContext
  let deliver: (() => void) | undefined
  const context = {
    get() {
      return undefined
    },
    inject(dependencies: readonly string[], run: (next: RuntimeHostContext) => (() => void) | void) {
      if (dependencies.includes('sessions')) {
        deliver = () => {
          run(scope)
        }
        return
      }
      run(scope)
    },
  } as unknown as RuntimeHostContext

  const port = createDeferredComposerAgentTeamPort(context, host.document)
  const seen: string[] = []
  const off = port.subscribe(() => seen.push(JSON.stringify(port.getSnapshot())))
  assert.equal(port.getSnapshot().available, false)

  deliver?.()
  assert.deepEqual(port.getSnapshot(), {
    available: true,
    enabled: false,
    disabled: true,
    requiresConfirmation: false,
  })
  assert.ok(seen.length >= 1)
  assert.deepEqual(await port.setEnabled(false), { ok: true })
  assert.deepEqual(host.calls, [{ sessionId: 's1', enabled: false }])
  off()
})
