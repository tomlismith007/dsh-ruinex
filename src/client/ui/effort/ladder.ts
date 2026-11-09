import type { EffortOption } from '../../contracts/composer-effort.ts'

const EFFORT_STRENGTH: Readonly<Record<string, number>> = Object.freeze({
  none: 0,
  off: 0,
  minimal: 1,
  light: 2,
  low: 3,
  medium: 4,
  high: 5,
  on: 5,
  xhigh: 6,
  max: 7,
  ultra: 8,
})

function strengthOf(option: EffortOption): number | null {
  if (option.id === undefined) return null
  return EFFORT_STRENGTH[option.id.toLowerCase()] ?? null
}

/**
 * Order a model's advertised levels by strength.
 *
 * Adapters do not all publish `reasoning.efforts` from weakest to strongest,
 * and the track's left-to-right direction has to stay truthful. Levels the
 * table can rank take the ranked slots in order; an unknown level keeps the
 * slot the adapter gave it.
 */
export function sortEffortOptions(options: readonly EffortOption[]): EffortOption[] {
  const ranked = options
    .filter(option => strengthOf(option) !== null)
    .sort((left, right) => (strengthOf(left) ?? 0) - (strengthOf(right) ?? 0))
  let next = 0
  return options.map(option => strengthOf(option) === null ? option : ranked[next++]!)
}
