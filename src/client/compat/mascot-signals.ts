import type { MascotLevel, MascotReading, MascotSignalsPort } from '../contracts/mascot.ts'
import type { RuntimeHostContext } from './host/context.ts'

type Unsubscribe = () => void

interface Store<T> {
  getSnapshot(): T
  subscribe(listener: () => void): Unsubscribe
}

interface StatusEntry {
  readonly running?: boolean
  readonly pendingInteraction?: { readonly kind?: string }
}

interface SessionRow {
  readonly running?: boolean
  readonly origin?: string
}

interface SessionListSnapshot {
  readonly ids?: readonly string[]
  readonly byId?: Readonly<Record<string, SessionRow>>
}

interface StepSnapshot {
  readonly status?: string
  readonly data?: { get?(key: string): unknown }
}

interface TurnSnapshot {
  readonly turn?: number
  readonly status?: string
  readonly steps?: readonly StepSnapshot[]
}

interface RunningCallSnapshot {
  readonly turn?: number
}

interface ChatSnapshot {
  readonly timeline?: {
    readonly turnOrder?: readonly number[]
    readonly turns?: unknown
  }
  readonly legacy?: {
    readonly runningCalls?: readonly RunningCallSnapshot[]
  }
}

interface ChatTarget {
  getSnapshot(): ChatSnapshot | null
  subscribe(listener: () => void): Unsubscribe
}

interface FeedEntry {
  readonly type?: string
  readonly event?: {
    readonly type?: string
    readonly data?: unknown
  }
}

interface FeedSnapshot {
  readonly entries?: readonly FeedEntry[]
  readonly change?: {
    readonly kind?: string
    readonly entries?: readonly FeedEntry[]
  }
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : undefined
}

function resolve<T>(context: RuntimeHostContext, name: string, direct: T | undefined): T | undefined {
  try {
    const get = context.get
    if (typeof get === 'function') {
      const value = get(name)
      if (value !== undefined) return value as T
    }
  } catch {
    // A host without this service is a normal degraded case.
  }
  return direct
}

function currentSessionId(context: RuntimeHostContext, document: Document): string | null {
  const fromDom = document.querySelector<HTMLElement>('[data-conversation-session]')
    ?.getAttribute('data-conversation-session')
  if (fromDom !== null && fromDom !== undefined && fromDom !== '') return fromDom
  const current = resolve(context, 'uiSession', context.uiSession)?.currentSessionId
  return typeof current === 'string' && current !== '' ? current : null
}

function isRunning(
  id: string,
  status: ReadonlyMap<string, StatusEntry> | null,
  list: SessionListSnapshot | null,
): boolean {
  const live = status === null ? undefined : status.get(id)?.running
  return (live ?? list?.byId?.[id]?.running) === true
}

function busySessions(
  status: ReadonlyMap<string, StatusEntry> | null,
  list: SessionListSnapshot | null,
): number {
  if (list === null || !Array.isArray(list.ids)) return 0
  let busy = 0
  for (const id of list.ids) {
    if (list.byId?.[id]?.origin !== 'subagent' && isRunning(id, status, list)) busy += 1
  }
  return busy
}

function pending(status: ReadonlyMap<string, StatusEntry> | null): boolean {
  if (status === null) return false
  for (const entry of status.values()) {
    if (entry.pendingInteraction !== undefined) return true
  }
  return false
}

/** What the open turn is doing, read from the chat target's snapshot. */
function turnPhase(snapshot: ChatSnapshot): 'thinking' | 'working' | null {
  const order = Array.isArray(snapshot.timeline?.turnOrder) ? snapshot.timeline.turnOrder : []
  if (order.length === 0) return null
  const last = order[order.length - 1]
  const turns = snapshot.timeline?.turns
  let turn: TurnSnapshot | undefined
  if (turns instanceof Map) {
    turn = turns.get(last) as TurnSnapshot | undefined
  } else if (typeof turns === 'object' && turns !== null) {
    turn = (turns as Record<string, TurnSnapshot>)[String(last)]
  }
  if (turn === undefined || turn.status !== 'open') return null

  const activity = readTurnActivity(snapshot, turn)
  if (activity === null) return 'thinking'
  if (activity.kind === 'tools') return 'working'
  return activity.newest === null || activity.newest === 'reasoning' ? 'thinking' : 'working'
}

function readTurnActivity(
  snapshot: ChatSnapshot,
  turn: TurnSnapshot,
): { kind: 'assistant' | 'tools'; newest: string | null } | null {
  const steps = turn.steps
  if (Array.isArray(steps) && steps.length > 0) {
    const step = steps[steps.length - 1]
    if (step !== undefined && step.status === 'running' && typeof step.data?.get === 'function') {
      const assistant = record(step.data.get('assistant-step'))
      if (assistant !== undefined) {
        const blocks = Array.isArray(assistant.blocks) ? assistant.blocks : []
        const newest = blocks.length > 0 ? record(blocks[blocks.length - 1])?.kind : null
        return { kind: 'assistant', newest: typeof newest === 'string' ? newest : null }
      }
    }
  }

  const calls = snapshot.legacy?.runningCalls
  if (Array.isArray(calls)) {
    for (let index = calls.length - 1; index >= 0; index -= 1) {
      if (calls[index]?.turn === turn.turn) return { kind: 'tools', newest: null }
    }
  }
  return null
}

