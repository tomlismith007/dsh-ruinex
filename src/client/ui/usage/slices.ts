/**
 * Pure percentage and slice calculations shared by the distribution rings and
 * the compact narrow usage card.
 */
import type { UsageSnapshot } from '../../../shared/usage.ts'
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
  const left = 100 - floors.reduce((sum, value) => sum + value, 0)
  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((leftItem, rightItem) => rightItem.remainder - leftItem.remainder || leftItem.index - rightItem.index)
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
