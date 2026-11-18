---
status: accepted
---

# The caption band measures in place and paints the capsule once

[ADR 0034](0034-view-tabs-budget-capsule.md) made the caption corridor the row's
measured width. Its mount still treated every input change — including a window
width — as a reason to strip all five role markers and every geometry variable,
force a layout of the unmarked page, and write them back. On a live window that
is a full caption teardown on every resize frame: the header returns to its 76px
host height, the tab row loses the corridor the host folds against, and the
rebuild can land a frame after the host's own commit. The capsule itself was
also painted as two half tracks (tablist + overflow anchor) with square inner
ends; at the time's track/canvas contrast only the flat top and bottom read, so
a geometrically round capsule still looked like a bar.

## Decision

- **Measurement no longer tears the caption down.** A width change restarts the
  settle accounting and recomputes the placement; it keeps every marker and
  variable on the host nodes. Markers are removed only when the host swaps a
  caption node, on the structural fallback, and on teardown.
- **The title is read, not unmarked as a side effect.** The natural width comes
  from one title-only unmark, and only while the title sits at its cap (or when
  the leading geometry changed and its inset has to be recaptured). Header, tab
  row and the other pens stay in place for that read.
- **The title inset is cached against the leading geometry** (header left,
  native menu right, leading slot rect), never against the window width, so a
  resize does not re-read it.
- **The only fallback is the structural corridor floor** (`TITLE_FLOOR +
  CAPSULE_MIN + 2 × gap`). A capsule that is momentarily wider than the corridor
  is clamped to the right stop; the host folds the visible count against the
  measured box on its next pass.
- **The measured box and its capsule are edge-anchored integers.** The row's
  left and the capsule's offset are whole pixels and the horizontal
  `translate(-50%)` is gone, so a drag cannot alternate the capsule between two
  half-pixel positions.
- **The track is one painted surface.** The measured row's `::before` paints the
  whole track with a `999px` radius and one inset hairline
  (`--dsc-segment-edge`); the host's two halves are transparent and keep only
  their layout. The surface paints above the host's non-positioned wrappers and
  below the positioned pills, so a wrapper's own small-radius fill cannot cover
  an end cap. The placed band draws no rule under the caption (the host rows
  keep their dividers), so no straight line runs under the pill.
- The fixture now mirrors the host's fold on resize, and a regression test
  asserts that a resize never removes a marker.

## Considered options

- **Debounce the corridor write during a drag** — rejected: the tab count would
  freeze while the window moves and the capsule would chase the edges.
- **Keep the two-half track and add a border to both halves** — rejected: two
  borders meet at the splice as a vertical seam, and the selected pill still
  sits on a track with two square inner ends.
- **Fall back when the visible capsule does not fit the corridor** — rejected:
  that is the per-threshold bounce. The host's fold is the authority on the
  visible count and it reads the measured box.

## Consequences

- The host remains the owner of the nodes, handlers and fold; the theme only
  measures, places and paints.
- A capsule that outgrows the row for one frame can squeeze the title cap to
  zero until the host folds. The structural floor and the host's 120px-per-view
  budget keep that transient theoretical.
- The settle limit stays at five passes: the fold chain is shorter now, but it
  is still a write → host observer → render → re-measure chain.
