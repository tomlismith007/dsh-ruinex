---
status: accepted
---

# The running line names the call, and a running row opens on it

`docs/adr/0023` put the tool rows back under the host and kept one thing on the running row: the 大肥鱼 phrase and the clock, written as attributes on the host's own row and painted by `::before`/`::after` from a single strip (`docs/adr/0023`). It also recorded the cost of that decision: "The host row does not say which call is in flight, so the v1 per-tool verbs are gone rather than guessed." On the live window the line therefore said 大肥鱼正在思考 for a whole turn that spent a minute grepping and editing, and the row the call was really writing into stayed closed until the reader pressed it. The reference plugin (`dsh-claude-style`) answered both wishes through the host's chat target and its own disclosure presses, and both answers exist in this repo's unmerged branch `dsh-74b0f990-75a4` (`docs/adr` 0021/0022/0023 on that branch, since renumbered). The user asked for the branch's capabilities to be ported onto this design rather than for the branch to be merged (`m00116`).

## Decision

- **The line reads the host's chat target.** `compat/host/running-line` resolves `uiConversation.binding(sessionId).target('chat')` and maps the open turn into a `RunningLineReading`: the turn's newest block kind, the model's reasoning text, and the running call (`name`, `phase`, `argsRaw`). `HostServices.runningLine` carries the port; a host that publishes no chat target leaves the line on the DOM reading of `docs/adr/0023`. The DOM stays authoritative for the two coarse states (answer open, answer streaming) because that is what the transcript itself publishes.
- **The wording is the call's own, through the copy table.** `features/tool-calls/activity.ts` is the one place the line gets words: a started `read`/`edit`/`write` call names its file (`大肥鱼正在读取 app.ts`), a command call names the description it declared, a call without either keeps the generic tool words, and reasoning keeps the model's own ending clause when it has one (`activityPhrase`). No string is composed at the call site, so the plain states and the precise states cannot drift.
- **A word stands for a second.** `features/tool-calls/line-state.ts` ports the reference's lock: inside `WORD_LOCK_MS = 1_000` the standing word holds, a call's own detail waits as `pending`, and a model-written clause waits as `held`. Only the chat target's per-call wording flickers enough to need it; the DOM's streaming signal lands at once, so `大肥鱼在写回答` is never one second late.
- **A silent open turn says so.** When the open turn has run for `WAIT_OVERTIME_MS = 10_000` with no reasoning, no reply and no call, the row carries `data-dsc-running-waiting` and the sheet paints `暂未响应` / `No response yet` as a badge on the row itself — the strip's two pseudo-elements are already the phrase and the clock, and the row's own nodes stay untouched.
- **A running tool row opens itself.** `features/tool-calls/row-open.ts` is `reasoning-fold.ts`'s twin for tool rows: it presses the host's own disclosure (`[data-disclosure-row][aria-expanded]`, or the host's bash row control) once while the row reports `data-state` `preparing`/`running` or `data-cordis-status="client-pending"`, and once again when it settles. One press per phase, a reader click or Enter/Space wins until the phase changes, composition pauses the press, and teardown restores only the rows this adapter moved. It skips `[data-variant="think"]` rows and disabled or hidden controls.
- **The reading is attributed to its turn.** The line matches the reading's turn number against the row's `data-chat-turn` (numeric comparison against the host's `7` / `turn-7` spelling); a row with no anchor takes the reading, and a reading about another turn leaves the row to the DOM. This is the same attribution rule the streaming check already uses.
- **Nothing of the branch's row ownership comes back.** The ported grouping, labels, details, body caps (`host-rows.css`), the branch's own span line and its `conversation-port` script stay out. `docs/adr/0023`'s attribute-plus-pseudo-element mechanism, the host's row anatomy and the host's height caps are unchanged.

## Considered options

- **Merge the branch as written** — rejected: its ADR 0021/0022/0023 were answered differently by this history (rows returned to the host, a measured thought window), and a rebase collided on 21 paths including four modify/delete pairs. Porting the capabilities keeps one design.
- **Insert the phrase and clock as child spans (the branch's mechanism)** — rejected again for the reason `docs/adr/0023` gives: the row is React-owned and an unknown child can be removed or reordered on the next render.
- **Render the badge inside the strip** — impossible without a third pseudo-element; the badge rides the row as `::after`, which adds no node and no flex child.
- **Compose the call wording in `running-line.ts`** — rejected: the copy table is what keeps every state (including the overtime badge) translatable and testable in one place.
- **Guess the call from the DOM's tool rows** — rejected: a running row does not say which call it belongs to; the chat target does.

## Consequences

- A running turn now reads `大肥鱼正在读取 src/app.ts 用时 1分 12秒`, and a turn that has stalled for ten seconds carries `暂未响应`.
- A tool row opens on the command it is executing and closes when it settles, without the theme ever writing `aria-expanded`.
- The line degrades in one step: a host without the chat target keeps exactly `docs/adr/0023`'s behaviour, because the DOM path is still the fallback and is still tested with `host: {}`.
- `tests/running-line.test.ts` grows the reading path (call wording, overtime badge, other-turn reading) and `tests/tool-row-open.test.ts` pins the disclosure phases.
- The suite is 390 tests; the client bundle is 1,059,223 bytes (budget 1,572,864).
