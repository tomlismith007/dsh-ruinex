# Conversation reply UI and right-panel file content: reference analysis

> **Archived (2026-11-04).** Analysis completed and the port shipped; “Status: analysis only” below is the original planning status. Current evidence is in [release notes](../../release-notes.md).

Status: analysis only (no product code changed).
Reference: `dsh-claude-desktop-theme` at `ff758d0` (0.9.1), `D:\dsh-deepclaude\dsh-claude-desktop-theme`.
Baseline: `dsh-deepclaude` at `b4bf1dc` (`feat(right-panel): floating card shell, file workbench, and draggable seams`).
Host: DSH Desktop 0.2.1-rc.5 (`D:\dsh\resources\app.asar`).

Scope of this document: two of the three surfaces the theme paints.
1. The transcript's assistant reply (typography, surfaces, the layers around a reply).
2. The right panel's file content, in particular the rendered Markdown document.

The conversation header chrome (`conversation.css:219-561`) is a third surface and is out of scope here; `src/client/features/conversation-header/mount.ts` already covers part of it.

## 1. How the reference is built

### 1.1 Boot

`dsh-claude-desktop-theme/src/client/features/conversation/index.ts` (56 lines) mounts one stylesheet and seven DOM adapters:

| Piece | File | Size | Role |
| --- | --- | --- | --- |
| `conversation.css` | `features/conversation/conversation.css` | 52,573 B, 1,290 lines, 143 rules | every visual change |
| `process-expanded.css` | same directory | 561 B | only when `config.view.expandConversationProcess` |
| `mountConversationStream` | `compat/conversation-stream.ts` | 8,314 B, 185 lines | fade-in for newly streamed reply text |
| `mountChangedFiles` | `compat/changed-files.ts` | 8,657 B, 184 lines | decorate the completed-turn file summary |
| `mountRunningStatus` | `compat/running-status.ts` | 4,974 B, 99 lines | Claude-style running label (not mounted here; see §7.7) |
| `mountReplySignature` | `compat/reply-signature.ts` | 1,815 B, 54 lines | decorative mark under the latest settled reply |
| `mountConversationProcess` | `compat/conversation-process.ts` | 5,855 B, 147 lines | only when the process-expand switch is on |
| `mountHeaderVisibility` | `features/conversation/header-actions/visibility.ts` | 1,430 B | header action reveal |
| `mountConversationFade` | `compat/conversation-fade.ts` | 7,903 B, 177 lines | edge gradients over the scroll viewport |

The module's own comment states the boundary: "The transcript, its scroll behaviour, tool rendering and approval surfaces stay entirely DSH's; only width, type and surface colours change."

### 1.2 Host hooks

All hooks the reference relies on exist in rc.5. Counts are occurrences in `app.asar`:

`data-turn-tail` 2, `data-actions-reveal` 4, `data-clock` 2, `data-changed-files` 1, `data-code-wrap` 5+, `data-code-block-banner` 4, `data-document-markdown` 1, `data-document-viewer-menu` 1, `data-code-preview` 2, `data-textpreview-path` 2, `data-textpreview-tool` 4, `data-turn-usage-details` 1, `data-chat-flow-kind` 5+, `data-conversation-scroll` 5+, `data-chat-group-part` 3, `data-markdown-variant` 5+, `data-width-handle` 1, `data-slot="sidebar.right.tab.document.actions"` 5+.

Two facts about the host's Markdown component matter for both surfaces:

- `MarkdownText` renders `<div class="_markdown_<hash>" data-markdown-variant="compact">` only for the compact variant; the default (transcript *and* document viewer) carries no variant attribute.
- The host's own base rules are document-like: `._markdown_1ypvv_5 { font: var(--dsw-font-markdown-base) }`, `h1,h2,h3 { margin: 32px 0 16px }`, `p { margin: 16px 0 }`. The reference overrides the assistant transcript down to `8px 0 6px` / `10px 0`.

## 2. Transcript: what the reference changes

