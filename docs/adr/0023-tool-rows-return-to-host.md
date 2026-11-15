---
status: accepted
---

# Tool rows go back to the host, and the running line rides the host's own row

> Amended by [ADR 0033](0033-running-line-reads-the-call.md): the line's words now come from the host chat target (the call's own file or description), a silent open turn carries a 暂未响应 badge, and a running tool row opens itself through the host's own disclosure. The row ownership and the attribute-plus-pseudo-element mechanism are unchanged.

The v1 theme ported `dsh-claude-desktop-theme`'s whole tool-call layer — grouping, labels, details, row preview — and built a running line on the fold toggle it created (`docs/adr/0013`, `docs/adr/0014`, `docs/adr/0015`). After the reply surface followed `dsh-claude-style` (`docs/adr/0021`), that layer was the last transplanted surface. On the live window the ported rows read as a flat wall: one black 20px line per call, the `思考` label touching its preview, a chevron floating at the row's end, while every tool row in the reference is simply the host's own. The user asked for the rows to go back (`m01199`): drop the Chinese labels, the compaction and the icon hiding, keep only the running line's 大肥鱼 phrase.

## Decision

- **The tool-call layers retire.** `features/tool-calls/tool-call-groups.ts`, `tool-call-labels.ts`, `tool-call-details.ts`, `tool-file-summary.ts`, `tool-calls.css`, `row-preview.css` and the five test files that pinned them are deleted. Call rows, their titles, details, expanded bodies and inspectors are the host's own again, at the host's own type and spacing; the theme writes no selector inside a tool row.
- **One sheet, one adapter, one job.** `features/tool-calls/mount.ts` appends `running-line.css` and mounts `running-line.ts` when the observer API exists. The `tool-calls` feature keeps its id and persisted state; switching it off now removes the phrase and the clock and leaves the host row untouched.
- **The line writes on the host's own running row.** The adapter sets `data-dsc-running-line` on each `[data-chat-running]` row and the phrase and clock on the row's own inline content strip (`[class*="_runningContent"]`, the box that holds the whale and the words). No node is moved, cloned, replaced or appended: the row's layout, its divider, its whale, its words, its live region and its clock stay the host's, and React never has an unknown child to remove.
- **The sheet replaces the words, not the row.** Under `html[data-dsc-running-active]` the strip's own text hides and `::before`/`::after` paint the phrase and the clock from the attributes, ordered after the whale; the row itself keeps its column. The gate is set only while a row is written, so a DOM without the adapter keeps the host's words. When the host ships no strip, the row is left exactly as rendered rather than stripped of its words.
- **The activity is what the transcript publishes.** `thinking` while the answer is open, `reply` while a `[data-streaming]` descendant exists. The host row does not say which call is in flight, so the v1 per-tool verbs (`在读文件`, `在运行命令`, …) are gone rather than guessed.
- **The clock still comes from the host row's own text** (`3分42秒`, `1m 20s`), so a reopened turn shows the real elapsed time.

## Considered options

- **Keep the grouping and strip only the row chrome** — rejected: the grouping *is* the row chrome; it replaces N host rows with one disclosure of its own making, so keeping it keeps the theme in the row anatomy.
- **Keep the details layer without grouping** — rejected: the copy control, command split, skill line numbers and read preview live inside the host's rows and restyle them; the reference leaves those rows alone, and the host's own detail rendering already exists.
- **Keep the English labels** — rejected with the rest of the overrides; the host's titles stay exactly as the host writes them, Chinese on a Chinese host.
- **Seat the line on the group toggle** — impossible once grouping is gone.
- **Insert the phrase and clock as child spans** — rejected: the row is React-owned, and an unknown child can be removed or reordered on the next render; attributes plus pseudo-elements leave every node alone.

## Consequences

- The client bundle drops from 716.3 KB to 633.6 KB; five adapters, two sheets and five test files leave, and the suite runs 280 tests green.
- `docs/adr/0013` and `docs/adr/0014` are superseded; `docs/adr/0015` is amended — the line now writes on the host's own row instead of the fold toggle, and there is no height to keep in step. `docs/adr/0020`'s reason for `!important` (the ported sheet loading first) no longer applies.
- The tool rows are exactly the host's, so the theme's remaining difference on them is the 大肥鱼 phrase and its clock. The `tool-calls` toggle now means "the guiding line" alone.
- `tests/running-line.test.ts` is rewritten around the host row: attributes written, streaming renames the line, dispose takes everything back, and the sheet is asserted to collapse the host text and paint from the attributes rather than hide the row.
- A live-window pass is outstanding; the user checks the rows and the line in the Desktop window.
