---
status: accepted
---

# Transcript typography, host-served webfonts, process framing, and follow clearance

On live Windows sessions the middle conversation stream suffered from five combined issues relative to `dsh-claude-style`:

1. `--dsc-tx-font-prose` listed `Source Serif 4`, `Iowan Old Style`, `Palatino`, and `Georgia` without shipping any webfont files, so Windows fell back to 1993 Georgia (with oldstyle dipping digits) next to Microsoft YaHei and Consolas.
2. Inline code had `padding: 1px` on opaque grey `#f1f1f0`, tables framed `<table>` directly without painting `--dsc-tx-card` behind body rows or framing outer scroll wrappers, and headings shared the same `12px` bottom margin as paragraphs (`24px 12px`).
3. Expanded `[data-step-process]` groups and multi-group `[data-chat-flow-kind="turn-process"]` turns rendered unframed lists with noisy verbs (`执行 N 次思考，输出 N 段文字...`), fluctuating leading icons, and intermediate notes styled identically to the final answer.
4. Running thought windows capped at `400px` with bottom-only fades and `scroll-behavior: smooth` micro-jumps; running lines colored both phrase and clock in bright accent blue without ellipsis clamping for long tool clauses.
5. `.icaHSq_toBottom` used `margin-top: calc(-1 * var(--dsc-tx-to-bottom-size))`, pulling the jump button straight onto the bottom line of transcript text.

This decision amends [ADR 0019](0019-work-steps-fold-by-default.md), [ADR 0021](0021-reply-surface-follows-claude-style.md), [ADR 0022](0022-running-thought-window.md), and [ADR 0024](0024-every-work-header-counts.md).

## Decision

- **SIL OFL 1.1 webfonts served from the host half.** `InterVariable.woff2`, `NotoSerifVariable.woff2`, `JetBrainsMonoVariable.woff2`, and `JetBrainsMonoItalicVariable.woff2` are copied into `lib/fonts/` during build and served by [`src/host/fonts/service.ts`](../../src/host/fonts/service.ts) on `/api/dsh-deepclaude/fonts/*` via `connection.fetch`. Because the client bundle does not inline fonts, `lib/client.js` stays well under the 1.5 MB budget ([`scripts/check-bundle.mjs`](../../scripts/check-bundle.mjs)). `--dsc-tx-font-prose` removes `Georgia`/`Palatino`/`Iowan Old Style` so even without loaded webfonts it degrades cleanly onto modern sans. Proprietary Anthropic fonts and Geist stay out.
- **Balanced markdown rhythm, translucent chips, and card-backed tables.** Inline code uses semi-transparent ink wash tokens with `1px 5px` padding across standard and compact markdown; headings use `font-weight: 600` in `--dsc-tx-font-ui` with `margin-block: 20px 6px` so headings hug their own opening paragraph; fenced code banners gain a `0.5px` bottom divider; tables paint `--dsc-tx-card` behind outer scroll containers (`md-table`, `md-table-wide`, `div:has(> table)`), collapse inner borders, and render UI sans tabular cells.
- **Process-column framing without boxing assistant replies.** Settled summaries use concise centered-dot copy (`N 次思考 · N 段文字 · N 次工具 · N 条记录`). Open `[data-step-process-body]` groups render inside a `1px` `8px`-radius card with `0.5px` row dividers, `36px` disclosure targets, and trailing chevrons adapted from `dsh-claude-style`. Multi-group `[data-chat-flow-kind="turn-process"]` bodies add a subtle vertical guide rail and quiet intermediate `[data-turn-process-member]` assistant notes (`--dsc-tx-font-ui`, `-0.5px`, `--dsc-tx-text-secondary`), while `[data-chat-flow-kind="assistant-step"]` itself keeps zero border or card background.
- **Tighter thought window and bounded running status.** Running thought windows cap at `280px`, drop `scroll-behavior: smooth` to prevent per-token bounce, and paint dual `28px` top/bottom masks when capped (`12px` bottom mask below cap). Running phrases truncate cleanly with `text-overflow: ellipsis`, pairs use a muted `tabular-nums` clock, and overtime badges use calm `--dsc-tx-warn` / `--dsc-tx-warn-bg` pills.
- **Follow button clearance.** `.icaHSq_toBottom` removes its negative top margin and floats inside `.icaHSq_toBottomSlot` (`padding-bottom: 10px`) with a `28px` `--dsc-tx-card` surface pill and border above a `32px` bottom edge fade.

## Consequences

- `tests/host-fonts.test.ts` verifies host font route registration and caching; `tests/conversation.test.ts`, `tests/conversation-process.test.ts`, `tests/process-summary.test.ts`, `tests/reasoning-window.test.ts`, `tests/reasoning-fold.test.ts`, `tests/running-line.test.ts`, and `tests/theme-tokens.test.ts` pin the updated contracts.
- Visual tuning in `tokens.ts`, `conversation.css`, `process-flat.css`, `reasoning-window.css`, and `running-line.css` preserves existing host-hook ownership: host state (`aria-expanded`, `data-state`, scrolling) and third-party compatibility surfaces remain untouched.