The selector every prose rule hangs on is

```
html[data-dsh-ccd-style="true"] .gKv1-q_root ._markdown_1ypvv_5:not([data-markdown-variant="compact"])
```

i.e. the assistant step body, non-compact Markdown only. Reasoning and tool Markdown keep the host presentation.

### 2.1 Root and column

| Rule | Value |
| --- | --- |
| `.ST7X_W_root` | `container: ccd-conversation / inline-size` (enables the two container breakpoints) |
| `.gKv1-q_root` | `font-size: var(--dsh-content-font-size, 14px)`, `line-height: 24px`, `color: var(--ccd-text)` |
| prose root | `font-family: var(--ccd-font-ui)`, `font-size: inherit`, `line-height: var(--ccd-transcript-line-height)` = **20px** |
| `.icaHSq_column` | `--dsh-chat-flow-gap: 10px` |
| `.icaHSq_scroll` | `padding-top: 16px`, `padding-bottom: 48px` |

The transcript column width comes from `theme/composer.css:20-21` (`--dsh-chat-content-width: var(--ccd-composer-width)` = 770px), not from `conversation.css`.

### 2.2 Prose block values

| Element | Reference | Ours today (`conversation-body/mount.ts`) |
| --- | --- | --- |
| link / `_fileMention` | `color: --ccd-link` `#2b61b5`, weight 500, 1px solid underline `--ccd-link-underline` `#a7badd`, offset 3px | `--dsc-accent` `#4d6bfe`, underline at 42% via `color-mix` |
| link hover | `text-decoration-color: --ccd-link` | same idea, accent |
| `_linkIcon` | `display: none` | same |
| inline code | `font-size: .95em !important`, weight 500, `line-height: 1`, ink `#a8322d`, fill `#f1f1f0`, **1px border `#e2e2e0`**, radius 5px, `padding: 0 4px`, `inline-block`, `max-width: 100%`, `overflow-wrap: anywhere` | fill `--dsc-code-bg` `#f3f3f3`, radius 4px, `padding: 1px 5px`, **no border**, `line-height: 1.3`, body ink |
| `strong` | `font-weight: --ccd-font-weight-strong` (600) | host default |
| `h1 / h2 / h3` | `margin: 8px 0 6px`; sizes `--ccd-font-size-h1/h2/h3` = 19/16/15px; line-heights 26/22/20; **no letter-spacing, no weight override** | same sizes/margins, plus `font-weight: 600` and `letter-spacing: -0.01em` |
| `h4–h6` | `margin: 10px 0 6px`, host size | same, plus weight 600 |
| `p:not(li p)` | `margin: 10px 0` | same, plus `text-wrap: pretty` |
| `li::marker` | `line-height: inherit` | same |
| task list | `li:has(> input[type=checkbox])` and the loose `li:has(> p:first-child > …)`: `list-style: none; margin-top: 0`; checkbox `margin-right: 6px` | same |
| `blockquote` | `margin: 10px 0`, `border-left: 4px solid --ccd-border` `#e3e3e1`, `padding-left: 15px`, ink `--ccd-text-secondary` `#6f6f6a` | border `--dsc-border-strong` `#d4d4d4` |
| `hr` | `margin: 20px 0` only (host draws the rule) | also paints `1px` and `background: --dsc-border` |
| user bubble | `padding: 7px 14px`, radius `--ccd-composer-radius` (13px), fill `--ccd-raised` `#f0f0ef`, 14px/22px | `padding: 8px 14px`, radius `--dsc-composer-radius`, fill `--dsc-control` `#f0f0ef` |
| user stack | `max-width: min(calc(var(--dsh-chat-content-width) * 0.72), 82%)`, `gap: 6px` | same |
| tool / reasoning rows | ink `--ccd-text-secondary`, size `--ccd-font-size-body` | ink `--dsc-text-secondary`, 14px |

