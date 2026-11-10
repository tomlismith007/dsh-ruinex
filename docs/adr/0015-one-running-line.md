---
status: accepted
---

# One running line names what the fish is doing

> Amended by [ADR 0023](0023-tool-rows-return-to-host.md): the line no longer sits on a fold toggle — it writes its phrase and clock on the host's own running row as attributes.

A working turn showed two indicators at once. The fold toggle at the end of the current step block read `思考中` (the ported group's live description, and only when the run was not reasoning-only), and the host's own row — `深度求索中 用时 3分42秒`, blue, with the whale tail — sat as the last flow child underneath it. The host row is mounted by the host's `RunningStatus` component, is a sibling of the flow rows rather than a fixed bar, and scrolls away with the transcript; it is not clickable and never says what the turn is doing. The theme's own `claude` running variant was shipped but mounted off (`DEFAULT_RUNNING_STYLE = 'whale'`), so the theme did nothing to either one.

## Decision

**The trailing run's fold toggle becomes the turn's running line.** While the turn is working through a run, `compat/tool-call-groups.ts` marks the toggle with `data-dsc-running-line="<activity>"` and leaves its text alone. The line keeps the toggle's click: it opens and closes the run it sits on, which is the real running detail — the rows the fold had already collapsed.

**The host row is hidden, never moved.** `features/tool-calls/running-line.css` hides `[data-chat-running]` only while `html[data-dsc-running-active]` is set — the adapter sets it when at least one marked line exists, and clears it on dispose — so the host's `aria-live` status region and its clock stay in the DOM, the theme never touches a host node, and a grouping failure leaves the native row visible instead of leaving nothing. Turning the `tool-calls` feature off removes the sheet and the host row comes back.

**A second sheet and an adapter own the presentation.** `compat/running-line.ts` decorates each marked line: it clones the host row's whale icon (`chatViewRunningIcon` from `compat/host-dom.ts`, so no class name is written twice), inserts `[data-dsc-running-phrase]` with `role="status"` and `[data-dsc-running-clock]`, and ticks the clock every second from the host row's own duration text (`runningDuration`, already ported). The sheet hides the ported roll, paints the line at the host row's size and color, and re-uses the ported shimmer keyframes for the phrase.

**The phrase names the activity.** `compat/running-phrase.ts` maps the run to one of `thinking | read | write | edit | code | command | tool | reply | idle` and reads in Chinese as `大肥鱼正在思考` / `大肥鱼在读文件` / `大肥鱼在写文件` / `大肥鱼在改文件` / `大肥鱼在改代码` / `大肥鱼在运行命令` / `大肥鱼在调用工具` / `大肥鱼在写回答` / `大肥鱼在吃白饭` (English: `The big fat fish is …`). A file edit of a code file is `code`; a settled run with no live member shows `idle` for as long as the turn is still running; a settled run with reply text streaming after it shows `reply`.

**Reply text does not end the turn.** A run is the line's home while it is the turn's trailing content: the `trailingRun` check skips reply seats, other folds and the host row, so the row does not flip back to its counts summary when the answer starts streaming (it did, which is what made the row flicker mid-turn and end a working turn on a summary). Only a later call — or the turn's end, when the host row goes away — takes the line off the run.

**The ported module only marks the activity.** Its label text stays verbatim, so the reference's label expectations still hold; the phrase is rendered by the adapter, not written into the port. The only new test deviation counts the extra fold a trailing settled thought now keeps while the turn runs.

## Evidence

- `tests/running-line.test.ts` mounts the feature over the host's flow shape in jsdom: a reasoning-only run now produces a toggle marked `data-dsc-running-line="thinking"` whose phrase reads `大肥鱼正在思考`; the icon and clock appear while the host row exists and are removed when it goes; a reply seat streaming after the run keeps the mark and reads `大肥鱼在写回答`; the line drops its mark once the turn ends; the activity table and the phrase/clock table are pinned directly.
- `tests/tool-call-groups.test.ts` keeps its 18 expectations, including the ones that pin the reference's own label strings; one expectation counts two folds once the turn runs again.
- `node scripts/check-conversation-port.mjs` → `17/17 files match the reference (8 documented deviation(s))`.
- `npm run typecheck`, `node scripts/check-architecture.mjs` (the adapter is on the observer allowlist), `node scripts/check-bundle.mjs` → `Client bundle is 638163 bytes (budget 1572864)`.
- The whole suite: 18 test files run in-process with Node's type stripping and 15 `.tsx` files bundled with the esbuild CLI, because this sandbox forbids the child processes `tsx` and `node --test` spawn.

## Rejected

- **Moving the host row above the transcript.** The theme never moves host nodes; the row is React-owned and would be re-inserted at the flow's end on the next render.
- **Rewriting the ported label.** It would fight the ported paint, which owns the label and rewrites it whenever its render key changes, and it would break the reference's own string expectations.
- **A second line of the theme's own next to the fold.** That is the two-indicator problem again, one row lower.
- **Turning the reference's `claude` star variant back on.** Its star has no art in this port (`::before` carries no background), and it would replace the host's whale with a blank box.
- **Hiding the host row with CSS only.** One indicator disappears and the other is not clickable — the reader loses the elapsed time and the fold in one move.

## Cost

Eight deviations to keep in step with the reference (the checker names them). The takeover is CSS-only and depends on `[data-chat-running]` staying a sibling in the flow; if the host stops mounting it, the line still works but the clock reads empty. While reply text streams the line stays on the run and reads `大肥鱼在写回答`; it steps back to the fold's own summary only when the turn ends or a later call takes the run over.
