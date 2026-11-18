/**
 * The three-layer budget for the Windows caption row (ADR 0034).
 *
 * The row is split into three independent layers so no layer has to guess what
 * another one will do:
 *
 * 1. The measured box. Its width is the whole corridor between the title's left
 *    edge and the right furniture, regardless of how many tabs are visible and
 *    however long the title is. The host reads exactly this number.
 * 2. The visual capsule stitched out of the host's two row halves (tablist and
 *    the `...` wrapper). Its width is what has to fit.
 * 3. The placement. The capsule starts on the conversation column centre and
 *    slides right only as far as an overlong title needs; the title's cap falls
 *    out of the capsule's final left edge.
 *
 * Returning `null` means the corridor cannot hold both the title floor and the
 * capsule, so the caller hands the header back to the host's own row. That is a
 * structural answer: the corridor is a function of the window and the caption
 * furniture, never of the visible tab count. A capsule that is momentarily
 * wider than the corridor (the host has not folded yet) is clamped, not
 * rejected, because the host folds against the measured box on its next pass.
 */

export interface TabsBudgetInput {
  /** The measured box width the host reads: right stop minus title left. */
  readonly corridor: number
  /** Visual capsule width; 0 or unknown falls back to `CAPSULE_MIN`. */
  readonly capsuleWidth: number
  /** Conversation column centre, where a conflict-free capsule sits. */
  readonly columnCenter: number
  /** Left stop of the corridor — the title's left edge. */
  readonly left: number
  /** Right stop of the corridor — the last pixel content may occupy. */
  readonly rightStop: number
  /** The title's natural (uncapped) width. */
  readonly titleWidth: number
  /** Space between neighbour layers; defaults to 8px. */
  readonly gap?: number
  /** Structural title floor that still gives the capsule a chance; defaults to `TITLE_FLOOR`. */
  readonly minTitle?: number
}

export interface TabsBudget {
  /** Width to write for the measured box — always the whole corridor. */
  readonly boxWidth: number
  /** Centre of the measured box, where the capsule sits. */
  readonly center: number
  /** Structural cap for the title: room left of the capsule. */
  readonly titleMax: number
  /** Width the capsule's two halves actually paint (0 when no tab row). */
  readonly capsuleWidth?: number
  /** Left edge of the painted capsule (0 when no tab row). */
  readonly capsuleLeft?: number
}

/** Width assumed for a capsule nobody has measured yet (single narrow view). */
export const CAPSULE_MIN = 88

/** The title is never squeezed below this to make room for a capsule. */
export const TITLE_FLOOR = 120

const DEFAULT_GAP = 8

/**
 * The budget for a caption row with no tab row at all (a single view, or a host
 * that hides the tabs): the title owns the whole corridor and there is no
 * capsule to place, so all three layers collapse onto the corridor.
 */
export function corridorBudget(corridor: number, left: number): TabsBudget | null {
  if (!Number.isFinite(corridor) || corridor <= 0) return null
  return { boxWidth: corridor, center: left + corridor / 2, titleMax: corridor }
}

/**
 * Resolve the caption budget, or `null` when the corridor cannot satisfy it.
 *
 * Pure: it never reads the document, and it never feeds the title's placement
 * or usage back into the measured box width.
 */
export function tabsBudget(input: TabsBudgetInput): TabsBudget | null {
  const gap = input.gap ?? DEFAULT_GAP
  const minTitle = input.minTitle ?? TITLE_FLOOR
  const { corridor, left, rightStop } = input
  if (!Number.isFinite(corridor) || corridor <= 0) return null
  // Both the title floor and a minimum capsule have to fit with their gaps.
  // This is the only structural fallback: it does not depend on the visible
  // capsule, so crossing a fold threshold cannot hand the header back.
  if (corridor < minTitle + CAPSULE_MIN + gap * 2) return null

  const capsuleWidth = Number.isFinite(input.capsuleWidth) && input.capsuleWidth > 0
    ? input.capsuleWidth
    : CAPSULE_MIN

  const titleCap = Math.max(0, corridor - capsuleWidth - gap * 2)
  const titleWidth = Number.isFinite(input.titleWidth) && input.titleWidth > 0 ? input.titleWidth : 0
  const titleUsed = Math.min(titleWidth, titleCap)

  const capsuleLeftMin = left + gap
  const capsuleLeftMax = Math.max(capsuleLeftMin, rightStop - gap - capsuleWidth)
  const wanted = input.columnCenter - capsuleWidth / 2
  const centered = Math.min(Math.max(wanted, capsuleLeftMin), capsuleLeftMax)
  // A centred capsule would cover the title: slide it right just enough.
  const clearOfTitle = left + titleUsed + gap
  // A capsule that is momentarily wider than the corridor (the host has not
  // folded against the new width yet) is clamped to the right stop instead of
  // handing the header back. The next fold pass shrinks the visible count.
  const capsuleLeft = Math.min(Math.max(centered, clearOfTitle), capsuleLeftMax)

  return {
    boxWidth: corridor,
    center: capsuleLeft + capsuleWidth / 2,
    titleMax: Math.max(0, capsuleLeft - gap - left),
    capsuleWidth,
    capsuleLeft,
  }
}