Numbers in our column come from the main repo's own token contract, so several deltas are only 1–3 hex steps; the ones a reader actually sees are the inline-code chip (blue-grey fill, no border, body ink instead of the reference's warm red ink on a bordered chip), the link hue, the code-card layout (§2.3), and the hidden clock (§2.4).

### 2.3 Fenced code block: the layout is not a restyle

The reference does not repaint the host's banner-over-code stack; it re-lays it out as a single horizontal card (`conversation.css:802-897`):

```
[data-code-wrap]            display:flex; flex-direction: row-reverse;
                            align-items:flex-start; width: fit-content;
                            min-width: min(320px, 100%); max-width: 100%;
                            1px solid --ccd-border; radius --ccd-code-radius (6px);
                            background --ccd-card (#fff)
  > :has(> banner)          position: static; z-index:auto; display:flex;
                            align-items:center; height: 31px   ← pre 6px + host 19px line
  > banner                  width:100%; padding: 0 11px 0 0; font: inherit
  > banner > :first-child   display: none                       ← language label
  > pre                     flex: 1 1 auto; min-width: 0;
                            padding: 6px 16px; font-size: --ccd-font-size-muted (13px)
```

Consequences a user sees: the card hugs its content (floor 320px) instead of filling the column; the copy / wrap / run controls sit on the first code line at the card's trailing edge instead of a 36px language bar above the code; the language label is gone; the one-line card is 33px tall instead of the host's ~135px.

Our current implementation (`conversation-body/mount.ts:134-196`) is the opposite: banner above with `border-bottom` and a `--dsc-control` fill, `width: 100%`, `pre` padded `12px 16px`, 13px/19px, language label visible. This is the single largest visual difference in the reply area.

### 2.4 The layers around a reply

- **Message clocks** (`conversation.css:30-42`): inside `@media (hover: hover)`, `[data-clock]` in `.IzP3Va_userRow` / `[data-turn-tail]` is `opacity: 0` and only the row's hover, the clock's own hover, or `[data-chat-flow-kind="assistant-step"]:has(.gKv1-q_body:hover) + [data-chat-flow-kind="turn-tail"]` reveals it. Ours: `opacity: 0.62` at rest with a 100ms transition.
- **Action strip** (`:44-127`): `[data-clock="end"]` is a 24px seat with `margin-top: 4px; margin-left: -4px`, 24px buttons with 16px glyphs, the trailing stats span at 12px/20px, and the localized usage label reduced to a screen-reader-only box.
- **Usage dialog** (`:129-214`): `[role="dialog"]:has(> [data-turn-usage-details])` becomes a 340px card with the host's own rows re-laid out as a `dd` grid. Not ported to the main repo.
- **Reply signature** (`:53-78` + `compat/reply-signature.ts`): the seat is `[data-turn-tail][data-actions-reveal="always"]:has(> [data-clock="end"])` — the host marks only the latest reply that way. One 18×18 `span.ccd-reply-signature` is appended there, `margin-top: 8px`, `pointer-events: none`; its `::before` masks DSH's RunningWhaleTail 16×16 path and fills it with `--ccd-pet-blue` (`#4d6bfe`, `#7b93ff` dark). A `claude` variant swaps in the 24×24 star mask and `--ccd-claude-coral` (`#d87657`). This surface is **not ported** — see §7.4 and §7.7.
- **Running status** (`:1001-1042` + `compat/running-status.ts`): when the personalization style is `claude`, the seat `[data-chat-running]` gets `data-ccd-running-style="claude"`, which hides the host's own clock (`> :not(.ccd-running-content) { display:none !important }`), and a `span.ccd-running-content` is appended with a star, an optional duration, and a phase label. This port mounts that variant off — the host keeps its own indicator (see §7.7) — but the mechanics are: phases are read from host state: `approval` (`[data-state="awaiting-approval"]`), `tool` (`[data-chat-flow-kind="tool-call"] [data-state="running"…]`), `thinking` (`[data-variant="think"][data-state="running"]`), `responding` (non-empty `[data-streaming]` outside think), else `waiting`. Labels: `Waiting for Claude…`, `Thinking…`, `Using tools…`, `Responding…`, `Waiting for approval…`. The star breathes with `ccd-star-breathe` (1.2s, `scale(1,1) → scale(.54,.62) → scale(.9,.85) → scale(1,1)`), disabled under reduced motion.
- **Changed files** (`:1044-1287` + `compat/changed-files.ts`): decorates `[data-turn-tail] [data-changed-files]`. Normalizes the count title (`已编辑 N 个文件` / `Edited N files`), clones the header's tile glyph into every row, and appends a footer button (`查看全部` / `查看本轮更改`) that delegates to the header's own click, so review and hover-preview handlers stay the host's. The CSS is the largest single block in the file: card, header, tiles, rows, path, counts, toggle, review button, `data-single` variant, and a hover preview portal.
- **Edge fade** (`:564-627` + `compat/conversation-fade.ts`): `mountConversationFade` writes `data-ccd-fade-top` / `data-ccd-fade-bottom` on `[data-conversation-scroll]` from `scrollTop/scrollHeight/clientHeight` with a 1px slack, and publishes `--ccd-fade-bottom-inset` on the page body from the sticky Composer seat's top edge. The stylesheet paints two 24px gradients on `.ST7X_W_body::before/::after`, revealed through `:has([data-conversation-scroll][data-ccd-fade-top])`. It also centers the host's jump-to-bottom control at 22px (`--ccd-to-bottom-size`) and cancels its own height with a negative margin.
- **Streaming text fade** (`compat/conversation-stream.ts`): no DOM wrapping. It reads append-only text out of the assistant markdown root, registers a `Highlight` over the new `Range`s in `CSS.highlights`, inserts one `::highlight(name)` rule per batch, and animates that rule's colour from 45% to 100% over 700ms (`color-mix(in srgb, var(--ccd-text) N%, transparent)`); batches are capped at 32, dropped once settled, and the whole feature no-ops when `CSS.highlights`/`Highlight` are missing or reduced motion is on.

