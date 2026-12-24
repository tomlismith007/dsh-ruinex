/**
 * Compact vertical ledger layout for token usage.
 *
 * Shown in the blank session's usage card below the two-column container
 * breakpoint (`max-width: 640px`), and embedded in compact 2-band mode
 * (`showRows={false}`) inside the header whale status popover.
 */
import { useMemo, useState } from 'react'
import { localDayKey, shiftDayKey, weekdayOf } from '../../../shared/usage.ts'
import type { UsageDay, UsageRecoveryReason, UsageSnapshot } from '../../../shared/usage.ts'
import type { ThemeLanguage } from '../../core/locale.ts'
import { copyOf } from './copy.ts'
import type { UsageCopy } from './copy.ts'
import { formatCount, formatPercent, formatTokens } from './format.ts'
import { QUICK_REVEAL_MS, REVEAL_MS, RevealText } from './Reveal.tsx'
import { ioSlices } from './slices.ts'

/** Four weeks of daily pulses fit cleanly with tight 2px gaps in a 256px+ card. */
export const PULSE_DAYS = 28

export type PulseTier = 'zero' | 'base' | 'mid' | 'peak'

export interface PulseBar {
  readonly day: string
  readonly tokens: number
  readonly percent: number
  readonly tier: PulseTier
  readonly dateLabel: string
  readonly weekday: string
  readonly today: boolean
}

export interface PulseView {
  readonly bars: readonly PulseBar[]
  readonly total: number
  readonly weekTotal: number
  readonly peakDay: string
  readonly peakTokens: number
}

function dateLabel(day: string): string {
  const [, month = '1', date = '1'] = day.split('-')
  return `${month.padStart(2, '0')}/${date.padStart(2, '0')}`
}

/** Build the 28-day pulse window ending on `now`'s local day. */
export function pulseView(days: readonly UsageDay[], now: number, language: ThemeLanguage): PulseView {
  const counted = new Map<string, number>(days)
  const today = localDayKey(now)
  const keys = Array.from({ length: PULSE_DAYS }, (_, index) => shiftDayKey(today, index - (PULSE_DAYS - 1)))
  const values = keys.map(day => counted.get(day) ?? 0)
  const total = values.reduce((sum, value) => sum + value, 0)
  const weekTotal = values.slice(-7).reduce((sum, value) => sum + value, 0)
  const peakTokens = values.reduce((peak, value) => (value > peak ? value : peak), 0)
  const peakIndex = values.indexOf(peakTokens)
  const peakCut = peakTokens * 0.72
  const midCut = peakTokens * 0.36
  const names = copyOf(language).weekdayNames
  const bars: PulseBar[] = keys.map((day, index) => {
    const tokens = values[index] ?? 0
    const tier: PulseTier = tokens <= 0
      ? 'zero'
      : tokens >= peakCut
        ? 'peak'
        : tokens >= midCut
          ? 'mid'
          : 'base'
    const percent = tokens <= 0 || peakTokens <= 0
      ? 0
      : Math.max(12, Math.round((tokens / peakTokens) * 100))
    return {
      day,
      tokens,
      percent,
      tier,
      dateLabel: dateLabel(day),
      weekday: names[weekdayOf(day)] ?? '',
      today: day === today,
    }
  })
  return {
    bars,
    total,
    weekTotal,
    peakDay: peakTokens > 0 ? (keys[peakIndex] ?? '') : '',
    peakTokens,
  }
}

export interface UsageNarrowCardProps {
  readonly snapshot: UsageSnapshot | null
  readonly copy: UsageCopy
  readonly language: ThemeLanguage
  readonly now: number
  readonly waiting: boolean
  readonly pending: boolean
  readonly recovery: UsageRecoveryReason | null
  /** Render the trailing Input/Output and Cache breakdown rows (default true). */
  readonly showRows?: boolean
}

function IoIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 3.5L13.5 6 11 8.5M2.5 6h11M5 12.5L2.5 10 5 7.5M13.5 10h-11" />
    </svg>
  )
}

function CacheIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <ellipse cx="8" cy="4" rx="5" ry="2" />
      <path d="M3 4v4c0 1.1 2.24 2 5 2s5-.9 5-2V4M3 8v4c0 1.1 2.24 2 5 2s5-.9 5-2V8" />
    </svg>
  )
}

