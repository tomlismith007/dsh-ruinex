---
status: accepted
---

# Work steps close on their own, and the closed line counts the work

> Amended by [ADR 0038](0038-transcript-typography-and-process-hierarchy.md): settled step headers use concise dot-joined counts (`N 次思考 · N 段文字 · N 次工具 · N 条记录`), open step bodies gain process-column card framing, and intermediate process notes step down to quiet UI typography.

A finished turn showed its work open: `compat/conversation-process.ts` clicked every process disclosure open and `features/conversation/process-expanded.css` hid both headers, so the transcript carried the step rows but no line saying how much work there was. The reference plugin's own transcript does the opposite — the work sits folded behind one line, and the line counts what the turn did. That is what this repository now follows; ADR 0012 is superseded.

## Decision

The process group is the reader's summary of a turn, not its body:

- **A settled turn closes its group.** When the round has its answer row and its header no longer shimmers, the theme presses the host's own activity button once, so the host collapses the same body it always owns. The click is the host's API: no `hidden`, no `aria-expanded` is written by the theme.
- **The closed header counts the work.** The host's own wording — `processTitle()` names the first three kinds it could count — is replaced by `执行 N 次思考，输出 N 段文字，调用 N 次工具，记录 N 条`, joined by `，` and carrying only the figures that are not zero; a narrow header falls back to `思考×N · 输出×N · 工具×N · 记录×N`. The icon and chevron stay the host's.
- **A running turn stays open.** While the header shimmers the host's live words are the useful line, so the group is left alone and no sentence replaces them. The first stretch of a turn is its own phase: a reader's earlier choice does not carry into it.
- **The reader wins within a phase.** Opening the group by hand keeps it open until the phase changes (running ↔ settled); that choice never gets folded back.
- **Exceptions stay open.** A round without an answer row (aborted, interrupted, errored) is not hidden behind a summary, because the work *is* the record. A group the host marks with `data-group-expanded-mode` is left entirely alone — see [ADR 0024](0024-every-work-header-counts.md): its body still stays open, but its header now carries the counted sentence too.
- **The open group keeps the host's header, one gap higher.** The host gives the open header 8px of bottom padding; the sheet moves that gap to the body's top edge, so the first row starts where the header ends. In-group rows keep the host's 4px.
- **The text layer is the answer's.** A note inside the group is an assistant text row under the assistant Markdown root, so it inherits the theme's reply prose — one type scale for the whole answer. No second typeface is introduced.
- **A capped body pins one overflow axis.** The host declares `overflow-y` only; beside a visible axis the missing one computes to `auto`, and a row two pixels too wide grows a horizontal scrollbar that inflates the scroll measurement. The sheet sets `overflow-x: hidden` on the capped body and leaves the cap, the vertical scroll and the gutter to the host.
- **The toggle is 「折叠工作步骤」 / 「Folded work steps」** (`conversation-process`), on by default. Switched off, the feature mounts no sheet and makes no click; the host's folded presentation returns unchanged.

## Considered options

- **Keep the expansion of ADR 0012** — rejected: it leaves every settled group open and says nothing about how much work the turn holds.
- **Hide the rows in CSS** — rejected: the host would still render them expanded for its own measurements and the reachability it gives a hidden subtree, and the theme would own a state the host already owns.
- **Rewrite the host's title text in place** — rejected: the host's own wording would be unrecoverable on teardown, and its running label would be lost mid-stream.
- **Ask the host for a counted summary** — rejected: no such host API exists, and inventing one would put this decision in the host's release schedule.

## Consequences

- The ported expander (`compat/conversation-process.ts`) and its sheet (`features/conversation/process-expanded.css`) stay in the repository and in the port table, byte for byte, but nothing mounts them any more. The port check keeps them honest; removing them from `scripts/lib/conversation-port.mjs` would change the diff the check reports.
- The counted sentence is a host-slot extension over the host's header: the wording element is marked, not rewritten, and the summary span is appended beside it. The host keeps its own strings for the running phase and for every tier the theme does not own.
- The one-direction port (theme → this repository) is not extended with this module: the reference carries Claude-brand copy and a serif transcript, and none of it belongs in the DeepSeek theme.
- The acceptance surface moves from "the steps are open" to "the closed line counts, and opening is one click away". ADR 0012's rejected alternatives (CSS-only reveal, host request) stay rejected for the same reasons; rewriting the host's summary line in place stays rejected too, because the append keeps the host's own words recoverable on teardown.
