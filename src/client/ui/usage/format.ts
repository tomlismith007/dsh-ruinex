/**
 * Numbers and dates for the usage card: one decimal at most, the way the card's
 * readers count tokens, and a day label in the reader's language.
 */
import { USAGE_LEVELS } from '../../../shared/usage.ts'
import type { ThemeLanguage } from '../../core/locale.ts'

const UNITS = [
  { size: 1_000_000_000, suffix: 'B' },
  { size: 1_000_000, suffix: 'M' },
  { size: 1_000, suffix: 'k' },
] as const

/**
 * Format a token count for a label: `963.6k`, `1.2M`, `4096`, and `0`.
 *
 * @param tokens - a non-negative count.
 * @returns the compact label.
 */
export function formatTokens(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens <= 0) return '0'
  for (const unit of UNITS) {
    if (tokens < unit.size) continue
    const value = Math.round((tokens / unit.size) * 10) / 10
    return `${value}${unit.suffix}`
  }
  return String(Math.round(tokens))
}

/**
 * Format a share of a total as a whole percentage.
 *
 * @param value - a non-negative percentage.
 * @returns `41%`, or `0%` when there is nothing to show.
 */
export function formatPercent(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0%'
  return `${Math.round(value)}%`
}

/**
 * Format a whole count, for the calendar's day and session tallies.
 *
 * @param value - a non-negative count.
 * @returns the rounded count, or `0` when there is nothing to show.
 */
export function formatCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  return String(Math.round(value))
}

/**
 * Which of the {@link USAGE_LEVELS} shades a day earns.
 *
 * @param tokens - that day's tokens.
 * @param max - the busiest day in the window, at least 1.
 * @returns 0 for a quiet day, otherwise 1 through 4.
 */
export function levelOf(tokens: number, max: number): number {
  if (tokens <= 0 || max <= 0) return 0
  const step = Math.ceil((tokens / max) * USAGE_LEVELS)
  return Math.min(USAGE_LEVELS, Math.max(1, step))
}

/**
 * Label a local day key the way the card's header reads dates.
 *
 * @param day - `YYYY-MM-DD` on the local calendar.
 * @param language - the page language.
 * @returns `3月14日` or `Mar 14`.
 */
export function formatDay(day: string, language: ThemeLanguage): string {
  const [year, month, date] = day.split('-').map(Number)
  const value = new Date(year ?? 1970, (month ?? 1) - 1, date ?? 1, 12)
  if (language === 'zh') return `${value.getMonth() + 1}月${value.getDate()}日`
  return value.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/**
 * The month a column starts in, as a label on the card's month row.
 *
 * @param day - the column's first local day key.
 * @param language - the page language.
 * @returns `3月` or `Mar`.
 */
export function formatMonth(day: string, language: ThemeLanguage): string {
  const [year, month] = day.split('-').map(Number)
  const value = new Date(year ?? 1970, (month ?? 1) - 1, 1, 12)
  if (language === 'zh') return `${value.getMonth() + 1}月`
  return value.toLocaleDateString('en-US', { month: 'short' })
}
