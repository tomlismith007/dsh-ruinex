import { currentRate, forgetRates } from './rate-schedule.ts'
import { matchProfile } from './rate-match.ts'
import type { RateProfile, RateState } from '../../../shared/peakrate.ts'

export const PEAKRATE_ROUTE = '/api/dsh-deepclaude/peakrate'

let profiles: readonly RateProfile[] = []
let generation = 0
let requested = false
let controller: AbortController | null = null
let refreshTimer: ReturnType<typeof setTimeout> | null = null
let consumers = 0
const listeners = new Set<() => void>()

function notify() {
  generation += 1
  for (const listener of listeners) listener()
}

function scheduleRefresh() {
  if (refreshTimer !== null) clearTimeout(refreshTimer)
  refreshTimer = setTimeout(() => {
    refreshTimer = null
    requested = false
    loadRateCatalog()
  }, 24 * 60 * 60 * 1000)
  ;(refreshTimer as ReturnType<typeof setTimeout> & { unref?: () => void }).unref?.()
}

function isProfile(value: unknown): value is RateProfile {
  if (value === null || typeof value !== 'object') return false
  const profile = value as Partial<RateProfile>
  return typeof profile.id === 'string'
    && typeof profile.provider === 'string'
    && profile.schedule !== null
    && typeof profile.schedule === 'object'
    && typeof profile.peakBadge === 'string'
    && typeof profile.offPeakBadge === 'string'
}

function adopt(value: unknown) {
  if (value === null || typeof value !== 'object') return false
  const list = (value as { profiles?: unknown }).profiles
  if (!Array.isArray(list) || list.length === 0) return false
  const accepted = list.filter(isProfile)
  if (accepted.length === 0) return false
  profiles = accepted
  forgetRates()
  notify()
  scheduleRefresh()
  return true
}

export function loadRateCatalog() {
  if (requested) return
  requested = true
  const fetchValue = globalThis.fetch
  if (typeof fetchValue !== 'function') {
    requested = false
    return
  }
  const activeController = new AbortController()
  controller = activeController
  const route = new URL(PEAKRATE_ROUTE, globalThis.location?.href ?? 'http://localhost/').toString()
  void fetchValue(route, {
    credentials: 'same-origin',
    headers: { accept: 'application/json' },
    signal: activeController.signal,
  }).then(async response => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.json() as Promise<unknown>
  }).then(value => {
    if (controller !== activeController) return
    if (!adopt(value)) requested = false
  }, () => {
    if (controller === activeController) requested = false
  }).finally(() => {
    if (controller === activeController) controller = null
  })
}

export function stopRateCatalog() {
  consumers = 0
  controller?.abort()
  controller = null
  if (refreshTimer !== null) clearTimeout(refreshTimer)
  refreshTimer = null
  requested = false
  profiles = []
  forgetRates()
  notify()
}

export function retainRateCatalog() {
  consumers += 1
  loadRateCatalog()
  let active = true
  return () => {
    if (!active) return
    active = false
    consumers = Math.max(0, consumers - 1)
    if (consumers === 0) stopRateCatalog()
  }
}

export function rateGeneration() {
  return generation
}

export function subscribeRates(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function rateState(provider: string, modelId: string, now: Date): RateState | null {
  const profile = matchProfile(provider, modelId, profiles)
  return profile === undefined ? null : currentRate(profile, now)
}
