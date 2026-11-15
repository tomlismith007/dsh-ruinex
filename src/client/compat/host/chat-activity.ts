/**
 * The open turn, read from the host's public chat target.
 *
 * `uiConversation.binding(sessionId).target('chat')` publishes the timeline and
 * the running-call list; both are host data, never theme state. The shapes below
 * are the parts this theme reads, mirrored from the reference plugin's
 * `engine/src/host.ts` and `contracts/src/services.ts`. Every field is optional
 * because a host build may publish fewer of them.
 */
import { service, type ChatTargetLike, type RuntimeHostContext } from './context.ts'

export type { RuntimeHostContext }

type Unsubscribe = () => void

export interface ChatSnapshot {
  readonly timeline?: {
    readonly turnOrder?: readonly number[]
    readonly turns?: unknown
  }
  readonly legacy?: {
    readonly runningCalls?: readonly RunningCallSnapshot[]
  }
}

export interface ChatTarget extends ChatTargetLike {
  getSnapshot(): ChatSnapshot | null
  subscribe(listener: () => void): Unsubscribe
}

export interface BlockSnapshot {
  readonly kind?: string
  readonly phase?: string
  readonly name?: string
  readonly argsRaw?: unknown
  readonly text?: string
}

export interface StepSnapshot {
  readonly status?: string
  readonly data?: { get?(key: string): unknown }
}

export interface TurnSnapshot {
  readonly turn: number
  readonly status?: string
  readonly steps?: readonly StepSnapshot[]
  readonly start?: { readonly time?: number }
}

export interface RunningCallSnapshot {
  readonly turn?: number
  readonly name?: string
  readonly phase?: string
  readonly argsRaw?: unknown
}

export interface AssistantActivity {
  readonly kind: 'assistant'
  /** The newest block's kind, or null when the step has no blocks yet. */
  readonly newest: string | null
  /** The newest block when it is reasoning, for the model's own clause. */
  readonly reasoning: BlockSnapshot | null
}

export interface ToolsActivity {
  readonly kind: 'tools'
  readonly call: RunningCallSnapshot
}

export type TurnActivity = AssistantActivity | ToolsActivity

export function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : undefined
}

/** The conversation the reader is looking at, from the DOM or the session service. */
export function currentSessionId(context: RuntimeHostContext, document: Document): string | null {
  const fromDom = document.querySelector<HTMLElement>('[data-conversation-session]')
    ?.getAttribute('data-conversation-session')
  if (fromDom !== null && fromDom !== undefined && fromDom !== '') return fromDom
  const uiSession = service(context, 'uiSession') as { readonly currentSessionId?: string | null } | undefined
  const current = uiSession?.currentSessionId
  return typeof current === 'string' && current !== '' ? current : null
}

/** The chat target for one session, or null while the host has no binding. */
export function findChatTarget(context: RuntimeHostContext, sessionId: string): ChatTarget | null {
  const conversation = service(context, 'uiConversation')
  const target = conversation?.binding?.(sessionId)?.target?.('chat')
  if (target === null || target === undefined) return null
  const store = target as Partial<ChatTarget>
  if (typeof store.getSnapshot !== 'function' || typeof store.subscribe !== 'function') return null
  return target as ChatTarget
}

function turnsOf(snapshot: ChatSnapshot): Map<number, TurnSnapshot> | null {
  const turns = snapshot.timeline?.turns
  if (turns instanceof Map) return turns as Map<number, TurnSnapshot>
  const shaped = record(turns)
  if (shaped === undefined) return null
  const map = new Map<number, TurnSnapshot>()
  for (const [key, value] of Object.entries(shaped)) {
    const turn = record(value)
    if (turn === undefined) continue
    const id = Number(key)
    if (Number.isFinite(id)) map.set(id, value as TurnSnapshot)
  }
  return map
}

/** The newest turn that is still open, or null when the transcript is settled. */
export function openTurn(snapshot: ChatSnapshot): TurnSnapshot | null {
  const order = Array.isArray(snapshot.timeline?.turnOrder) ? snapshot.timeline.turnOrder : []
  if (order.length === 0) return null
  const turns = turnsOf(snapshot)
  if (turns === null) return null
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const turn = turns.get(order[index])
    if (turn !== undefined && turn.status === 'open') return turn
  }
  return null
}

/** What the turn's newest step is doing: a streaming assistant block or tool calls. */
export function readTurnActivity(snapshot: ChatSnapshot, turn: TurnSnapshot): TurnActivity | null {
  const steps = turn.steps
  if (Array.isArray(steps) && steps.length > 0) {
    const step = steps[steps.length - 1]
    const assistant = typeof step?.data?.get === 'function' ? record(step.data.get('assistant-step')) : undefined
    // The host shows a step as running until its data carries a final node; a
    // final step has handed its words to the reply and says nothing new.
    if (assistant !== undefined && assistant.finalNode === undefined) {
      const blocks = Array.isArray(assistant.blocks) ? assistant.blocks : []
      const newest = blocks.length > 0 ? record(blocks[blocks.length - 1]) : undefined
      const kind = newest?.kind
      return {
        kind: 'assistant',
        newest: typeof kind === 'string' ? kind : null,
        reasoning: kind === 'reasoning' ? newest as BlockSnapshot : null,
      }
    }
  }

  const calls = snapshot.legacy?.runningCalls
  if (Array.isArray(calls)) {
    for (let index = calls.length - 1; index >= 0; index -= 1) {
      const call = calls[index]
      if (call?.turn === turn.turn) return { kind: 'tools', call }
    }
  }
  return null
}