## 3. Right-panel file content: what the reference does (almost nothing)

This is the surprising part. The reference's right panel styles the text pane's **chrome**, and deliberately leaves the document body to the host. `features/right-panel/right-panel.css:1260-1315`, with its own comment: "Only the source viewer's code gains weight; its counter stays quiet. Markdown prose, code-block banners and the pane toolbar keep host weights."

| Rule | Effect |
| --- | --- |
| `[data-ccd-pane-kind="text"] [data-code-preview] pre code` | `font-weight: 500` in the source viewer; `> .line::before` stays 400 |
| `[data-document-viewer-menu], [data-textpreview-tool="reload"], [data-ccd-preview-path-source], [data-slot="sidebar.right.tab.document.actions"]` | `display: none !important` — the host's view menu and reload move into the pane toolbar |
| `[data-ccd-preview-path]` | the relative path line: 14px/20px, ellipsis, `--ccd-right-panel-tab-ink` |
| `:has(> [data-textpreview-path]) button`, `[data-ccd-markdown-toggle]` | 26×26, `--ccd-chip-radius`, `--ccd-files-ink`, hover `--ccd-hover`, 16px glyphs |

Everything about the rendered Markdown — headings, paragraphs, lists, tables, code cards, inline code — is the host's document presentation. `[data-document-markdown]` appears **zero** times in the reference's CSS.

What the reference does add is the rendered/source switch, in `compat/pane-chrome.ts:200-231`. For a `.md` / `.markdown` path it:

1. reads the host's `[data-document-viewer-menu]` button and the current mode (`[data-document-markdown]` present ⇒ rendered);
2. injects `button[data-ccd-markdown-toggle]` after `[data-textpreview-path]`;
3. on click, records the current `[role="menu"]` set, clicks the host's view menu, then in `requestAnimationFrame` finds the newly portal'd menu and clicks the item matching `^(?:code|source|代码|源码)$` when rendered or `^markdown$` when not;
4. keeps the button's `aria-label`/`title` at `Source`/`Preview` and swaps a code-brackets or eye SVG.