/** Compact vertical ledger layout for narrow seats and the header whale popover. */
export function UsageNarrowCard({
  snapshot,
  copy,
  language,
  now,
  waiting,
  pending,
  recovery,
  showRows = true,
}: UsageNarrowCardProps) {
  const [activeDay, setActiveDay] = useState<string | null>(null)
  const pulse = useMemo(
    () => pulseView(snapshot?.days ?? [], now, language),
    [snapshot, now, language],
  )
  const io = useMemo(() => (showRows ? ioSlices(snapshot, copy) : []), [showRows, snapshot, copy])
  const totals = snapshot?.totals
  const total = totals?.tokens ?? 0
  const cacheTokens = totals?.cacheTokens ?? 0
  const activeDays = totals?.activeDays ?? 0
  const streak = totals?.streak ?? 0
  const sessions = totals?.sessions ?? 0

  const inputSlice = io.find(slice => slice.key === 'input')
  const outputSlice = io.find(slice => slice.key === 'output')
  const hasIo = !waiting && (inputSlice !== undefined || outputSlice !== undefined)
  const ioTitle = hasIo
    ? `${copy.input} ${formatTokens(inputSlice?.tokens ?? 0)} · ${copy.output} ${formatTokens(outputSlice?.tokens ?? 0)}`
    : undefined

  const activeBar = activeDay === null ? null : (pulse.bars.find(bar => bar.day === activeDay) ?? null)
  const activeReading = activeBar === null
    ? null
    : copy.pulseReadout(
        activeBar.dateLabel,
        activeBar.weekday,
        activeBar.tokens <= 0 ? copy.empty : formatTokens(activeBar.tokens),
      )

  return (
    <div className="dsc-usage-narrow" data-state={waiting ? 'waiting' : 'ready'}>
      <header className="dsc-usage-narrow-band dsc-usage-narrow-head">
        <div className="dsc-usage-narrow-head-top">
          <div className="dsc-usage-narrow-title-wrap">
            <span className="dsc-usage-narrow-title">{copy.narrowTitle}</span>
            {pending ? (
              <span className="dsc-usage-pending">{copy.pending}</span>
            ) : recovery !== null ? (
              <span className="dsc-usage-pending" data-recovery={recovery}>{copy.recovered}</span>
            ) : null}
          </div>
          <span className="dsc-usage-narrow-total">
            {waiting ? '—' : <RevealText value={total} active delay={0} duration={REVEAL_MS} />}
          </span>
        </div>
        <span className="dsc-usage-narrow-sub">
          {copy.narrowSubtitle(
            waiting ? '—' : formatCount(activeDays),
            waiting ? '—' : formatCount(streak),
            waiting ? '—' : formatCount(sessions),
          )}
        </span>
      </header>

      <div
        className="dsc-usage-narrow-band dsc-usage-narrow-pulse"
        onPointerLeave={() => setActiveDay(null)}
      >
        <div className="dsc-usage-pulse-bars" role="list" aria-label={copy.pulseCaption}>
          {pulse.bars.map((bar, index) => {
            const reading = bar.tokens <= 0
              ? copy.empty
              : `${formatTokens(bar.tokens)} ${copy.tokenUnit}`
            return (
              <div
                key={bar.day}
                className="dsc-usage-pulse-hit"
                role="listitem"
                tabIndex={waiting ? undefined : 0}
                aria-label={waiting ? undefined : `${bar.dateLabel} ${bar.weekday} · ${reading}`}
                onPointerEnter={waiting ? undefined : () => setActiveDay(bar.day)}
                onFocus={waiting ? undefined : () => setActiveDay(bar.day)}
                onBlur={() => setActiveDay(current => (current === bar.day ? null : current))}
              >
                <span
                  className="dsc-usage-pulse-bar"
                  data-tier={bar.tier}
                  data-today={bar.today ? '' : undefined}
                  style={{
                    height: bar.tokens <= 0 ? '2px' : `${bar.percent}%`,
                    animationDelay: waiting ? undefined : `${50 + index * 9}ms`,
                  }}
                />
              </div>
            )
          })}
        </div>
        <div className="dsc-usage-pulse-foot">
          <span className="dsc-usage-pulse-caption">{copy.pulseCaption}</span>
          <span className="dsc-usage-pulse-readout" data-active={activeReading !== null ? '' : undefined}>
            {waiting ? '—' : activeReading !== null ? (
              <strong>{activeReading}</strong>
            ) : pulse.peakTokens > 0 ? (
              copy.pulseSummary(formatTokens(pulse.weekTotal), formatTokens(pulse.peakTokens))
            ) : (
              copy.pulseEmpty
            )}
          </span>
        </div>
      </div>

      {showRows ? (
        <div className="dsc-usage-narrow-band dsc-usage-narrow-rows">
          <div className="dsc-usage-narrow-row" title={ioTitle}>
            <span className="dsc-usage-narrow-icon"><IoIcon /></span>
            <span className="dsc-usage-narrow-label">{copy.ioTitle}</span>
            <span className="dsc-usage-narrow-val">
              {hasIo ? (
                <>
                  <RevealText
                    value={inputSlice?.percent ?? 0}
                    format={formatPercent}
                    active
                    delay={60}
                    duration={QUICK_REVEAL_MS}
                  />
                  <span className="dsc-usage-narrow-val-muted">
                    {' / '}
                    <RevealText
                      value={outputSlice?.percent ?? 0}
                      format={formatPercent}
                      active
                      delay={60}
                      duration={QUICK_REVEAL_MS}
                    />
                  </span>
                </>
              ) : '—'}
            </span>
          </div>
          <div className="dsc-usage-narrow-row">
            <span className="dsc-usage-narrow-icon"><CacheIcon /></span>
            <span className="dsc-usage-narrow-label">{copy.cache}</span>
            <span className="dsc-usage-narrow-val">
              {waiting ? '—' : (
                <RevealText value={cacheTokens} active delay={80} duration={QUICK_REVEAL_MS} />
              )}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  )
}
