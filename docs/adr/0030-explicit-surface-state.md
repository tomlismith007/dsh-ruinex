---
status: accepted
---

# Workbench surfaces use one typed state and one transition table

Several theme surfaces carried more than one mode in ad-hoc booleans, `data-*`
attributes, maps and timers. The same fact could therefore have two owners: a pane could be
requested but never docked, a draft could be written and then deleted, and a settings failure
could print a rollback that never ran. Readers met those defects as lost drafts, stranded
panels, doubled usage totals and stale controls. Maintainers met the other half: no single
file answered what states existed or which event moved between them.

## Decision

Every converted surface has one discriminant, one pure reducer and one adapter:

- the state is a TypeScript union with the surface-owned token (session, request, revision,
  generation or turn) embedded in the states that can receive a late reply;
- `(state, event) -> state` is pure and contains no DOM access, clock, timer, randomness or
  I/O;
- a table test drives the reducer through its transitions and asserts every intermediate
  state with `tests/support/transitions.ts`;
- the mount adapter translates host/DOM events into reducer events, runs side effects, and
  renders the resulting state in one place;
- an enum `data-dsc-*-state` attribute is additive when CSS or tests need to observe the
  state. Existing boolean tokens keep their published meaning until a separate CSS
  migration;
- port doubles follow `tests/support/port-double.ts`: in-memory methods run normally and
  their calls are recorded in invocation order.

The converted machines are the draft lifecycle, pane/group-close state, settings
transaction, usage fold, caption settle and reply-stream decision. Conversation phase
vocabulary is shared by the process fold, thinking row and thought window. The scroll-pill
surface uses a narrower one-to-one binding record per scroller rather than a reducer because
it has no multi-mode transition to model. A machine that only mirrored a DOM fact is deleted
where possible; an absent host port becomes an explicit unavailable result rather than a
silent no-op.

## Consequences

- A late host reply is rejected by token equality in the reducer, not by scattered handler
  branches.
- Draft deletion can only occur in `discarding`; settings messages can only describe the
  transaction state that actually occurred; an offset cannot be applied without its
  revision and size.
- Adding a mode is a union member plus a transition-table case. The table and reducer cannot
  drift without a failing test.
- The work adds no runtime dependency and changes no host package. Host nodes are still
  owned and rendered by DSH; the theme writes only its namespaced attributes and styles.
- Transition tables and the port-double seam live under `tests/`; they are development
  support, not shipped runtime code.
- Surfaces not converted by this decision remain documented outcomes in the state-machine
  inventory. They need their own ticket and must not borrow another surface's state.

Considered options: introducing a state-machine library (rejected: it adds a dependency
and a second dialect for tables that are small enough to read directly); continuing to add
per-feature flags (rejected: it preserves the multi-owner defects); deriving state by
reading back the attributes the theme just wrote (rejected: it makes the DOM a second
reducer); modelling mirror-only machines (rejected: state that restates the host's DOM is
not a state).
