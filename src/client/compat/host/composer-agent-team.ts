import type {
  AgentTeamSnapshot,
  AgentTeamWriteResult,
  ComposerAgentTeamPort,
} from '../../contracts/composer-agent-team.ts'
import type { RuntimeHostContext, SessionBindingLike } from './context.ts'
import { service } from './context.ts'
import { activeSessionId } from './composer.ts'

const EMPTY: AgentTeamSnapshot = {
  available: false,
  enabled: false,
  disabled: true,
  requiresConfirmation: false,
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function sameSnapshot(left: AgentTeamSnapshot, right: AgentTeamSnapshot): boolean {
  return left.available === right.available
    && left.enabled === right.enabled
    && left.disabled === right.disabled
    && left.requiresConfirmation === right.requiresConfirmation
}

function snapshotOf(
  context: RuntimeHostContext,
  binding: SessionBindingLike | null,
  sessionId: string | null,
): AgentTeamSnapshot {
  if (binding === null || sessionId === null) return EMPTY
  const session = binding.session
  const subagent = session?.getSnapshot?.().subagent
  if (subagent !== null && subagent !== undefined) return EMPTY
  const listed = service(context, 'sessions')?.list?.getSnapshot().byId?.[sessionId]
  if (listed?.origin === 'subagent') return EMPTY

  const mode = session?.projections?.faceOf?.('agentTeam')?.getSnapshot()
  if (!isRecord(mode) || typeof mode.enabled !== 'boolean') return EMPTY
  const modelSelection = session?.projections?.faceOf?.('modelSelection')?.getSnapshot()
  return {
    available: true,
    enabled: mode.enabled,
    disabled: modelSelection === undefined,
    requiresConfirmation: isRecord(modelSelection)
      && modelSelection.lastUsed !== null
      && modelSelection.lastUsed !== undefined,
  }
}

/**
 * Read the same per-session `agentTeam` projection the host's model menu uses
 * and write through the same `remote.agentTeams` boundary. The switch only
 * exists when both the projection and write service are published.
 */
export function createComposerAgentTeamPort(
  context: RuntimeHostContext,
  document: Document,
): ComposerAgentTeamPort | null {
  const sessions = service(context, 'sessions')
  const remote = service(context, 'remote')
  if (sessions?.binding === undefined || remote === undefined) return null

  const listeners = new Set<() => void>()
  let snapshot = EMPTY
  let boundSession: string | null = null
  let bound: SessionBindingLike | null = null
  let offDirectory: (() => void) | undefined
  let offModel: (() => void) | undefined
  let offList: (() => void) | undefined

  const notify = () => {
    for (const listener of [...listeners]) listener()
  }
  const publish = () => {
    const next = snapshotOf(context, bound, boundSession)
    if (sameSnapshot(snapshot, next)) return
    snapshot = next
    notify()
  }
  const unbind = () => {
    offDirectory?.()
    offModel?.()
    offDirectory = undefined
    offModel = undefined
    boundSession = null
    bound = null
  }
  const bind = (sessionId: string | null) => {
    unbind()
    if (sessionId === null) {
      publish()
      return
    }
    const next = sessions.binding?.(sessionId) ?? null
    boundSession = sessionId
    bound = next
    const projections = next?.session?.projections
    offDirectory = projections?.faceOf?.('agentTeam')?.subscribe(publish)
    offModel = projections?.faceOf?.('modelSelection')?.subscribe(publish)
    publish()
  }
  const sync = () => {
    const next = activeSessionId(context, document)
    if (next !== boundSession) bind(next)
    else publish()
  }
  const attach = () => {
    if (offList !== undefined) return
    offList = sessions.list?.subscribe(sync)
    sync()
  }
  const detach = () => {
    offList?.()
    offList = undefined
    unbind()
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1) attach()
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) detach()
      }
    },
    async setEnabled(enabled): Promise<AgentTeamWriteResult> {
      const sessionId = activeSessionId(context, document)
      if (sessionId === null) {
        return { ok: false, message: 'no active session' }
      }
      try {
        const setEnabled = service(context, 'remote')?.agentTeams?.setEnabled
        if (setEnabled === undefined) {
          return { ok: false, message: 'agent teamwork is unavailable' }
        }
        const response = await setEnabled(sessionId, enabled)
        sync()
        return response.ok
          ? { ok: true }
          : { ok: false, message: `${response.error.code}: ${response.error.message}` }
      } catch (error) {
        return {
          ok: false,
          message: error instanceof Error ? error.message : String(error),
        }
      }
    },
  }
}