function levelFor(
  sessionId: string | null,
  status: ReadonlyMap<string, StatusEntry> | null,
  list: SessionListSnapshot | null,
  phase: 'thinking' | 'working' | null,
): MascotLevel {
  if (sessionId === null) {
    if (pending(status)) return 'thinking'
    return busySessions(status, list) > 0 ? 'working' : 'idle'
  }
  if (status?.get(sessionId)?.pendingInteraction !== undefined) return 'thinking'
  if (phase === 'working') return 'working'
  if (phase === 'thinking' || isRunning(sessionId, status, list)) return 'thinking'
  return 'idle'
}

/**
 * Read the composer mascot's level and error moments from the host.
 *
 * The adapter is lazy: it resolves services on the first read (or the first
 * subscriber), re-subscribes when a source is replaced, and follows only the
 * open conversation's feed. Historical feed entries are never treated as
 * moments; only entries appended after the subscription are.
 */
export function createMascotSignals(context: RuntimeHostContext, document: Document): MascotSignalsPort {
  const listeners = new Set<() => void>()
  let statusSource: Store<ReadonlyMap<string, StatusEntry>> | undefined
  let stopStatus: Unsubscribe | null = null
  let listSource: Store<SessionListSnapshot> | undefined
  let stopList: Unsubscribe | null = null
  let followed: string | null | undefined
  let stopFeed: Unsubscribe | null = null
  let stopChat: Unsubscribe | null = null
  let chat: ChatTarget | null = null
  let moment: { readonly state: 'error'; readonly holdMs: number; readonly seq: number } | null = null
  let seq = 0
  let started = false

  function notify(): void {
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch {
        // A UI listener must not break the host signal chain.
      }
    }
  }

  function triggerError(): void {
    seq += 1
    moment = { state: 'error', holdMs: 4_800, seq }
    notify()
  }

  function processEntries(entries: readonly FeedEntry[]): void {
    for (const entry of entries) {
      if (entry.type !== 'event' || entry.event === undefined) continue
      const event = entry.event
      if (event.type === 'tool/result') {
        const data = record(event.data)
        const message = record(data?.message)
        const error = record(data?.error)
        if (message?.isError === true && error?.name !== 'AbortError') triggerError()
      } else if (event.type === 'turn/end') {
        const reason = record(record(event.data)?.reason)
        const kind = reason?.kind
        if (kind === 'error' || kind === 'blocked') triggerError()
      }
    }
  }

  function unfollow(): void {
    if (stopFeed !== null) stopFeed()
    stopFeed = null
    if (stopChat !== null) stopChat()
    stopChat = null
    chat = null
    followed = undefined
  }

  function follow(sessionId: string | null): void {
    if (sessionId === followed) return
    unfollow()
    followed = sessionId
    if (sessionId === null) return

    const sessions = resolve(context, 'sessions', context.sessions)
    const feed = sessions?.binding?.(sessionId)?.eventSource as Store<FeedSnapshot> | undefined
    if (feed === undefined || typeof feed.subscribe !== 'function') {
      followed = undefined
      return
    }

    const conversation = resolve(context, 'uiConversation', context.uiConversation)
    const target = conversation?.binding(sessionId)?.target('chat')
    if (target !== null && target !== undefined) {
      chat = target as unknown as ChatTarget
      stopChat = target.subscribe(notify)
    }

    stopFeed = feed.subscribe(() => {
      const snapshot = feed.getSnapshot()
      const change = snapshot.change
      if (change?.kind === 'replace') {
        notify()
        return
      }
      if (change?.kind !== 'append') return
      processEntries(change.entries ?? [])
    })
  }

  function statusOf(): ReadonlyMap<string, StatusEntry> | null {
    const source = resolve(context, 'uiSession', context.uiSession)?.sessionStatus
    if (source !== statusSource) {
      if (stopStatus !== null) stopStatus()
      statusSource = source
      stopStatus = typeof source?.subscribe === 'function' ? source.subscribe(notify) : null
    }
    return typeof source?.getSnapshot === 'function' ? source.getSnapshot() : null
  }

  function listOf(): SessionListSnapshot | null {
    const source = resolve(context, 'sessions', context.sessions)?.list
    if (source !== listSource) {
      if (stopList !== null) stopList()
      listSource = source as Store<SessionListSnapshot> | undefined
      stopList = typeof listSource?.subscribe === 'function' ? listSource.subscribe(notify) : null
    }
    return typeof listSource?.getSnapshot === 'function' ? listSource.getSnapshot() : null
  }

  function ensureStarted(): void {
    if (started) return
    started = true
    statusOf()
    listOf()
  }

  function read(): MascotReading {
    ensureStarted()
    const sessionId = currentSessionId(context, document)
    follow(sessionId)
    const status = statusOf()
    const list = listOf()
    const phase = sessionId === null || chat === null ? null : turnPhase(chat.getSnapshot() ?? {})
    return { sessionId, level: levelFor(sessionId, status, list, phase), moment }
  }

  function subscribe(listener: () => void): Unsubscribe {
    ensureStarted()
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) unfollow()
    }
  }

  return { read, subscribe }
}

