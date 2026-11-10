---
status: accepted
---

# Every work-step header counts the work, folded or not

ADR 0019 gives a settled group a counted header, then leaves a group the host marks `data-group-expanded-mode` entirely alone. The host sets that mark from `!grouped` — the run has no fold to press, so the host keeps its body open for good. Its header then shows the host's own sentence, built from `message.stepProcess.done.*` (`执行了命令，已读取文件，修改了文件等`): kinds only, no amounts.

That sentence reads the same for one call and for forty, and it is the only line the reader gets before scanning the rows. A reader who opens a run of twenty tool calls sees no total anywhere.

## Decision

**Write the counted sentence for every group that renders a header.** The figures come from `countProcessRows` over the group's visible rows, exactly as ADR 0019 defines them. An ungrouped run is never pressed and never collapsed: the host owns its open layout, the adapter only marks the host's wording element and appends the count span beside it.

**Two states still keep the host's words.** While the header shimmers the host's live line is the truthful one (ADR 0019), and a round without an answer row keeps its work open and uncounted because the work is the record.

## Rejected

- **Leaving ungrouped runs alone (the status quo).** The header names kinds without amounts, and the body underneath repeats the kinds row by row; the one line meant to summarize the run carries no summary.
- **Pressing an ungrouped run closed.** The host says this run has no fold (`!grouped`); clicking would act against the host's own layout decision and could remove a control the host never offered.
- **Rewriting the host's text node.** The span is appended and the host's words are only marked, so teardown restores the original line with no diff to host state (ADR 0019's shape).

## Consequences

- One header rule for all groups. The fold press still happens only where the host renders a disclosure; ungrouped runs skip straight to the sentence.
- The sentence is measured against the room the host's wording had, so a narrow header still falls back to the compact `思考×N · 工具×N` form.
- Teardown removes the span and the word markers from every group, including ungrouped ones.
- `tests/conversation-process.test.ts` pins the ungrouped case: the sentence is written, the body stays open, and no click reaches the host.