Our port already carries all of this verbatim (`src/client/compat/pane-chrome.ts`, `data-dsc-markdown-toggle`), because the right-panel port copied the file byte-for-byte.

### 3.1 What the host renders inside the pane

Two host facts shape any improvement here:

- `[data-document-markdown]` is `div.JAd_rG_document` from `ui-sidebar-documentpreview/src/client/markdown/MarkdownBody.module.css`: `min-width: 0; padding: 10px 12px; white-space: normal`, containing an optional `FrontmatterBox` and a `MarkdownText` with `streaming: !content.eof`.
- That `MarkdownText` is the *same* primitive as the transcript's, without `data-markdown-variant`, so it inherits the host's document spacing (32px heading margins, 16px paragraph margins, 11px code) and none of the transcript's rules — those are scoped to `.gKv1-q_root`.

So in the pane the Markdown currently reads like a docs page: a 12px side inset, 32px above every heading, full-bleed code cards with a language bar.

## 4. Gap table for this repository

| Surface | Reference | `dsh-deepclaude` before this port |
| --- | --- | --- |
| Prose typography | §2.2 | hand-written approximation in `conversation-body`; different ink/border on inline code, different link hue, extra letter-spacing and weights |
| Fenced code card | row-reverse card, floor 320px, hidden language label | banner-over-code block, full width, language label visible |
| Message clocks | hidden until hover | 62% visible at rest |
| Usage dialog | 340px card + `dd` grid | host default |
| Reply signature | 18×18 whale-tail or starburst mark | absent, and stays absent (deliberate, see 7.4) |
| Running status | Claude star + phase labels | host indicator kept (deliberate) |
| Changed files summary | card, tiles, rows, footer | absent |
| Edge fade + jump-to-bottom | gradients driven by `data-ccd-fade-*` | custom 3px scroll pill (`conversation-scroll`), no gradients |
| Streaming fade | `::highlight()` colour ramp | absent |
| Right-panel text pane chrome | path row, 26px controls, markdown toggle | present (ported verbatim) |
| Right-panel document Markdown | host default | host default (same) |

## 5. Options

**A. Port the transcript 1:1 (recommended for the reply area).** Copy `conversation.css`'s transcript half (`:1-214` clocks/usage/actions + `:564-1290` column, prose, fade, changed files) with the same rename map as the right panel (`data-ccd-` → `data-dsc-`, `--ccd-` → `--dsc-tx-`, `html[data-dsh-ccd-style="true"]` → `body[data-dsh-deepclaude]`), plus the four adapters (`reply-signature`, `running-status`, `changed-files`, `conversation-fade`) and the streaming fade. Costs: ~1,300 lines of CSS, 5 adapters, ~15 new tokens, and the existing `conversation-body` feature retires into the port.

**B. Port only the visible deltas.** Replace the code card, inline-code chip, link hue, blockquote border, clock visibility, and add the reply signature + running status. Leaves changed files, fade and streaming fade alone. Much smaller, still removes the differences a reader notices first.

**C. Extend the pane's Markdown (beyond the reference).** Apply the transcript's prose treatment to `[data-document-markdown]` so a `.md` file in the right panel reads like a reply: same `p`/heading rhythm, code card, inline-code chip, table card, and a smaller side inset. This is *not* in the reference — it would be our own addition, and it should be recorded as such (an ADR line, and it changes the "host prose stays host prose" statement in the right-panel analysis).

The three are independent: A or B for the transcript, C for the pane.

## 6. Verification plan

- Extend the harness fixture (`tests/`) with a transcript fixture: one assistant reply containing headings, a paragraph, inline code, a fenced block, a table, a blockquote, a task list, plus `[data-turn-tail]` with `[data-clock="end"]` and `[data-chat-running]`. jsdom can assert the DOM effects (signature seat, running label, fade attributes, changed-files footer) but not the layout; layout needs the Chrome screenshot pass already used for the right panel.
- Headless screenshots of the fixture at 1392×932 in both palettes, compared against `assets/screenshots/chat-light.webp` / `chat-dark.webp`.
- `npm run check` plus `npm run check:port` if the port script is extended to the conversation files.

