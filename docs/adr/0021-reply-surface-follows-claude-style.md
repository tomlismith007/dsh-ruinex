---
status: accepted
---

# The reply surface follows the Claude-style reference, and the transcript retires its port

> Amended by [ADR 0038](0038-transcript-typography-and-process-hierarchy.md): SIL OFL webfonts replace missing desktop fallbacks without bundling bytes into the client, heading bottom margins tighten to `6px`, inline code widens horizontal padding on semi-transparent washes, tables frame outer scroll wrappers on `--dsc-tx-card`, and `toBottom` clears the transcript.

The v1 transcript was a byte-identical port of `dsh-claude-desktop-theme`, with its values taken from that reference and its selectors rewritten per host build. The reference that matters now is `dsh-claude-style`: on the same host DOM it draws the reply surface the user wants copied — one prose column, one code card, one table card, one quote rule, one action row. Its own DeepSeek brand card shares the host's cool-white surface rather than the warm neutral this theme uses, and the user kept the warm palette. So the structure and measurements come from that reference, the colour family stays this repository's, and the transcript stops being a port.

## Decision

- **The reply body takes the reference's prose scale.** The answer root is 14px at `calc(23px + var(--dsh-content-font-delta, 0px))`; paragraphs carry 12px above and below (4px in a list item and in a compact reasoning row); headings keep a 24px top and 12px bottom with 8px between adjacent headings, h1 and h4 from the host's own heading shorthands, h2 700 `calc(18px + delta)`/`calc(26px + delta)`, h3 700 `calc(16px + delta)`/`calc(24px + delta)`, h4-h6 16px/8px. The family is a new `--dsc-tx-font-prose` token (`Source Serif 4`, `Iowan Old Style`, Palatino, Georgia, then the CJK sans fallbacks), so the reply's Latin reads as prose while the interface stays sans.
- **Quote and rule.** A blockquote is a 2px caption-step rule over a 4% text wash (6% in the dark theme), rounded `0 8px 8px 0`, padded `0.6em 1em`, its text in the secondary ink. A horizontal rule is a 0.5px divider with `1.6em` margins.
- **Code keeps the host's column, not a flipped row.** The card is `[data-code-wrap]`: 1px edge, 12px radius, 12px block margin on the card fill; the language banner stays above the code with its label visible, no longer reversed or hidden; `pre` is 6px/16px padding, `calc(1em - 1px)` at weight 500 and the reply leading. Inline code is the reference chip: `calc(1em - 1px)`, line-height 1.2, 1px padding, 4px radius, fill and ink from the tokens.
- **Table card.** A 0.5px edge and 12px radius around a `max-content` table with a 100% minimum, 5px/16px cells, the raised header fill, and the host's own row dividers. The four-column bleed (`md-table-wide`) is pulled back onto the column.
- **Links underline at rest.** 1.5px, 2px offset, 60% of the link ink; hover and focus only change the underline colour. A file mention keeps its 500 weight inside the link rule.
- **The action row is the host's own.** Its strip is 28px with 24px of hover reveal; each icon button is 28×28 with a 6px padding and a 15px glyph, and the strip's `-6px` leading offset matches the host's own cluster. The usage button keeps its host size and the 12px meta line.
- **The user bubble keeps the host's geometry.** The theme paints the fill only (raised in light, card in dark) and no longer carries a duplicate dark selector spelled `body[data-dsh-deepclaude] body[data-ds-dark-theme]`, which could never match.
- **The changed-files summary and the transcript column return to the host.** The host's finished-turn card already lists the files; the theme neither appends a footer nor re-tiles it. The host clamp (`clamp(680px, 64% of the conversation column, 920px)`) and both drag handles stand, and the Composer boxes measure `var(--dsh-chat-content-width, 770px)` so the input follows a resize instead of pinning one width.
- **The port retires for the transcript.** `scripts/port-conversation.mjs`, `scripts/check-conversation-port.mjs` and `scripts/lib/conversation-port.mjs` are removed; `check:port` keeps the right panel only. The sheet is this repository's own from now on, so host-hash rewrites and the reference's own tests no longer describe it.

## Considered options

- **Keep the byte-identical port and only adjust deviations** — rejected: the reference's measurements were themselves crop-measured from the older reference, so the port proved fidelity to a document the user no longer wants copied.
- **Adopt the reference's DeepSeek cool-white card** — rejected by the user: the warm neutral palette stays, so the reply takes structure and scale, not its surfaces.
- **Keep the theme's changed-files footer** — rejected: the host card already exists, and two summaries of the same turn compete for the same line.
- **Keep the pinned 770px column** — rejected: pinning one box while the host resizes another splits the reply column from the Composer, and the host handles are the user's own control.
- **Port the reference's part markers and row-skip** — deferred: those need a marking layer this theme does not have, and the reply surface does not depend on them.

## Consequences

- `conversation.css` is no longer covered by a fidelity check; its contract is the behavior specs in `requirements.md` and `ownership-matrix.md` plus `tests/conversation.test.ts`. The pre-existing port-check failure (`ENOENT … src/client/compat/conversation-stream.ts`, a stale path after the feature moved) disappears with the check itself.
- Four tests moved to the new spec: heading rhythm, paragraph gap, quote rule, the code card's banner order, the column rule and the hero row's width expression.
- The thinking row, process group, running line, streaming reveal and turn rail are untouched this round; they keep their own sheets and their own behavior.
- The reply no longer carries the reference's horizontal code card: the banner sits above the code, so documents read in the order the host renders them, and a language label stays visible.
- A live-window pass is still outstanding; the built sheet has been typechecked, built and tested, and the user checks it in the Desktop window.
