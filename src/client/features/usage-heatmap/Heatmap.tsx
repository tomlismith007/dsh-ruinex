import { useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { localDayKey, shiftDayKey, USAGE_WEEKS, usageWindowStart } from '../../../shared/usage.ts'
import type { UsageRecoveryReason, UsageSnapshot } from '../../../shared/usage.ts'
import type { ThemeLanguage } from '../../core/locale.ts'
import { copyOf } from './copy.ts'
import type { UsageCopy } from './copy.ts'
import { UsageDistribution } from './Distribution.tsx'
import { formatCount, formatDay, formatMonth, formatTokens, levelOf } from './format.ts'
import { UsageNarrowCard } from './NarrowCard.tsx'
import { QUICK_REVEAL_MS, REVEAL_MS, RevealText, useRevealText } from './Reveal.tsx'
import { UsageWeekChart, weekView } from './WeekChart.tsx'

/** Days per column; the card reads weeks like the calendar it draws. */
const DAYS_PER_WEEK = 7

/** Gutter labels by row index from Sunday: Monday, Wednesday, Friday. */
const WEEKDAY_ROWS = [1, 3, 5] as const

/** The month row is the grid's first row; the days follow it. */
const FIRST_DAY_ROW = 2

/** The weekday gutter is the grid's first column; the weeks follow it. */
const FIRST_WEEK_COLUMN = 2

export interface UsageHeatmapProps {
  /** The host's latest snapshot, or null until the first request answers. */
  readonly snapshot: UsageSnapshot | null
  /** Page language, so the labels follow the host's `<html lang>`. */
  readonly language: ThemeLanguage
  /** The instant the window ends; a test pins this instead of the clock. */
  readonly now: number
}

interface HeatCell {
  readonly day: string
  readonly tokens: number
  readonly level: number
  readonly future: boolean
}

interface Tooltip {
  readonly day: string
  readonly tokens: number
  readonly left: number
  readonly top: number
  readonly below: boolean
}

interface UsageHeadProps {
  readonly copy: UsageCopy
  readonly total: number
  readonly waiting: boolean
  readonly pending: boolean
  readonly recovery: UsageRecoveryReason | null
}

/**
 * The title row owns the total's count-up, so the calendar grid below it does
 * not re-render on every animation frame.
 */
function UsageHead({ copy, total, waiting, pending, recovery }: UsageHeadProps) {
  const totalText = useRevealText(total, formatTokens, !waiting, 0, REVEAL_MS, '—')
  return (
    <header className="dsc-usage-head">
      <div className="dsc-usage-heading">
        <span className="dsc-usage-title">{copy.distributionTitle}</span>
        <span className="dsc-usage-subtitle">{copy.distributionSubtitle(totalText)}</span>
      </div>
      <div className="dsc-usage-total">
        <span className="dsc-usage-total-value">{totalText}</span>
        <span className="dsc-usage-total-unit">{copy.cumulativeUnit}</span>
        {pending ? (
          <span className="dsc-usage-pending">{copy.pending}</span>
        ) : recovery !== null ? (
          <span className="dsc-usage-pending" data-recovery={recovery}>{copy.recovered}</span>
        ) : null}
      </div>
    </header>
  )
}

/**
 * The blank session's usage card: a distribution over the whole history, the
 * last seven days, and one column per week for the last 26 weeks.
 */
export function UsageHeatmap({ snapshot, language, now }: UsageHeatmapProps) {
  const copy = copyOf(language)
  const plot = useRef<HTMLDivElement | null>(null)
  const [tooltip, setTooltip] = useState<Tooltip | null>(null)

  const weeks = useMemo<readonly (readonly HeatCell[])[]>(() => {
    const today = localDayKey(now)
    const start = usageWindowStart(today)
    const counted = new Map<string, number>(snapshot?.days ?? [])
    let busiest = 0
    for (const tokens of counted.values()) {
      if (tokens > busiest) busiest = tokens
    }
    return Array.from({ length: USAGE_WEEKS }, (_, week) => {
      const column: HeatCell[] = []
      for (let index = 0; index < DAYS_PER_WEEK; index += 1) {
        const day = shiftDayKey(start, week * DAYS_PER_WEEK + index)
        const tokens = counted.get(day) ?? 0
        column.push({ day, tokens, level: levelOf(tokens, busiest), future: day > today })
      }
      return column
    })
  }, [snapshot, now])

  const months = useMemo(() => {
    const labels: { week: number; label: string }[] = []
    let month = ''
    let placed = -3
    for (const [week, column] of weeks.entries()) {
      const first = column[0]
      if (first === undefined) continue
      const key = first.day.slice(0, 7)
      if (key === month) continue
      month = key
      /* Two columns of clearance keeps a short month readable beside its neighbour. */
      if (week - placed < 2) continue
      placed = week
      labels.push({ week, label: formatMonth(first.day, language) })
    }
    return labels
  }, [weeks, language])

  const waiting = snapshot === null
  const totals = snapshot?.totals
  const activeDays = totals?.activeDays ?? 0
  const sessionCount = totals?.sessions ?? 0
  const streak = totals?.streak ?? 0
  const total = totals?.tokens ?? 0
  const pending = snapshot !== null && snapshot.pending > 0
  const recovery = snapshot?.recovery ?? null
  const state = snapshot === null
    ? 'waiting'
    : pending
      ? 'counting'
      : recovery !== null ? 'recovered' : 'ready'
  const weekTotal = useMemo(
    () => (waiting ? 0 : weekView(snapshot.days, now, language).total),
    [snapshot, now, language, waiting],
  )
  const compactSubtitle = copy.compactWeekSubtitle(
    waiting ? '—' : formatTokens(total),
    waiting ? '—' : formatCount(activeDays),
    waiting ? '—' : formatCount(streak),
  )

  const showTooltip = (event: ReactPointerEvent<HTMLSpanElement>, cell: HeatCell) => {
    const box = plot.current
    if (box === null) return
    const target = event.currentTarget.getBoundingClientRect()
    const frame = box.getBoundingClientRect()
    const below = target.top - frame.top < 24
    setTooltip({
      day: cell.day,
      tokens: cell.tokens,
      left: target.left - frame.left + target.width / 2,
      top: below ? target.bottom - frame.top + 6 : target.top - frame.top - 6,
      below,
    })
  }

  return (
    <section
      className="dsc-usage"
      data-state={state}
      data-dsc-usage-card=""
      aria-label={copy.distributionTitle}
      aria-busy={pending}
    >
      <div className="dsc-usage-summary">
        <div className="dsc-usage-summary-kpis">
          <span className="dsc-usage-summary-kpi">
            <span className="dsc-usage-summary-label">{copy.compactTotalLabel}</span>
            <span className="dsc-usage-summary-value">{waiting ? '—' : formatTokens(total)}</span>
          </span>
          <span className="dsc-usage-summary-sep" aria-hidden="true" />
          <span className="dsc-usage-summary-kpi">
            <span className="dsc-usage-summary-label">{copy.compactWeekLabel}</span>
            <span className="dsc-usage-summary-value">{waiting ? '—' : formatTokens(weekTotal)}</span>
          </span>
          <span className="dsc-usage-summary-meta">
            <span>
              {copy.activeDays}{' '}
              <b>{waiting ? '—' : formatCount(activeDays)}</b>
              {waiting ? '' : copy.dayUnit}
            </span>
            <span>
              {copy.streak}{' '}
              <b>{waiting ? '—' : formatCount(streak)}</b>
              {waiting ? '' : copy.dayUnit}
            </span>
          </span>
        </div>
        {pending ? (
          <span className="dsc-usage-pending">{copy.pending}</span>
        ) : recovery !== null ? (
          <span className="dsc-usage-pending" data-recovery={recovery}>{copy.recovered}</span>
        ) : null}
      </div>
      <UsageNarrowCard
        snapshot={snapshot}
        copy={copy}
        language={language}
        now={now}
        waiting={waiting}
        pending={pending}
        recovery={recovery}
      />
      <div className="dsc-usage-board">
        <div className="dsc-usage-main">
          <UsageHead
            copy={copy}
            total={total}
            waiting={waiting}
            pending={pending}
            recovery={recovery}
          />
          <UsageDistribution snapshot={snapshot} copy={copy} waiting={waiting} />
          <section className="dsc-usage-heat" aria-label={copy.heatTitle}>
            <div className="dsc-usage-section-head">
              <span className="dsc-usage-section-title">{copy.heatTitle}</span>
              <span className="dsc-usage-section-note">{copy.heatSubtitle}</span>
            </div>
            <div className="dsc-usage-plot" ref={plot} onPointerLeave={() => setTooltip(null)}>
              <div className="dsc-usage-grid" aria-hidden="true">
                {months.map(month => (
                  <span
                    key={month.week}
                    className="dsc-usage-month"
                    style={{ gridRow: 1, gridColumn: `${month.week + FIRST_WEEK_COLUMN} / span 3` }}
                  >
                    {month.label}
                  </span>
                ))}
                {WEEKDAY_ROWS.map((row, index) => (
                  <span
                    key={row}
                    className="dsc-usage-weekday"
                    style={{ gridRow: row + FIRST_DAY_ROW, gridColumn: 1 }}
                  >
                    {copy.weekdays[index] ?? ''}
                  </span>
                ))}
                {weeks.map((column, week) => column.map((cell, day) => (
                  <span
                    key={cell.day}
                    className="dsc-usage-cell"
                    data-level={cell.level}
                    data-future={cell.future ? '' : undefined}
                    style={{
                      gridRow: day + FIRST_DAY_ROW,
                      gridColumn: week + FIRST_WEEK_COLUMN,
                      animationDelay: waiting ? undefined : `${120 + week * 8}ms`,
                    }}
                    onPointerEnter={cell.future ? undefined : (event: ReactPointerEvent<HTMLSpanElement>) => showTooltip(event, cell)}
                  />
                )))}
              </div>
              {tooltip === null ? null : (
                <div
                  className="dsc-usage-tip"
                  data-below={tooltip.below ? '' : undefined}
                  style={{
                    left: `${tooltip.left}px`,
                    top: `${tooltip.top}px`,
                    transform: `translate(-50%, ${tooltip.below ? '0' : '-100%'})`,
                  }}
                >
                  <span className="dsc-usage-tip-day">{formatDay(tooltip.day, language)}</span>
                  <span className="dsc-usage-tip-value">
                    {tooltip.tokens <= 0 ? copy.empty : `${formatTokens(tooltip.tokens)} ${copy.tokenUnit}`}
                  </span>
                </div>
              )}
            </div>
            <footer className="dsc-usage-foot">
              <dl className="dsc-usage-stats">
                <div className="dsc-usage-stat">
                  <dt>{copy.activeDays}</dt>
                  <dd>
                    <RevealText
                      value={activeDays}
                      format={formatCount}
                      active={!waiting}
                      placeholder="0"
                      delay={120}
                      duration={QUICK_REVEAL_MS}
                    />
                    <span className="dsc-usage-stat-unit">{copy.dayUnit}</span>
                  </dd>
                </div>
                <div className="dsc-usage-stat">
                  <dt>{copy.streak}</dt>
                  <dd>
                    <RevealText
                      value={streak}
                      format={formatCount}
                      active={!waiting}
                      placeholder="0"
                      delay={120}
                      duration={QUICK_REVEAL_MS}
                    />
                    <span className="dsc-usage-stat-unit">{copy.dayUnit}</span>
                  </dd>
                </div>
                <div className="dsc-usage-stat">
                  <dt>{copy.sessions}</dt>
                  <dd>
                    <RevealText
                      value={sessionCount}
                      active={!waiting}
                      placeholder="0"
                      delay={120}
                      duration={QUICK_REVEAL_MS}
                    />
                  </dd>
                </div>
              </dl>
              <div className="dsc-usage-legend" aria-hidden="true">
                <span>{copy.less}</span>
                {Array.from({ length: 5 }, (_, level) => (
                  <span key={level} className="dsc-usage-swatch" data-level={level} />
                ))}
                <span>{copy.more}</span>
              </div>
            </footer>
          </section>
        </div>
        <UsageWeekChart
          snapshot={snapshot}
          copy={copy}
          language={language}
          now={now}
          waiting={waiting}
          compactSubtitle={compactSubtitle}
          pending={pending}
          recovery={recovery}
        />
      </div>
    </section>
  )
}
