---
status: accepted
---

# The transcript skips a row only after a real layout at the current width

Dragging the right panel's edge was measured at ~100 ms per frame in a session
whose last work-step group was open: the host re-styled ~4,300 elements on every
pointer move. Collapsing that one group brought the same drag to ~2 ms per
frame. The stock host is equally slow if a group is expanded by hand, so this is
a transcript cost the theme has to keep off the resize path, not a right-panel
geometry problem.

## What was measured

The acceptance rig booted the real host, opened a session, opened the right
panel and dragged `[data-side="rightbar"]` for 60 moves while a CDP trace
recorded layout, style, script and long tasks.

| Run | Long tasks | Style recalc | Per frame |
| --- | --- | --- | --- |
| Every visual feature off | 0 | 0.9 s | smooth |
| Full theme, the running group open | 61 (6.3 s) | 4.5 s | ~100 ms |
| Full theme, that group collapsed | 2 (0.12 s) | 1.6 s | smooth |
| `right-panel` feature off | 61 (6.2 s) | 4.1 s | unchanged |
| `composer-layout` or `header-band` off | 61 | 4.2–4.5 s | unchanged |
| `conversation-process` alone | 60 (4.7 s) | 3.4 s | reproduced |
| Stock host, a group expanded by hand | 61 (5.0 s) | 3.5 s | reproduced |

The expanded body was ~2,990 elements and 4,060 px tall. The host writes the
column width and its `--dsh-*` width variables on every move; its own DockKit
`ResizeObserver` (`sJ`/`vu`) and tab-title clipping (`Y7`) then force
`getBoundingClientRect`, so Chrome re-styles the whole open subtree. A folded
group is under `hidden=until-found` and is skipped.

`process-flat.ts` keeps a group open while the turn runs, and also when the
round ended without an answer; the second case leaves the expensive subtree open
for as long as the session is read. A static `content-visibility: auto` rule on
every row from the start (the sheet before this change) was measured not to
help: rows were skipped before they had a real height, and the open thought's
content still laid out.

## Decision

The transcript now carries a **dynamic row-skip** marker, ported from
`dsh-claude-style`'s `row-skip` feature:

1. **Mark after layout, never before.** A row waits two frames; the first frame
   lays it out unmarked, the second reads its real height and writes
   `contain-intrinsic-size: auto <height>` plus `data-dsc-row-skip`. The sheet
   turns the marker into `content-visibility: auto`. A row mounted again in the
   same mount (a session switch) applies its cached height before its first
   layout.
2. **A moving column keeps its marks.** The scroller's width is watched; while
   it moves, every row keeps the height it had at the last settled width, so the
   drag does not rewrap the transcript per frame. After the width stands still
   for 140 ms, every mark comes off, the rows lay out once at the new width, and
   the marks go back with the new heights.
3. **Rows the host needs stay laid out.** User rows, the round's answer row, a
   row under `hidden`, a row marked `data-turn-process-hidden` and a row whose
   text is still streaming are never marked. A `hidden` flip unmarks the rows
   under it; the flip that shows them measures them again. A `data-streaming`
   change does the same, so a row's kept height is never the height it had
   mid-answer.
4. **The host still owns the width.** This is a re-measurement policy, not a
   panel transition or a second layout decision: the panel's width, its
   thresholds and its jumps stay the host's (ADR 0036). The 140 ms settle only
   decides when the transcript re-measures its own rows.
5. **A settled group folds even when the round has no answer.** The old policy
   kept an unanswered group open so its work stayed visible; that is exactly the
   state that left the 4,000-element body open in the measured session. The
   counted header already names the work (thoughts, notes, calls, records), so
   the fold loses no information. Only the host's shimmer (the turn actually
   running) keeps a group open now. A group that is running still lays out its
   body; the row marks keep the rest of the transcript from rewrapping with it,
   but the host's own per-frame measurement of a running body remains its cost.

## Consequences

- A right-panel drag or a window resize no longer lays out the whole transcript
  per frame. The transcript pays one relay at the end of the movement.
- A session whose last round ended without an answer now shows a folded group
  with its counted header instead of an open body. That was the measured
  trigger; the drag is smooth again in idle, interrupted and error-ended turns.
- A group that is actually running still keeps its body open and is still
  measured by the host per frame; the row marks keep the rest of the transcript
  out of that rewrap, but the host's own measurement of the live body remains
  its cost.
- During the movement the rows stand at the previous width's heights, so a
  wrapped row can be a little taller or shorter until the settle relay; the
  scrollbar may shift once at the settle. This is the trade the reference makes
  and the reason a moving width is not treated as a layout.
- A row's kept height is dropped on any width change, so a stale height cannot
  survive into a layout it was not measured at.
- A folded group's rows carry no mark (they have no layout to remember), so the
  host's own fold glide still measures a real body.
- Reduced motion is unaffected; the policy is layout, not animation.
- The measurement harness is `drag-trace.mjs` in the scratch rig; the row-skip
  behaviour is pinned by `tests/conversation-row-skip.test.ts`.