## 7. Implementation status (2026-11-03)

Scope chosen: **A for the transcript, C for the pane**.

### 7.1 The reference does not translate literally

The reference is authored against DSH `0.2.0-rc.2` on macOS and carries prefix tables in
`compat/host-builds.ts`, because the host's CSS-module prefixes are per-build hashes:
`ST7X_W_body` (authored) is `an3WzG_body` on the Windows build, `gKv1-q_root` is `xMeOpW_root`,
`IzP3Va_userRow` is `LOmM4q_userRow`. On the local `0.2.1-rc.5` Windows build none of the authored
prefixes exist, so a byte-for-byte port would have produced dead rules.

This repo's port therefore keeps the authored selectors in the stylesheet and rewrites their
prefixes at mount time:

- `compat/host-prefixes.ts` holds the reference's Windows and macOS tables (verified against the
  local build: 13/13 sampled prefixes match the local `asar`), `aliasHostClasses(text, build)` and
  `hostPrefixBuild(document)`.
- `compat/host-dom.ts` keeps its selector table in authored spelling and aliases it per build, so
  every adapter resolves the same nodes the stylesheet addresses.
- `features/conversation/mount.ts` writes `aliasHostClasses(conversationCss, hostPrefixBuild(document))`
  into one `<style data-dsc-conversation-style>`. An unrecognised build keeps the authored spelling
  and the token-only surface stays intact.

Two classes are deliberately *not* aliased because they are identical across builds:
`_markdown_1ypvv_5` (with `_fileMention_1ypvv_85`, `_linkIcon_1ypvv_94`).

### 7.2 What was ported

| File | Bytes | Notes |
| --- | --- | --- |
| `features/conversation/conversation.css` | 35,347 | transcript half only; header chrome and the reply-signature rules omitted (see 7.4) |
| `compat/conversation-stream.ts` | 8,126 | `::highlight()` streaming fade |
| `compat/changed-files.ts` | 8,414 | changed-files footer and tiles |
| `compat/running-status.ts` | 4,827 | Claude star, phase labels (installed off) |
| `compat/conversation-fade.ts` | 7,720 | edge fade, composer inset |
| `compat/conversation-fade.ts` | 7,720 | edge fade, composer inset |
| `compat/frame.ts` | 2,100 | rAF scheduler |

`features/conversation/mount.ts` mounts the sheet and the five adapters; the retired
`conversation-body` feature (322 lines of hand-written CSS) is gone, and its feature toggle
`conversation-body` became `conversation` ("Conversation" / "聊天页").

`scripts/port-conversation.mjs` + `scripts/lib/conversation-port.mjs` re-derive all six files
from the reference clone, and `scripts/check-conversation-port.mjs` fails the build if a ported file
drifts: 6/6 files match today (wired into `npm run check:port`).

### 7.3 The pane's rendered Markdown (this repo's extension)

The reference styles the pane's chrome only. `features/right-panel/document-markdown.css`
re-scopes the transcript's prose block (`conversation.css` 288–632) onto
`[data-document-markdown] [class*="_markdown"]`, so a document in the pane reads with the reply's
scale: 14px/20px body, 19/16/15 headings with `8px 0 6px` margins, `10px` paragraph rhythm, the
inline-code chip with its border, the row-reverse code card, the table card, the 4px blockquote
rule, the same link ink. Two comments from the transcript block were rewritten where their
reasoning was transcript-specific (the table bleed, the compact variant). File top comment records
that this is our addition, not the reference's.

### 7.4 Deliberate omissions

- **Header chrome** (`conversation.css` 219–561 in the reference, plus the `.ST7X_W_root`
  container rule that only served its container queries): this repo keeps its own
  `conversation-header` feature, and the reference's block depends on the `header-actions/`
  adapters that were not ported.
