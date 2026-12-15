---
status: accepted
---

# A running thought keeps its own window

> Amended by [ADR 0023](0023-tool-rows-return-to-host.md): the running line is now the host's own row, not a group row; amended further by [ADR 0038](0038-transcript-typography-and-process-hierarchy.md) lowering the thought cap to `280px`, adding top+bottom edge masks when capped, and dropping `scroll-behavior: smooth`.

A thought streams into the transcript line by line. While it runs, every line re-lays the rows under it, and the reader's place moves with them; the reference answers that by capping a running thought's body at 400px and keeping its newest lines in view, so the transcript holds still until the thought settles. This theme's thinking row already follows the model through the host's own disclosure ([ADR 0020](0020-thinking-rows-follow-the-model.md)); this decision adds the window inside that row, and nothing else moves.

## Decision

- **The window is the host's disclosure body.** `reasoning-window.ts` picks `[data-disclosure-body]` inside a thinking row, and only while the row is both running (`data-state="running"`) and expanded. It writes three markers: `data-dsc-reason-window` and `data-dsc-reason-capped` on the row, `data-dsc-reason-text` on the body, and the measured height as `--dsc-reason-window`.
- **The cap is 400px, and the body follows its end.** The body stops at `400px`, hides its overflow, and is scrolled to the newest line; the cut edge fades over 28px while the text is longer than the window. A thought shorter than the window is left exactly as the host drew it, and a body whose computed `overflow-y` is already `auto` or `scroll` is never capped twice.
- **The body is handed back.** A settled row, a row the reader closes, a row the transcript drops, reduced motion, and the feature's teardown all remove the three markers and the custom property, so the host keeps its own layout and scroll.
- **New reply text lands over one second.** The streaming reveal keeps its batch shape but takes the reference's cadence: 1000ms from a third of the ink rather than 700ms from 45%.
- **The row-skip guess stays at 96px.** The reference's 240px is a first guess for an unmeasured row, not a contract; this theme keeps its own number until a live pass shows the scrollbar jumping.

## Considered options

- **Port the reference's per-character reveal** — rejected: a range per character plus a `::highlight` rule per level buys nothing over one fading batch on this host, and the batch avoids waking observers on every token.
- **Port the reference's 840ms line stepping** — deferred: stepping is a time-base change on top of the same window, and the cap is the part the reader feels. It can ride on this window once the window is confirmed in the Desktop window.
- **Port the column process card** — rejected: the reference defaults its process rows to the host's flat list, which is also what this theme draws ([ADR 0019](0019-work-steps-fold-by-default.md)); a card would copy the reference's optional mode, not the native surface.
- **Pin the running line to the bottom of the scrollport** — rejected: the running line is the group's own row, and the host's follow already owns the scroll; a pinned copy would fight it and duplicate the indicator.
- **Reveal the action strip at rest** — left open in this ADR; decided in [ADR 0025](0025-actions-visible-at-rest.md): the strip is painted at rest.

## Consequences

- `tests/reasoning-window.test.ts` pins the window: a tall running thought is capped and follows its end, a short one is untouched, settling, closing, teardown and a host-scrolled body all hand the body back, and a later row gets its own window.
- The window rides the process feature's transcript observer for row changes, and opens one watcher on the single body it caps so streaming text that changes no attribute still moves the window; both watches are dropped with the window.
- The sheet ships as its own `style[data-dsc-reason-window]`, separate from the flat sheet, so the flat sheet's "no max-height" contract holds.
- A live-window pass is still outstanding: the built sheet is typechecked, built and tested, and the user checks the window in the Desktop window.
