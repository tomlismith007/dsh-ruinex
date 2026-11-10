---
status: superseded
---

# A collapsed run counts its edits, and a work-step row keeps its preview

> Superseded by [ADR 0023](0023-tool-rows-return-to-host.md): the fold and its rows are gone, so there is no collapsed line to shape and no preview to restore.

The ported tool-call layer inherited two reference decisions that do not survive this host. Both were reported against a live window with screenshots.

**The collapsed line ran off the end of the row.** A settled run that touched 28 files read `已编辑 scripts\lib\conversation-port.mjs、已编辑 src\client\theme\tokens.ts（共 28 次文件操作）、思考、读取 38 个文件、运行 80 条命令、调…`. `compat/tool-file-summary.ts` names the first two files by full path, one action verb each, appends the operation count in parentheses, and `compat/tool-call-groups.ts` joins every category with an ideographic comma — so the informative part (what the run did, and how much) was buried under two paths that the expanded list repeats anyway.

**An expanded run showed blank white bands.** Rows inside the group were a label and nothing else. The ported sheet keeps a reasoning row title-only (`tool-calls.css`: "the disclosure is title-only in every state, including TextShimmer's copy"), a rule written for a host that painted the same sentence twice — once as the shimmer's copy, once as the summary — so hiding the sibling kept the row quiet. This host paints it once, and that sibling *is* the preview. Measured on the live window through the disclosure row: the member card is 38 px tall (20 px row, 1 px borders, 8 px padding), the row is 898 px wide, the title span is 28 px, and the summary span computes to `height: 0` — an empty band with a label at its left edge. The chevron is `opacity: 0` until hover, so nothing marked the row as openable either.

## Decision

**Count the edits; separate the categories.** `fileSummaryParts` now emits `28 次文件改动` / `28 file changes` when a run touched more than one file, keeps naming a lone file (shortened to its basename), and still aggregates `+N/−M` when every edit reported statistics. `toolGroupLabel` joins Chinese categories with ` · ` instead of `、`, so the line reads as a meta line rather than prose: `28 次文件改动 · 思考 · 读取 38 个文件 · 运行 80 条命令 · 调用 2 个工具`. The names stay one click away, on the member rows.

**Give the row its preview back.** A new `features/tool-calls/row-preview.css` is mounted after the ported sheet and restores the host's own preview — the span the ported rule hides, which the host already ellipsizes — drops it again once the row is open (the body underneath carries the text), spaces the row so title and preview do not collide, and leaves the chevron visible at rest inside a group so a member reads as something you can open.

**Carry the text change as documented deviations.** The conversation port had no deviation mechanism, unlike the right-panel port. `scripts/lib/conversation-port.mjs` now exports `DEVIATIONS` in the same shape (`{ file, why, from, to }`, `from` matched verbatim in the renamed reference text) and the checker fails when a deviation stops applying, so a reference update cannot quietly turn one into a no-op. Four entries cover the two sources and the two tests that pin their strings; `check-conversation-port.mjs` reports `17/17 files match the reference (4 documented deviation(s))`.

## Evidence

- `tests/tool-row-preview.test.ts` loads both sheets over the host's real row shape in jsdom and asserts the ported sheet hides the preview, the correction shows it, and an open row hides it again — so the bug and its correction are both reproduced rather than described.
- `tests/tool-file-summary.test.ts` and `tests/tool-call-groups.test.ts` pin the new strings, the lone-path shortening, and the unchanged totals.
- Live window: the collapsed line of a running turn reads `思考 · 读取 12 个文件 · 运行 11 条命令 · 调用 1 个工具`.
- `npm run check`: 159 tests, `Client bundle is 626789 bytes (budget 1572864)`.

## Rejected

- **Rewriting the label from a second observer.** It would fight the ported paint, which owns the label and rewrites it whenever its render key changes, and it would have to parse localized text to know what to shorten.
- **Hiding only the paths in CSS.** The action verbs and the parenthetical stay, so the line reads `已编辑 、已编辑 （共 28 次文件操作）…` — worse than the original.
- **Editing `tool-calls.css` in place.** The port check would fail by design, and the next reference sync would silently revert the change; a second sheet after the port keeps both facts visible.
- **Letting the collapsed line wrap.** A two-line collapsed row doubles the height of every group in a long transcript to save a few characters.

## Cost

Four deviations to keep in step with the reference (the checker names them), and a correction sheet that uses `!important` on purpose: the ported selectors reach (0,4,3) and (0,5,1), and out-specifying them rule by rule would make the sheet unreadable. The reference's title-only reasoning row is no longer what this repo ships — that is the point of the deviation.