- **The reply signature** (`compat/reply-signature.ts`, the mark rules at `conversation.css`
  53–78 and both mask artworks): a reply ends with the host's own turn tail. The reference's
  mark is its author's Claude starburst (or DSH's whale-tail outline); this repo ships neither,
  so the adapter, the rules and the starburst art are cut instead of being mounted off.
- **`process-expanded.css`**: this repo's `conversation-process` feature implements the same intent
  through the host's process port, so the reference's click-the-button adapter is not needed.

### 7.5 Verification

- `npm run check` → typecheck clean, architecture checks pass, both port checks match, 99 tests pass; client bundle 459,233 bytes (441,454 before the pane sheet).
- `tests/conversation.test.ts` (5 cases): prefix rewriting under a Windows host build plus the authored fallback and teardown; the declarations the reference depends on (code card, inline chip, headings, paragraph rhythm, blockquote rule); the running seat staying the host's own (no star, no phase label, the host text untouched); a finished reply ending with the host turn tail and no mark rules in the sheet; the settings toggle.
- `tests/right-panel.test.ts` (7 cases) gained the pane-Markdown case: the third sheet mounts, is scoped to `[data-document-markdown]`, keeps the reply leading and the row-reverse card, and contains no `.gKv1-q_root`.
- Host-faithful Chromium fixture (`.scratch/dsh-deepclaude-v1/transcript-fixture.html`, built bundle against the real `data-*` hooks plus the aliased host wrapper classes) in both palettes: `.scratch/shots/transcript-light.png` and `transcript-dark.png`. The screenshot confirms the heading scale and margins, the 20px leading, the inline-code chip, the horizontal code card with `Copy` on the right and no language label, the table card, the 4px blockquote rule, the underlined link with its icon hidden, the task list, the host's running line left as-is, and a reply tail with no mark. The same fixture renders the pane's `[data-document-markdown]` with the same prose values.
- A `#debug` read-back in the fixture reports the mounted sheet (39,227 bytes, aliased `an3WzG_root` / `xMeOpW_root`, no authored prefix) and the computed values, so the screenshot is sanity-checked against numbers.

### 7.6 Still open

- No real-window screenshot yet: the fixture carries the host's wrapper classes and `data-*` hooks but not the host's own stylesheet, so the column width and the space around the transcript are the fixture's, not the host's.
- The transcript's `::highlight()` streaming fade needs the browser's CSS Custom Highlight API; jsdom has no `CSS.highlights`, so the harness exercises the adapter's bail-out path and the fixture does not stream.
- The changed-files card is not in the fixture: its host header markup cannot be faked faithfully, so tile layout and the footer's hover preview still need the live host.


### 7.7 Running indicator: host-native (deliberate departure)

The reference defaults `runningStyle` to `claude` and replaces the host's indicator with the star, its phase label and the elapsed time. This repo keeps the host's own indicator instead: `DEFAULT_RUNNING_STYLE` in `src/client/contracts/conversation-style.ts` is `whale`, which makes `mountRunningStatus` return an empty disposer, so `[data-chat-running]` keeps its host spinner, label and duration and no `data-dsc-running-style` attribute is ever written. The adapter and its CSS stay in the port untouched (`npm run check:port` still reports the file identical) so the star variant can be switched on by passing `'claude'`, and `tests/conversation.test.ts` pins the shipped behaviour: the seat is left alone.

The reply signature (`replySignatureStyle`) is not shipped at all. The reference offers `whale` (DSH's whale-tail outline), `claude` (its author's starburst) and `none`; this repo takes the last option structurally rather than by configuration: `compat/reply-signature.ts`, the mark rules and both mask artworks are cut from the port, and `ReplySignatureStyle` no longer exists in `src/client/contracts/conversation-style.ts`. A finished reply therefore ends with the host's own turn tail, and `tests/conversation.test.ts` pins both the absence of the mark and the absence of its rules in the mounted sheet.