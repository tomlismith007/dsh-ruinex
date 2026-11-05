import type { MascotLevel, MascotReading, MascotState } from '../../contracts/mascot.ts'

/** A state must stay put for this long before a lower-priority state replaces it. */
export const MIN_SHOW_MS = 1_000
/** The composer is idle this long before the whale falls asleep. */
export const SLEEP_AFTER_MS = 60_000

const PRIORITY: Readonly<Record<MascotState, number>> = {
  idle: 1,
  sleeping: 1,
  thinking: 2,
  working: 3,
  error: 10,
}

/** Player-owned memory; no DOM, no timers, easy to test by moving `now`. */
export interface MascotStage {
  sessionId: string | null
  level: MascotLevel
  momentSeq: number
  momentUntil: number
  asleep: boolean
  quietSince: number
  current: MascotState
  currentSince: number
}

export interface MascotStep {
  readonly state: MascotState
  readonly changed: boolean
  readonly nextAt: number | null
}

export function freshMascotStage(now: number): MascotStage {
  return {
    sessionId: null,
    level: 'idle',
    momentSeq: 0,
    momentUntil: 0,
    asleep: false,
    quietSince: now,
    current: 'idle',
    currentSince: now,
  }
}

function levelState(level: MascotLevel): MascotState {
  return level === 'working' ? 'working' : level === 'thinking' ? 'thinking' : 'idle'
}

/**
 * Fold one reading into the stage. `nextAt` is the only reason the player
 * needs a timer: moment expiry, the fall-asleep deadline, or a switch that
 * MIN_SHOW_MS deferred.
 */
export function stepMascotStage(stage: MascotStage, reading: MascotReading, now: number): MascotStep {
  if (reading.sessionId !== stage.sessionId) {
    stage.sessionId = reading.sessionId
    stage.quietSince = now
    stage.asleep = false
  }
  stage.level = reading.level

  const moment = reading.moment
  if (moment !== null && moment.seq !== stage.momentSeq) {
    stage.momentSeq = moment.seq
    stage.momentUntil = now + moment.holdMs
  }

  if (reading.level !== 'idle') {
    stage.asleep = false
    stage.quietSince = now
  } else if (!stage.asleep && now - stage.quietSince >= SLEEP_AFTER_MS) {
    stage.asleep = true
  }

  let desired: MascotState
  if (now < stage.momentUntil) desired = 'error'
  else if (stage.asleep) desired = 'sleeping'
  else desired = levelState(reading.level)

  const previous = stage.current
  if (desired !== previous) {
    const settled = now - stage.currentSince >= MIN_SHOW_MS
    const promotes = PRIORITY[desired] > PRIORITY[previous]
    /* A held error moment owns the seat for exactly its holdMs, not the
       generic minimum; once it expires, the level returns immediately. */
    const momentExpired = previous === 'error' && now >= stage.momentUntil
    if (!settled && !promotes && !momentExpired) {
      return { state: previous, changed: false, nextAt: stage.currentSince + MIN_SHOW_MS }
    }
    stage.current = desired
    stage.currentSince = now
  }

  let nextAt: number | null = null
  if (now < stage.momentUntil) {
    nextAt = stage.momentUntil
  } else if (!stage.asleep) {
    const sleepAt = stage.quietSince + SLEEP_AFTER_MS
    if (sleepAt > now) nextAt = sleepAt
  }
  return { state: stage.current, changed: stage.current !== previous, nextAt }
}
