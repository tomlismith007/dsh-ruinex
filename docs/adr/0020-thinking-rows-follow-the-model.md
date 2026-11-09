---
status: accepted
---

# Thinking rows follow the model, and their detail is prose

The transcript has no message-level frame. Assistant prose sits directly on the canvas, and the theme's own CSS only sets type, colour and the local edges of code, tables, quotes and tool cards. The thinking row was the exception: the ported tool-call sheet drew its expanded detail as a 1px, 9px card on `--dsc-tx-card`, and the detail arrived collapsed and stayed collapsed unless the reader opened it. That made the one assistant-side surface with a card the one the reader sees while the model is working, and it hid the work at the moment it was happening.

## Decision

A thinking row follows the model's phase, and its detail is part of the reply, not a card.

- **Running opens, settled closes.** The host renders the row with `data-state="running"` or `"ok"` and marks an expanded row with `data-expanded`. The adapter presses the row's own disclosure once per state: open while running, close when the state leaves running for any other non-empty value. It never writes `hidden`, `aria-expanded`, or host data.
- **The reader wins within a state.** A click or keypress inside the row is remembered for the current state. The adapter does not press a row the reader has already changed in that state, and the choice is cleared when the state changes. The adapter treats both activations as reader intent rather than trying to infer which key or pointer caused them.
- **Composition pauses the press.** While an input method is composing, a state change does not steal the row; the adapter catches up on `compositionend`.
- **Focus stays where the reader put it.** If the host moves focus to the disclosure, the adapter returns it to the element that had focus before the press.
- **The detail is prose.** The ported card's border, radius, card fill, shadow and inner padding are removed, and the host's own 22px indent is restored. The host's `max-height`, vertical scroll, overscroll behaviour, font and colour stay; the adapter never writes `scrollTop`.
- **Teardown restores what it moved.** The adapter remembers the state it left each row in and presses once on teardown only when the row still matches that state and the reader has not changed it. A row opened while running and closed when settled is a net zero and needs no press.
- **The toggle takes the card with it.** The adapter ships with the existing 「折叠工作步骤」 / 「Folded work steps」 feature (`conversation-process`). Switched off, the sheet and adapter unmount, and the host's original card and collapsed row return.

## Considered options

- **Keep the card and only auto-open it** — rejected: it leaves the one assistant-side frame the reader sees during work, and the reference's thinking body is plain prose.
- **Leave the row to the host's default** — rejected: the detail then stays hidden while the model reasons, which is the moment it matters.
- **Drive the detail with CSS (`display`, `height`)** — rejected: the host already owns the expanded state and its measurements; the theme would own a state the host exposes.
- **Render the thinking body ourselves** — rejected: the host owns message structure and Markdown, and the theme is a CSS/DOM layer, not a renderer.
- **Restore the card through a separate override** — rejected: one feature should have one off switch; the card is part of the presentation this feature replaces.

## Consequences

- The host row stays the source of truth: `data-state`, `data-expanded`, the disclosure button and its animation are untouched. The adapter only presses the host's control.
- The flat detail rules live in `process-flat.css` and use `!important` because the ported `tool-calls.css` loads first with the same specificity. The byte-faithful port is not edited.
- The same sheet drops the port's continuous card outline around an expanded run: member rows keep the host's flow, but no border, radius or inner padding wraps the group. Individual tool detail cards keep their frame.
- The old expander (`compat/conversation-process.ts`) and its sheet (`features/conversation/process-expanded.css`) remain unmounted and byte-checked, as ADR 0019 requires.
- The feature now has leaf-row behavior as well as group behavior: groups fold when a turn settles; thinking rows follow the model state inside a group that may itself be open.
- New tests cover running open, settled close, reader priority, state changes, row reuse, composition, focus, teardown, observer absence and the off switch. The browser fixture `docs/evidence/fixtures/thinking-row-fixture.html` reproduces the same states with `#off`, `#dark` and `#debug`; its `#debug` report prints the computed border, radius, fill, indent, cap and overflow.
