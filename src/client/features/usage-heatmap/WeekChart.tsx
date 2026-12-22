/**
 * The right side of the usage card: the last seven days as bars. It reads the
 * same snapshot as the calendar, so a day that is still being folded shows up
 * in both readings or in neither.
 */
import { localDayKey, shiftDayKey, weekdayOf } from '../../../shared/usage.ts'
import type { UsageDay, UsageRecoveryReason, UsageSnapshot } from '../../../shared/usage.ts'
import type { ThemeLanguage } from '../../core/locale.ts'
import type { UsageCopy } from './copy.ts'
import { copyOf } from './copy.ts'
import { formatCount, formatDay, formatTokens } from './format.ts'
import { QUICK_REVEAL_MS, RevealText } from './Reveal.tsx'

/** One bar; dates and weekdays are already labels, not keys. */
export interface WeekBar {
  readonly day: string
  readonly tokens: number
  readonly percent: number
  readonly dateLabel: string
  readonly weekday: string
  readonly today: boolean
}

export interface WeekView {
  readonly bars: readonly WeekBar[]
  readonly total: number
  readonly average: number
  readonly peakDay: string
  readonly peakTokens: number
  readonly activeDays: number
  readonly max: number
  readonly step: number
  readonly ticks: readonly number[]
}

/** Pick a round step: 1, 2, 2.5 or 5 times a power of ten. */
function niceStep(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const normalized = value / magnitude
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10
  return nice * magnitude
}

/** The top gridline and the step between gridlines. */
interface WeekAxis {
  readonly max: number
  readonly step: number
}

function weekAxis(peak: number): WeekAxis {
  if (!Number.isFinite(peak) || peak <= 0) return { max: 1, step: 1 }
  const step = niceStep(peak / 5)
  return { max: Math.ceil(peak / step) * step, step }
}

function dateLabel(day: string): string {
  const [, month = '1', date = '1'] = day.split('-')
  return `${month.padStart(2, '0')}/${date.padStart(2, '0')}`
}

/** The seven-day window ending on `now`'s local day. */
export function weekView(days: readonly UsageDay[], now: number, language: ThemeLanguage): WeekView {
  const counted = new Map<string, number>(days)
  const today = localDayKey(now)
  const keys = Array.from({ length: 7 }, (_, index) => shiftDayKey(today, index - 6))
  const values = keys.map(day => counted.get(day) ?? 0)
  const total = values.reduce((sum, value) => sum + value, 0)
  const peakTokens = values.reduce((peak, value) => (value > peak ? value : peak), 0)
  const peakIndex = values.indexOf(peakTokens)
  const { max, step } = weekAxis(peakTokens)
  const tickCount = Math.round(max / step)
  const ticks = Array.from({ length: tickCount + 1 }, (_, index) => (tickCount - index) * step)
  const names = copyOf(language).weekdayNames
  const bars = keys.map((day, index) => {
    const tokens = values[index] ?? 0
    return {
      day,
      tokens,
      percent: max > 0 ? Math.max(0, Math.min(100, (tokens / max) * 100)) : 0,
      dateLabel: dateLabel(day),
      weekday: names[weekdayOf(day)] ?? '',
      today: day === today,
    }
  })
  return {
    bars,
    total,
    average: Math.round(total / 7),
    peakDay: peakTokens > 0 ? (keys[peakIndex] ?? '') : '',
    peakTokens,
    activeDays: values.filter(value => value > 0).length,
    max,
    step,
    ticks,
  }
}

/** Axis labels keep a decimal below 1k, where a 2.5 step can land between tokens. */
function tickLabel(tokens: number): string {
  if (tokens >= 1000) return formatTokens(tokens)
  return String(Math.round(tokens * 10) / 10)
}

export interface UsageWeekChartProps {
  readonly snapshot: UsageSnapshot | null
  readonly copy: UsageCopy
  readonly language: ThemeLanguage
  readonly now: number
  readonly waiting: boolean
  readonly compactSubtitle?: string
  readonly pending?: boolean
  readonly recovery?: UsageRecoveryReason | null
}

