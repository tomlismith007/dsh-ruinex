/**
 * The running line's source: the open turn and its newest activity, read from
 * the host's public chat target for the conversation on screen.
 *
 * The adapter is lazy: it resolves the target on the first read or the first
 * subscriber, re-subscribes when the reader changes sessions, and degrades to
 * "nothing runs" when the host exposes no chat target at all. The line keeps its
 * DOM fallback for that case, so a host without the target still names the fish.
 */
import type { RunningLinePort, RunningLineReading } from '../contracts/running-line.ts'
import { EMPTY_RUNNING_READING } from '../contracts/running-line.ts'
import type { Disposer } from '../core/cleanup.ts'
import {
  currentSessionId,
  findChatTarget,
  openTurn,
  readTurnActivity,
  record,
  type ChatTarget,
  type RuntimeHostContext,
} from './host/chat-activity.ts'

export function createRunningLineSignal(context: RuntimeHostContext, document: Document): RunningLinePort {
  const listeners = new Set<() => void>()
  let followed: string | null | undefined
  let stop: Disposer | null = null
  let chat: ChatTarget | null = null
  let released = false

  const notify = (): void => {
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch {
        // A UI listener must not break the host's notification chain.
      }
    }
  }

  const unfollow = (): void => {
    if (stop !== null) stop()
    stop = null
    chat = null
    followed = undefined
  }

  const follow = (sessionId: string | null): void => {
    if (released || sessionId === followed) return
    unfollow()
    followed = sessionId
    if (sessionId === null) return
    const target = findChatTarget(context, sessionId)
    if (target === null) {
      followed = undefined
      return
    }
    chat = target
    stop = target.subscribe(notify)
  }

  const read = (): RunningLineReading => {
    if (released) return EMPTY_RUNNING_READING
    follow(currentSessionId(context, document))
    if (chat === null) return EMPTY_RUNNING_READING
    const snapshot = chat.getSnapshot() ?? {}
    const turn = openTurn(snapshot)
    if (turn === null) return EMPTY_RUNNING_READING
    const activity = readTurnActivity(snapshot, turn)
    const startTime = typeof turn.start?.time === 'number' ? turn.start.time : null
    if (activity === null) {
      return { turn: turn.turn, startTime, newestKind: null, reasoningText: null, call: null }
    }
    if (activity.kind === 'tools') {
      return { turn: turn.turn, startTime, newestKind: 'tools', reasoningText: null, call: activity.call }
    }
    const reasoning = record(activity.reasoning)
    return {
      turn: turn.turn,
      startTime,
      newestKind: activity.newest,
      reasoningText: typeof reasoning?.text === 'string' ? reasoning.text : null,
      call: null,
    }
  }

  return {
    read,
    subscribe(listener) {
      if (released) return () => undefined
      listeners.add(listener)
      follow(currentSessionId(context, document))
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) unfollow()
      }
    },
  }
}
