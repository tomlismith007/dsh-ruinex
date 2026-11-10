---
status: superseded
---

# Tool calls: one row per run, and the call itself laid out to read

> Superseded by [ADR 0023](0023-tool-rows-return-to-host.md): tool rows are the host's own again, and the running line rides the host's row.

The transcript seats every tool call as its own flow row. A turn that ran ten commands is ten rows of the same shape — a title, a chevron, an inspector — and the reader scrolls through a list that says "ran a command" ten times. The host has no grouping of its own: `dsh-client-ui-chat` renders one row per call and folds a whole *turn*, never a run inside it.

The reference plugin answers this in three layers that had not been ported: a grouping adapter that folds a run into one disclosure, a label adapter that gives an English interface English row titles, and a detail adapter that lays out the call itself. This repo shipped none of them, so the surface was the host's raw rows.

## Decision

Port all three layers and the sheet they share, verbatim, and mount them under one toggle (`tool-calls` — "Group tool calls" / "工具调用分组", on by default):

- `compat/tool-call-groups.ts` folds a run of consecutive calls into one `button[data-dsc-tool-group-toggle]`: a rolling line that shows the live call's own description while the turn works, then the run's counts ("thought, read 2 files, ran a command"); members keep their native nodes and handlers and are only marked (`data-dsc-tool-group-member="closed|open"`, `data-dsc-tool-group-edge`) and hidden by the sheet. A reply, a later turn, a failure or an interruption ends the run.
- `compat/tool-call-labels.ts` adds an English sibling title on an English interface and leaves a Chinese one native, never touching a model's own text.
- `compat/tool-call-details.ts` (+ `tool-file-summary.ts`) adds the reading affordances: a command painted name-then-arguments, a copy control that confirms only success, skill contents with line numbers, a file preview that numbers and scrolls, and a glob result collected into one region.
- `features/tool-calls/tool-calls.css` is the reference's own sheet; it names host classes, so its prefixes are rewritten for the build on screen by `aliasHostClasses`.

## Why the tests came with it

The reference proves these adapters against hand-written element doubles rather than a browser, so its four test files port with nothing but the namespace rename and run here unchanged. They are now part of the port check (`scripts/lib/conversation-port.mjs`'s `TEST_FILES`, 17 of 17 files byte-identical), which is the point: the ported module and the ported proof of it stay in step with the reference for the same reason the sources do.

Porting them exposed one real gap in this repo's own code: `compat/host-build.ts` read `document.documentElement.dataset.platform` and called `document.querySelector` without guarding, so a document double threw. The reference's own detection is written defensively (`document.documentElement?.dataset?.platform`, `typeof document.querySelector === 'function'`), and this repo now matches it. That is a robustness fix, not a port deviation: a partial document simply names no build, and `hostPrefixBuild` falls back to `authored`.

## Considered

- **Only the grouping layer.** Rejected: grouping without the detail sheet folds rows into a list that still reads as the host's raw output, and without the labels an English interface keeps Chinese titles inside an English run summary.
- **Grouping by turn instead of by run.** Rejected: the host already folds a turn, and a turn's calls are not one unit of work — the run (calls with no reply or reasoning boundary between them) is what a reader wants to collapse.
- **Replacing the rows with the theme's own rendering.** Rejected: the host owns the call's content, its inspector, and its live updates; the port only marks and hides, so a streaming call keeps its own DOM and the theme never has to re-render it.
- **Animating the fold's height.** Rejected by the reference and kept rejected: members are `display: none` when closed, because a height animation restarts native layout motion on every streamed update.

## Cost

The theme now reads and marks the host's flow rows on every transcript mutation. It does so through the same scoped observer the other adapters use, caches per-row entries, and writes only attributes and its own sibling nodes — no host node is replaced or re-parented.