/** Seven bars with a hover/focus reading at the bar top and the daily labels below. */
export function UsageWeekChart({
  snapshot,
  copy,
  language,
  now,
  waiting,
  compactSubtitle,
  pending = false,
  recovery = null,
}: UsageWeekChartProps) {
  const view = weekView(snapshot?.days ?? [], now, language)
  const first = view.bars[0]?.day ?? localDayKey(now)
  const last = view.bars[6]?.day ?? localDayKey(now)
  const range = `${formatDay(first, language)} - ${formatDay(last, language)}`
  const peakBar = view.bars.find(bar => bar.day === view.peakDay)
  const hasReadings = !waiting && view.peakTokens > 0
  return (
    <aside className="dsc-usage-side" data-state={waiting ? 'waiting' : 'ready'} aria-label={copy.weekTitle}>
      <header className="dsc-usage-side-head">
        <div className="dsc-usage-heading">
          <span className="dsc-usage-title">{copy.weekTitle}</span>
          <span className="dsc-usage-subtitle dsc-usage-subtitle-full">{copy.weekSubtitle(range)}</span>
          {compactSubtitle === undefined ? null : (
            <span className="dsc-usage-subtitle dsc-usage-subtitle-compact">{compactSubtitle}</span>
          )}
        </div>
        <div className="dsc-usage-total">
          <span className="dsc-usage-total-value">
            {waiting ? '—' : <RevealText value={view.total} active delay={80} duration={QUICK_REVEAL_MS} />}
          </span>
          <span className="dsc-usage-total-unit">{copy.weekTotalUnit}</span>
          {pending ? (
            <span className="dsc-usage-pending dsc-usage-side-status">{copy.pending}</span>
          ) : recovery !== null ? (
            <span className="dsc-usage-pending dsc-usage-side-status" data-recovery={recovery}>{copy.recovered}</span>
          ) : null}
        </div>
      </header>
      <div className="dsc-usage-chart">
        <div className="dsc-usage-axis" aria-hidden="true">
          {view.ticks.map(tick => (
            <span key={tick}>{hasReadings ? tickLabel(tick) : ''}</span>
          ))}
        </div>
        <div className="dsc-usage-bars">
          <div className="dsc-usage-bar-area">
            <div className="dsc-usage-gridlines" aria-hidden="true">
              {view.ticks.map(tick => {
                if (!hasReadings && tick !== 0) return null
                return <span key={tick} style={{ top: `${(1 - tick / view.max) * 100}%` }} />
              })}
            </div>
            <div className="dsc-usage-bar-columns">
              {view.bars.map((bar, index) => {
                const reading = bar.tokens <= 0
                  ? copy.empty
                  : `${formatTokens(bar.tokens)} ${copy.tokenUnit}`
                return (
                  <div
                    key={bar.day}
                    className="dsc-usage-bar-col"
                    data-today={bar.today ? '' : undefined}
                    tabIndex={waiting ? undefined : 0}
                    role={waiting ? undefined : 'group'}
                    aria-label={waiting ? undefined : `${bar.dateLabel} ${bar.weekday} · ${reading}`}
                  >
                    <div
                      className="dsc-usage-bar"
                      data-zero={bar.tokens <= 0 ? '' : undefined}
                      data-today={bar.today ? '' : undefined}
                      style={{
                        height: bar.tokens <= 0 ? '2px' : `${bar.percent}%`,
                        animationDelay: waiting ? undefined : `${80 + index * 45}ms`,
                      }}
                    />
                    {waiting ? null : (
                      <span
                        className="dsc-usage-bar-tip"
                        aria-hidden="true"
                        style={{ bottom: `clamp(7px, calc(${bar.percent}% + 7px), calc(100% - 22px))` }}
                      >
                        {reading}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
          <div className="dsc-usage-bar-labels">
            {view.bars.map(bar => (
              <div key={bar.day} className="dsc-usage-bar-label" data-today={bar.today ? '' : undefined}>
                <span className="dsc-usage-bar-date">{bar.dateLabel}</span>
                <span className="dsc-usage-bar-weekday">{bar.weekday}</span>
                <span className="dsc-usage-today">{bar.today ? copy.today : ''}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <footer className="dsc-usage-side-foot">
        <span className="dsc-usage-side-stat">
          <span>{copy.average}</span>
          <b>{waiting ? '—' : <RevealText value={view.average} active delay={80} duration={QUICK_REVEAL_MS} />}</b>
        </span>
        <span className="dsc-usage-side-stat">
          <span>{copy.peak}</span>
          <b>
            {waiting || view.peakTokens <= 0 ? '—' : (
              <>
                {peakBar?.dateLabel ?? ''} ·{' '}
                <RevealText value={view.peakTokens} active delay={80} duration={QUICK_REVEAL_MS} />
              </>
            )}
          </b>
        </span>
        <span className="dsc-usage-side-stat">
          <span>{copy.usefulDays}</span>
          <b>
            {waiting ? '—' : (
              <>
                <RevealText value={view.activeDays} format={formatCount} active delay={80} duration={QUICK_REVEAL_MS} />
                {' / 7'}
              </>
            )}
          </b>
          <span>{copy.dayUnit}</span>
        </span>
      </footer>
    </aside>
  )
}
