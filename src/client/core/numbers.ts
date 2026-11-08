/** Clamp `value` into `[minimum, maximum]`; a reversed range collapses to `minimum`. */
export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), Math.max(minimum, maximum))
}
