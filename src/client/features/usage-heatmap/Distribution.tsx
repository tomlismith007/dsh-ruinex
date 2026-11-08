/**
 * The two rings above the calendar: where the tokens came from (workspaces) and
 * what they were spent on (new input versus generated output). The rings are
 * plain conic gradients; the card carries no chart dependency.
 */
import type { CSSProperties } from 'react'
import type { UsageSnapshot } from '../../../shared/usage.ts'
import { formatPercent, formatTokens } from './format.ts'
import { REVEAL_MS, RevealText } from './Reveal.tsx'
import type { UsageCopy } from './copy.ts'

/** One arc of a ring, already carrying the percentage the label shows. */
export interface RingSlice {
  readonly key: string
  readonly label: string
  readonly tokens: number
  readonly percent: number
  readonly series: 1 | 2 | 3 | 4
}

interface RawSlice {
  readonly key: string
  readonly label: string
  readonly tokens: number
  readonly series: 1 | 2 | 3 | 4
}

/**
 * Split values into whole percentages that add up to 100: floor everything,
 * then hand the leftover points to the largest remainders.
 */
export function wholePercents(values: readonly number[]): readonly number[] {
  const total = values.reduce((sum, value) => sum + Math.max(0, value), 0)
  if (total <= 0) return values.map(() => 0)
  const exact = values.map(value => (Math.max(0, value) / total) * 100)
  const floors = exact.map(value => Math.floor(value))
  let left = 100 - floors.reduce((sum, value) => sum + value, 0)
  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((left, right) => right.remainder - left.remainder || left.index - right.index)
  for (let step = 0; step < left && order.length > 0; step += 1) {
    const target = order[step % order.length]
    if (target !== undefined) floors[target.index] = (floors[target.index] ?? 0) + 1
  }
  return floors
}

function withPercents(slices: readonly RawSlice[]): readonly RingSlice[] {
  const percents = wholePercents(slices.map(slice => slice.tokens))
  return slices.map((slice, index) => ({ ...slice, percent: percents[index] ?? 0 }))
}

/** Workspace arcs: the three busiest folders, then everything else. */
export function workspaceSlices(snapshot: UsageSnapshot | null, copy: UsageCopy): readonly RingSlice[] {
  const total = snapshot?.totals.tokens ?? 0
  if (total <= 0) return []
  const workspaces = [...(snapshot?.workspaces ?? [])]
    .filter(workspace => workspace.tokens > 0)
    .sort((left, right) => right.tokens - left.tokens)
  const top = workspaces.slice(0, 3)
  const topTokens = top.reduce((sum, workspace) => sum + workspace.tokens, 0)
  const raw: RawSlice[] = top.map((workspace, index) => ({
    key: workspace.name,
    label: workspace.name,
    tokens: workspace.tokens,
    series: ((index + 1) as 1 | 2 | 3),
  }))
  const other = Math.max(0, total - topTokens)
  if (other > 0) raw.push({ key: 'other', label: copy.other, tokens: other, series: 4 })
  return withPercents(raw)
}

/** Input/output arcs: the cache is excluded so the split describes new work. */
export function ioSlices(snapshot: UsageSnapshot | null, copy: UsageCopy): readonly RingSlice[] {
  const tokens = snapshot?.totals.tokens ?? 0
  const output = Math.min(tokens, snapshot?.totals.outputTokens ?? 0)
  const cache = Math.min(tokens - output, snapshot?.totals.cacheTokens ?? 0)
  const input = Math.max(0, tokens - output - cache)
  const raw: RawSlice[] = []
  if (input > 0) raw.push({ key: 'input', label: copy.input, tokens: input, series: 1 })
  if (output > 0) raw.push({ key: 'output', label: copy.output, tokens: output, series: 3 })
  return withPercents(raw)
}

/**
 * A conic gradient for the arcs, with a hairline gap between neighbours. One
 * arc stays solid; a gap in a complete ring would look like a missing value.
 */
export function ringGradient(slices: readonly RingSlice[]): string {
  if (slices.length === 0) return 'var(--dsc-heat-empty)'
  if (slices.length === 1) {
    const only = slices[0]
    return only === undefined ? 'var(--dsc-heat-empty)' : `conic-gradient(from -90deg, var(--dsc-chart-${only.series}) 0 100%)`
  }
  const stops: string[] = []
  let cursor = 0
  for (const slice of slices) {
    const start = cursor
    const end = Math.min(100, start + slice.percent)
    const gap = Math.min(0.8, slice.percent / 3)
    stops.push(
      `transparent ${start}%`,
      `var(--dsc-chart-${slice.series}) ${start + gap / 2}%`,
      `var(--dsc-chart-${slice.series}) ${Math.max(start + gap / 2, end - gap / 2)}%`,
      `transparent ${end}%`,
    )
    cursor = end
  }
  return `conic-gradient(from -90deg, ${stops.join(', ')})`
}

