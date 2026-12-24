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
import { ioSlices, wholePercents, workspaceSlices } from '../../ui/usage/slices.ts'
import type { RingSlice } from '../../ui/usage/slices.ts'

export { ioSlices, wholePercents, workspaceSlices }
export type { RingSlice }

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
