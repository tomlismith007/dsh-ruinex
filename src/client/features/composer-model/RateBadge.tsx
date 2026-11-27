import { useSyncExternalStore } from 'react'
import { FloatingTooltip } from './FloatingTooltip.tsx'
import { formatCountdown } from './rate-schedule.ts'
import { rateGeneration, rateState, subscribeRates } from './rate-data.ts'
import { rateNow, subscribeRateClock } from './rate-clock.ts'
import type { RatePeriod } from '../../../shared/peakrate.ts'
import type { ThemeLanguage } from '../../core/locale.ts'

const ICONS: Record<RatePeriod, string> = {
  peak: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.6 12.4 5.4 6.2l3.1 4.1 2.4-3.3 3.5 5.4"/></svg>',
  offPeak: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.6 3.6 5.4 9.8l3.1-4.1 2.4 3.3 3.5-5.4"/></svg>',
  campaign: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.4l1.6 4 4 1.6-4 1.6L8 13.6l-1.6-4-4-1.6 4-1.6z"/></svg>',
}

function rateName(period: RatePeriod, zh: boolean) {
  if (period === 'peak') return zh ? '峰价' : 'Peak rate'
  if (period === 'offPeak') return zh ? '谷价' : 'Off-peak rate'
  return zh ? '活动价' : 'Promotion'
}

interface RateBadgeProps {
  readonly provider: string
  readonly modelId: string
  readonly language: ThemeLanguage
}

function LiveRateBadge({ provider, modelId, language }: RateBadgeProps) {
  const now = useSyncExternalStore(subscribeRateClock, rateNow, rateNow)
  const state = rateState(provider, modelId, new Date(now))
  if (state === null) return null
  const zh = language === 'zh'
  const countdown = formatCountdown(state.minutesUntilSwitch)
  const current = `${rateName(state.period, zh)} ${state.badge}`
  const next = state.nextPeriod === undefined
    ? ''
    : `${zh ? '，' : ', then '}${rateName(state.nextPeriod, zh)} ${state.nextBadge ?? ''}${countdown === '' ? '' : zh ? `，${countdown}后` : ` in ${countdown}`}`
  const detail = `${zh ? '当前' : 'Now'} ${current}${next}`
  return (
    <FloatingTooltip label={detail} side="bottom">
      <span
        className="dsc-model-rate"
        data-period={state.period}
        role="img"
        aria-label={detail}
      >
        <span className="dsc-model-rate-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[state.period] }} />
        <span className="dsc-model-rate-value">{state.badge}</span>
        {countdown === '' ? null : <span className="dsc-model-rate-countdown">{`· ${countdown}`}</span>}
      </span>
    </FloatingTooltip>
  )
}

export function RateBadge({ provider, modelId, language }: RateBadgeProps) {
  useSyncExternalStore(subscribeRates, rateGeneration, rateGeneration)
  if (rateState(provider, modelId, new Date(rateNow())) === null) return null
  return <LiveRateBadge provider={provider} modelId={modelId} language={language} />
}