function dominant(slices: readonly RingSlice[]): RingSlice | null {
  let best: RingSlice | null = null
  for (const slice of slices) {
    if (best === null || slice.percent > best.percent) best = slice
  }
  return best
}

interface RingProps {
  readonly title: string
  readonly note?: string
  readonly slices: readonly RingSlice[]
  readonly centerLabel: string
  readonly waiting: boolean
  readonly skeletonRows: number
  readonly kind: 'workspace' | 'io'
}

function Ring({ title, note, slices, centerLabel, waiting, skeletonRows, kind }: RingProps) {
  const top = dominant(slices)
  const delay = kind === 'io' ? 70 : 0
  const summary = slices.map(slice => `${slice.label} ${slice.percent}%`).join(', ')
  return (
    <div className="dsc-usage-ring-group">
      <div className="dsc-usage-ring-head">
        <span className="dsc-usage-ring-title">{title}</span>
        {note === undefined ? null : <span className="dsc-usage-ring-note">{note}</span>}
      </div>
      <div className="dsc-usage-ring-body">
        <div
          className="dsc-usage-ring"
          role="img"
          aria-label={`${title}: ${waiting ? '—' : summary}`}
          style={waiting ? undefined : ({ '--dsc-ring-fill': ringGradient(slices) } as CSSProperties)}
        >
          <span className="dsc-usage-ring-center">
            <RevealText
              className="dsc-usage-ring-value"
              value={top?.percent ?? 0}
              format={formatPercent}
              active={!waiting && top !== null}
              delay={delay}
              duration={REVEAL_MS}
              placeholder="—"
            />
            <span className="dsc-usage-ring-label">{centerLabel}</span>
          </span>
        </div>
        <ul className="dsc-usage-key">
          {waiting
            ? Array.from({ length: skeletonRows }, (_, index) => (
                <li key={index} className="dsc-usage-key-row dsc-usage-key-skeleton">
                  <span className="dsc-usage-key-dot" />
                  <span className="dsc-usage-key-name" />
                  <span className="dsc-usage-key-value" />
                </li>
              ))
            : slices.map(slice => (
                <li
                  key={slice.key}
                  className="dsc-usage-key-row"
                  title={`${slice.label} · ${formatTokens(slice.tokens)} tokens`}
                >
                  <span className="dsc-usage-key-dot" data-series={slice.series} />
                  <span className="dsc-usage-key-name">{slice.label}</span>
                  <span className="dsc-usage-key-value">
                    {kind === 'io' ? (
                      <>
                        <RevealText
                          value={slice.percent}
                          format={formatPercent}
                          active={!waiting}
                          delay={delay}
                          duration={REVEAL_MS}
                        />
                        {' · '}
                        <RevealText
                          value={slice.tokens}
                          active={!waiting}
                          delay={delay}
                          duration={REVEAL_MS}
                        />
                      </>
                    ) : (
                      <RevealText
                        value={slice.percent}
                        format={formatPercent}
                        active={!waiting}
                        delay={delay}
                        duration={REVEAL_MS}
                      />
                    )}
                  </span>
                </li>
              ))}
        </ul>
      </div>
    </div>
  )
}

export interface UsageDistributionProps {
  readonly snapshot: UsageSnapshot | null
  readonly copy: UsageCopy
  readonly waiting: boolean
}

/** The distribution block: two rings side by side, each with its own key. */
export function UsageDistribution({ snapshot, copy, waiting }: UsageDistributionProps) {
  const workspaces = workspaceSlices(snapshot, copy)
  const io = ioSlices(snapshot, copy)
  const cacheTokens = snapshot?.totals.cacheTokens ?? 0
  const topIo = dominant(io)
  return (
    <div className="dsc-usage-rings">
      <Ring
        title={copy.workspaceTitle}
        slices={workspaces}
        centerLabel={copy.workspaceCenter}
        waiting={waiting}
        skeletonRows={4}
        kind="workspace"
      />
      <Ring
        title={copy.ioTitle}
        note={copy.ioNote}
        slices={io}
        centerLabel={topIo?.label ?? copy.input}
        waiting={waiting}
        skeletonRows={2}
        kind="io"
      />
      {waiting || cacheTokens <= 0 ? null : (
        <span className="dsc-usage-cache-note">
          {copy.cache} · <RevealText value={cacheTokens} active={!waiting} delay={70} duration={REVEAL_MS} />
        </span>
      )}
    </div>
  )
}
