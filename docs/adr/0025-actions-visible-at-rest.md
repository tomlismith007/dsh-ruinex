---
status: accepted
---

# The turn's action strip stays painted

ADR 0022 left one taste call open: the reference shows its action row at rest, while this theme hid clocks and actions until hover. The reader now wants the row visible without hunting for it — copy, feedback and the usage panel should be a look away, not a hover away.

The host paints the same element twice. It reveals the strip while hovering a tail whose `data-actions-reveal` is `hover` (only a tail that closes a response gets `always`), and it hides a user row's strip once a later user or steering row follows, through a `:has()` rule. Both are inside `@media (hover: hover)`.

## Decision

**Paint every clock and action strip at rest.** One rule, scoped to the skin, overrides `opacity` on `[data-clock]` inside user rows and turn tails, drops the transition, and keeps `pointer-events` so the buttons stay clickable. The theme's own hover gate (a ported desktop-theme rule) is deleted rather than inverted: two authorities fighting over the same opacity is how the strip would flicker.

An `!important` is warranted here and only here: the host's `:has()` selector outranks a plain skin selector, and no other rule of this sheet is allowed to out-specify host modules by stacking classes.

## Consequences

- The strip's space was already reserved, so the transcript's geometry does not move; only the paint changes.
- Touch devices were never gated and keep working unchanged.
- Hover still matters for the buttons' own hover fill; the strip itself no longer fades.
- `tests/conversation.test.ts` pins the rule (`opacity: 1 !important` under `[data-clock]`) and the absence of the old hiding rule.
