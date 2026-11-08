---
status: superseded
---

# Work steps open by default, through the host's own disclosures

Superseded by [ADR 0019](0019-work-steps-fold-by-default.md): a settled turn now closes its group and the closed line counts the work.

A settled turn shows its work as two folded lines: the turn header ("completed, took 24m51s") and one activity row per step group. Both are the host's own text: `processTitle()` in `dsh-client-ui-chat` maps the first **three** kinds it counted through `message.stepProcess.done.*` and joins them — "ran a command, read files, updated the plan and more" — so the line is long, says nothing about how much work there was, and covers rows that stay shut. The steps themselves are the interesting part.

The theme had one rule for this surface: a `span` appended to each group reading "3 steps" in English, inside a Chinese interface. It is not what the reference plugin does, and it does not help a reader see the work.

## Decision

Port the reference's two halves, mounted together under one toggle:

- `compat/conversation-process.ts` opens every process disclosure by **clicking the host's button** — never by restyling what the host collapsed — and keeps the reader's caret and scroll position (it blurs the disclosure the host focused and restores the previous focus with `preventScroll`);
- `features/conversation/process-expanded.css` hides the two headers once they are open (`button[data-turn-process]:not([aria-expanded="false"])` and the step group's activity row) and lifts the step body's `max-height`, `overflow`, `scrollbar-gutter` and `mask-image`.

Either half alone is wrong: the sheet without the clicks hides headers over a still-collapsed body, and the clicks without the sheet expand into a box the host still clips. The toggle is `conversation-process` ("Expand work steps" / "展开工作步骤"), on by default; switched off, the host's folded presentation returns unchanged and no click is ever made. Teardown folds back only the disclosures the theme itself opened, inner groups before outer turns, and leaves anything the reader or the host had already opened alone.

Leaf disclosures — one tool call, one reasoning block — are untouched: the adapter's two anchors are the turn header and the step group's activity row, and its observer's attribute filter narrows to `aria-expanded` and `disabled` on exactly those. A fold that happens later (a re-render, a new turn) is opened again; a header that is hidden is not a control the reader can fight, because it is `display: none` once open.

## Considered

- CSS-only reveal of the collapsed bodies (rejected: the host's collapse policy hides the members themselves, so an override shows a clipped or empty box).
- Rewriting the summary line with counts (rejected: the counts are the host's and the line is host i18n; a second owner of that text drifts the moment the host changes it, and the reference's answer — show the steps — is better than a better summary).
- Auto-expanding with a host-side request (out of reach: the host exposes no such setting, and `view.expandConversationProcess` is the reference's own plugin setting, not the host's).

Cost: the theme now clicks host buttons, which is a side effect on host state. It is bounded to `aria-expanded="false"` on two anchors, batched through a microtask so a burst of mutations costs one pass, and reversed on teardown. The port list grows to eight files (`compat/conversation-process.ts`, `features/conversation/process-expanded.css`), so both are byte-checked against the reference; the old "N steps" surface and its host port (`ConversationProcessSurfacePort`) retired with it.
