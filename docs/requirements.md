# Requirements — v1 (implemented)

Status: implemented and verified by the v1 ticket series; see [release notes](release-notes.md). Scope and boundaries were originally defined in [Boundary, ownership, and requirements clarifications](archive/architecture-package/issues/12-boundary-requirements-clarifications.md) (frozen); component-level details were refined by tickets 04–08. This is an engineering requirements spec, not a product PRD.

Retired after v1 (2026-11-13): the optional bottom-workbench skin, the conversation scroll pill, the density control, and sidebar status grouping were removed. The plugin-owned bottom workbench and the host scrollbar stay native.

Related decisions: [React-first hybrid](adr/0001-react-first-hybrid.md), [host/plugin boundary](adr/0002-host-plugin-boundary.md), [host build compatibility](adr/0003-host-build-compatibility.md), [scope and fallback policy](adr/0004-scope-and-fallback-policy.md), [DeepSeek token contract](adr/0005-deepseek-token-contract.md), [usage card host fold](adr/0007-token-heatmap-host-fold.md). The archived architecture package records the original implementation-facing synthesis: [spec.md](archive/architecture-package/spec.md).

## 1. Purpose

Build `dsh-deepclaude`, a DeepSeek-branded DSH Desktop theme plugin that adds a Claude-Code-style workbench layer without replacing host UI or breaking third-party plugins. The first implementation slice ("v1 实现") covers the left sidebar, conversation, composer core, and right workbench. This document defines what v1 must do; the architecture package also includes architecture, design-system, compatibility, roadmap, and interface-skeleton documents.

## 2. Scope layers

- **架构包** — the completed planning deliverable: requirements, architecture, design system, compatibility contract, roadmap, and the `src/` interface skeleton.
- **v1 实现** — the implemented workbench slice described here and recorded in the [release notes](release-notes.md).

The `v1?` column in [ownership-matrix.md](ownership-matrix.md) refers to the implementation layer.

## 3. Goals and non-goals

### Goals

- Preserve the host's behavior, data, and third-party plugin contracts while adding a coherent DeepSeek-branded visual layer.
- Use host slots and services first; use DOM compat only where no public surface exists.
- Make the workbench feel like one product: sidebar, conversation, composer, and right workbench share tokens, typography, motion, and keyboard behavior.
- Keep the theme survivable across host upgrades through a supported-build table, probes, and graceful degradation.
- Give implementers a decision-complete spec: every v1 surface has an owner, data source, fallback, and acceptance criterion.

### Non-goals

- Brand skin switching between Claude and DeepSeek.
- Home layout, statistics panels beyond the blank session's usage card (books, model or hour breakdowns), or greetings.
- A full custom settings center.
- A custom Markdown/message renderer.
- A custom file-tree, terminal, or browser engine.
- Deep DOM theming of third-party plugins.
- DSH Web support.
- Business implementation beyond the interface skeleton in this effort.

## 4. Personas and jobs

- **DSH power user** — works in long coding sessions; switches sessions, searches history, reads Markdown/code/tables, reviews process and tool calls, and needs a fast composer.
- **Plugin-heavy user** — has `dsh-better-sidebar`, `dsh-context`, `dshmarket`, task/skill plugins, and expects them to keep working.
- **Maintainer / coding agent** — implements the spec and needs explicit boundaries, fallbacks, and quality gates.

## 5. v1 surfaces and user stories

### 5.1 Left sidebar

- As a user, I can see and switch sessions, use search, and edit which panels appear.
- As a user, I can use the sidebar without losing host session actions, context menus, or plugin entries.

Acceptance criteria:

- Given the sidebar is visible, when I use session rows and menus, host behavior and ordering remain intact.
- Given search is opened, when I type and use arrow/Enter/Esc, results filter and open without writing session state; when host search is unavailable, the theme falls back to the host entry.
- Given I edit sidebar panels, when I save, the choice persists and can be reversed.
- Given a third-party panel row is present, when the sidebar renders, it appears in host order without hardcoded panel lists.
- Given the sidebar foot is expanded, when the account row renders, it stays a flat, opaque, dual-theme bar on `--dsc-sidebar` with a 1px top hairline: the host avatar, name and account menu stay in place (keeping feedback and sign-out safely inside the host menu), an optional 11px contact subline appears only when distinct from a non-empty host label, and Remote, the optional desktop updater, the sun/moon theme toggle and the settings gear sit inline as uniform 28px icon buttons; the theme toggle shows a sun on the resolved light palette and a moon on dark, writes only through the host theme service, and follows its `theme/change` state; a collapsed Windows rail keeps the host's decision to hide the foot.

### 5.2 Conversation

- As a user, I can read Markdown, code, tables, streaming responses, process rows, tool calls, and plan/task notices with DeepSeek styling.
- As a user, I can use the conversation header and view tabs without losing host navigation.
- As a user, a finished reply closes the same way every time: a clock and a token count that stay hidden until I hover the turn, the host's own changed-files summary, and a usage panel behind the clock — and no decorative mark of the theme's own after the text.
- As a user, a finished turn keeps its work folded behind one counted line; a running turn, a round without an answer, and the host's detailed tier stay open.
- As a user, an assistant reply is the page: no message-level card, border, or background wraps it; an open work-step group uses a subtle local card with hairline row separators while intermediate turn-process notes stay quiet and unframed.
- As a user, a thinking row shows its detail while the model reasons and folds it when the row settles; if I open or close that row in the current state, my choice wins until the state changes.
- As a user, while a reply runs, I keep the host's own status indicator: the theme neither replaces its spinner nor adds a phase label of its own.
- As a user, the running line names what the model is actually doing — the file a read, edit or write call works on, the description a command declares, or the clause the model's reasoning is on — and a turn that sits open with nothing to report for ten seconds says 暂未响应.
- As a user, a running tool call opens its row on the command it is executing and the row closes itself when the call settles; if I open or close that row in the current phase, my choice wins.

Acceptance criteria:

- Given a message contains Markdown/code/tables, when rendered, the host owns the structure and the data; the theme styles it and appends presentation-only nodes (a changed-files footer) that carry no message state.
- Given an assistant reply is rendered, when the theme is active, no theme rule adds a border, radius, background or shadow around the message; the host's canvas shows through. Open step-group bodies, code, table, quote, tool-call and notice surfaces keep their own local edges.
- Given an expanded work-step group, when the group body is open, its body uses a local card border with hairline dividers between rows, and its individual thinking bodies stay flat prose without inner card boxes.
- Given a thinking row is running, when the adapter mounts, it presses the host's own disclosure once to open the detail; when `data-state` leaves `running` for a recognized settled state, it presses once to close it. An unrecognized host state rests without opening or closing. Only an explicit click on the disclosure or Enter/Space counts as the reader's choice; selecting body text or pressing another key does not. The choice wins until the shared phase changes, composition pauses the press, and teardown restores only the rows this adapter moved.
- Given the host publishes an open turn on its chat target, when its reading names turn N, only a running row whose `data-chat-turn` parses to N takes that reading; a row with no turn anchor takes it, and a reading about another turn leaves the row to the transcript's own streaming signal. A started read/edit/write call names its file, a command call its declared description, and a call with neither keeps the generic tool words; the first word stands for a second while the host's per-call wording changes under it, while the streaming rename lands at once.
- Given the open turn has produced no reasoning, reply or call for ten seconds, when the line draws, the row carries `data-dsc-running-waiting` and the sheet paints 暂未响应 / `No response yet`; the badge goes as soon as any activity appears, and the plain wait keeps the fish's own words rather than the host's.
- Given a tool row reports `data-state` `preparing`/`running` or `data-cordis-status="client-pending"`, when the adapter mounts or the phase changes, it presses the host's own disclosure once to open it and once to close it on a settled phase. `[data-variant="think"]` rows, hidden rows and disabled controls are left alone; only a click on the disclosure or Enter/Space counts as the reader's choice; composition pauses the press, and teardown restores only the rows this adapter moved.
- Given the 「折叠工作步骤」 toggle is off, when the feature is unmounted, the host's original thinking card and group disclosure return.
- Given the theme appends those nodes, when the host re-renders the turn, they either move to their seat or are removed; nothing the theme adds is read back as content.
- Given a reply's prose is rendered, when I compare it with the reference, the paragraph rhythm, heading sizes and margins, inline-code chip, fenced-code card, table card, blockquote rule and link ink follow the reference values, including the code card's horizontal caption.
- Given a turn finishes, when I look at it at rest, the clock stays dim and no mark is drawn; when I hover the turn, the clock, the changed-files summary and the usage button become reachable.
- Given a reply is streaming, when new text arrives, the freshly appended characters fade in and the host remains the only scroll owner.
- Given the host build renames its CSS modules, when the transcript styles mount, the class prefixes are rewritten for the detected build (Windows, macOS, or the authored build) instead of leaving dead selectors.
- Given a reply root is first seen after mount with text already rendered, when it becomes visible, the whole answer is seeded rather than replayed as one fade. A later append extends that root's active fade; a host-replaced node starts from its own text. A document-wide stream in another turn cannot relabel the running row.
- Given a process group carries `data-chat-turn`, when it settles, only an outside answer row with the same turn key can answer it; document order is not consulted. A grouped turn without a key keeps the older following-row fallback.
- Given two conversation scrollers are mounted, when I scroll one, only that scroller's progress pill and timeout change. Removing one scroller disposes its pill without disturbing the other.
- Given a reply's nodes are rearranged by the host, when the adapters re-sync, every theme-added node is either moved to its seat or removed; no adapter writes host data.
- Given an answer streams, when text arrives, the host owns follow/scroll; the theme does not introduce a second scroll owner.
- Given the column's width is moving — a right-panel drag, a sidebar toggle, a window resize — when the host rewrites it, the transcript keeps every row at the height it had at the last settled width instead of rewrapping the whole transcript per frame. A row is skipped only after a real layout at the current width, with that height kept as its intrinsic size; after the width stands still for 140 ms every mark comes off, the rows lay out once at the new width, and the marks go back. A user row, the round's answer row, a row under `hidden`, a group the host marked hidden and a row still streaming stay laid out. The host still owns the width and its thresholds ([ADR 0037](adr/0037-transcript-row-skip.md)).
- Given the header is visible, when I use title/actions/utilities, host actions work; theme additions append to slots, never replace or hide the host's own controls, and a new conversation keeps the header entries on the trailing edge.
- Given the Windows desktop shell shows its caption row, when an active conversation is open, the session title/actions/utilities and view tabs sit in that row between the native menu and window buttons; the host nodes keep their parents and handlers, the header leaves no empty strip below the caption, the sidebar and workbench fills reach the window top, and web/macOS keep their stock header. The view-tab row is measured at the corridor's width, so every view the window can hold is shown and the rest overflow into the host's `...` menu; the title narrows before the strip does. A narrow window returns the pieces to the host header rather than overlapping controls, and turning the header-band feature off restores the stock layout.
- Given a process group or tool call is shown, when I expand/collapse it, host data remains authoritative; the theme only adds chrome.
- Given a turn settles, when the theme closes its process group through the host's own activity button, the closed header counts thoughts, notes, calls and records with only the non-zero figures, and opening the group hands the host's own wording back. A settled round folds even when it ended without an answer — the counted header is the work's sign — and only the host's shimmer keeps a group open (ADR 0037).
- Given reduced motion, when animations would run, they respect the system preference.

### 5.3 Composer

- As a user, I can pick a model, search models, set Effort, choose permissions, see the context ring, attach files, and answer host question cards.
- As a user, I can use the composer without losing host shortcuts or the host's send/stop behavior.
- As a user, on a blank session I see the greeting at the top of the page and the Composer group on the bottom edge, not a block floating in the middle of the viewport.
- As a user, on a blank session I can read the whole-history token distribution, the last 26 weeks of daily use, and the last seven days without opening another page.
- As a user, when I type or attach files on the New Session page and leave for another conversation, coming back offers that text and those attachments again instead of an empty composer.

Acceptance criteria:

- Given a model picker is opened, when I search/select, the host selection updates; when `modelDirectories` is absent, the host picker remains usable. The first level carries the official or account route, configured quick providers and the current model; the second level carries the remaining catalog or the whole catalog while searching. A host re-enumeration keeps the last catalog that named the seat, and a session switch never carries that snapshot over. Closing resets the search and provider folds. The custom order editor exposes the `modelOrderRows` list, and a menu opened by hover does not steal focus while a click on More models does. A third-party model-seat winner makes the theme yield the seat; the external `model-picker` control mounts the same menu against a caller-provided directory.
- Given a model row is shown, when the rate catalog is available, the row may carry the current peak/off-peak/promotion multiplier and countdown. The badge reads `/api/dsh-deepclaude/peakrate`, keeps the shipped or cached catalog on failure, and disappears for models with no matching clock. It does not add cost, balance or billing-ledger UI ([ADR 0032](adr/0032-composer-rate-badges.md)).
- Given Effort is available, when I use keyboard/pointer, the host effort updates; the control has an accessible name and reduced-motion behavior.
- Given DSH publishes the 0.2.2 model-menu options slot, when Agent Teams is available, the custom menu keeps its per-session switch, writes through the host's Agent Teams service, hides the option for subagent sessions, asks before disabling during a used conversation, and shows a failed write without changing the projection state.
- Given a permission card is opened, when I choose a level, risk labels and confirmation remain; when the host service is absent, the host picker remains.
- Given the context ring is shown, when context changes, the reading matches the host `contextPressure`; when no projection exists, the ring hides.
- Given attachments exist, when I view the composer, host attachment handling remains; the theme only styles the rail.
- Given a host question card appears, when I answer, the host card and plan-review actions work; the theme does not render a second card.
- Given cost/balance UI is absent, when I use the composer, no theme-owned cost or balance component appears.
- Given a blank session, when the page renders, the hero block takes the free height of the scroll body, the greeting keeps the top and the workspace row plus the Composer sit on the bottom edge; an active session is unchanged.
- Given a blank session, when the workspace row renders above the Composer, its box is the Composer card's box: the leading chip's border sits on the input's border, the trailing seats on its right edge, and both boxes stay equal as the window narrows; the hero's own width and insets add no second column.
- Given a host that does not mark `data-phase="hero"`, when the page renders, the host's own centring stays in place and nothing in the theme moves the composer.
- Given a blank session whose host folds usage, when the card mounts under the greeting, it draws two whole-history donuts from the same snapshot: workspace share (top three plus `其他`) and input/output share with cache excluded and reported separately; the header carries the whole-history token total.
- Given the same card, when it draws the last 26 weeks, a quiet day stays at the empty tone, each counted day takes one of four shades against the busiest day in the window, and the footer carries active days, streak and session count.
- Given the same card, when it draws the last seven days, it shows seven bars with a rounded axis, today's pill, and daily-average/peak/active-day readings; a bar reveals its value at the top only on hover or keyboard focus, and a zero day stays a 2px stub.
- Given the same blank session, when the card is seated, its seat is the Composer column: the card starts on the input's leading edge and keeps its reading width there, so the greeting, the card and the input share one column instead of the card adding a second, centred one.
- Given the host published a fold that is still running, when the snapshot arrives with sessions pending, the card marks itself busy and shows `统计中` / `Counting` until the numbers settle.
- Given a stored log's revision changed, a same-revision log shrank, or a cached offset falls outside the file, when the host refolds, it starts from zero and publishes `pending` while recovering. A legacy cache without a size remains readable, but its offset is not trusted across a revision.
- Given a fold recovers from a stale marker, when the card paints, its header shows `已重新统计` / `Recounted` instead of silently presenting the refolded number as an ordinary update.
- Given the host half is absent (no `sessionPersistence` or `connection`, so no route), when the blank session renders, no card and no empty shell appear and the failure is reported once rather than on every poll.
- Given a counted day, when I hover its cell, one tooltip shows that day's date and tokens and flips below the cell on the top row; a day after today takes no tooltip and stays unfilled.
- Given the usage card receives its first snapshot, when it paints, the two donuts sweep from 12 o'clock to their full share, the seven bars grow from the baseline in reading order, and the 26-week grid fades in by week; the settled card keeps the same numbers, later polls update them without replaying, a waiting card plays nothing, and `prefers-reduced-motion: reduce` shows the settled card.
- Given that first snapshot, when the card paints, every visible reading counts up from zero to its settled value: both donut centers and their key rows, the whole-history total and the subtitle beside it, the cache note, the heat footer's active/streak/session readings, and the seven-day total with its average, peak and active-day readings. The count-up shares the shape reveal's timing, settles on exactly the static card's text, later polls snap to new values without replaying, a waiting card keeps its placeholders, and `prefers-reduced-motion: reduce` shows the settled readings.
- Given a New Session page with a remembered snapshot, when it comes back under the same session, the chip offers the draft and the host's own composer still owns typing and submission; nothing restores on its own.
- Given the page comes back under a different blank session (another workspace or a recreated blank), when the composer is empty, the chip offers the most recent snapshot from the last seven days with its age; choosing it replays the text and files through the composer's own input surfaces, and dismissing it leaves that snapshot for its own page.
- Given the chip's replay cannot land (the editor refuses the synthetic paste and `insertText`, or the file input is disabled), when I choose restore, a copy panel keeps the text and the snapshot is not deleted.
- Given a snapshot older than seven days, more than eight snapshots, more than eight files, more than 64 KiB of text, a file over 10 MiB, or a snapshot over 20 MiB, when the store prunes or clamps, the offer never exceeds those bounds.
- Given the session turns active after the first prompt, when the composer becomes the active page, that session's snapshot is removed; discarding a chip removes only the snapshot it offered; "Remembered drafts → Clear" empties the store.
- Given a session is closed while a pending draft save is in flight, when teardown runs, it waits for that write and never deletes the row it just wrote. A draft that was never written is still removed.
- Given a restore races a session change, when the generation or live session no longer matches, neither text nor files are replayed. The restore offer accepts or declines exactly the stash it displayed; accepting or declining never deletes content the offer did not surface.
- Given the Draft memory toggle is off or the browser has no IndexedDB, when the theme activates, no chip, listener, timer, or snapshot remains.

### 5.4 Right workbench

- As a user, I can use the host right sidebar for files, Git, tasks, terminal, and context.
- As a user, I can open the browser tab only where the host provides it.
- As a user, I see the right panel as one card: host dock tabs on 0.2.2+, the preview's own tree on the leading edge beside an open document, and the theme's pane chrome where the host has no navigator.
- As a user, I can open and hide the preview's file tree from the Files tab's existing yellow mark, without a new control appearing when a file opens.
- As a user, I can tile the panel's panes, drag the seams, maximize a pane, and reach its menus, without the theme opening a tab on my behalf.
- As a user, I can make the host right panel fullscreen without the conversation or Composer showing through it.
- As a user, I can read a tree row's whole name and the folder it sits in without opening the file, by resting on the row.
- As a user, I can right-click a tree row to copy its path in the form I need, reveal it in the file manager, or open it in its default app.

Acceptance criteria:

- Given the host right sidebar is present, when I open Files/Git/Tasks/Terminal/Context, host DockKit behavior remains; the theme applies CSS/tokens and, where the host has no Files navigator, the pane geometry of [ADR 0006](adr/0006-right-panel-geometry-layer.md). It registers no tabs.
- Given a theme-owned pane was docked by a host/theme mode change, when I open it again in the same mount, it can enter opening, open, floating, docked and closing states repeatedly; no "already asked" ledger can strand it.
- Given a file is open in the Better Sidebar editor, when I read it, the panel card, path header, tree and Markdown/code surface stay host-native and the theme styles the card, strip and pane chrome around them; opening, editing, saving, splitting, reloading and closing remain host-owned.
- Given the Files page is narrower than the tree, when I collapse the tree with the page toggle, the document takes the full pane width; the theme owns that page's toggle, filter, tree guide hairlines and takeover motion, not the tree's layout. A preview's own navigator is outside this scope.
- Given two panes are open in the right panel, when I drag a seam, both panes stay above the 15% floor and the host keeps the split; the theme writes rectangles and never opens or closes a tab.
- Given an older host without a preview navigator, when the Files tree shares a theme-owned card with a document and I drag their seam toward the tree, the tree narrows to the floor the geometry model already enforces — 140 px or 40% of the card, whichever is smaller — and one more pull past that wall collapses it: the document takes the whole card and the seam leaves with the tree, so no dead handle remains. The collapse is the tree's own hidden state, the one the pane toggle and the column's Files control already drive, so the tree reopens at the width the drag last held and nothing new is remembered. This is this repo's own extension ([ADR 0008](adr/0008-files-tree-collapse-at-seam.md)); the reference stops the drag at the floor.
- Given an older host without a preview navigator, when the theme-owned Files tree has just collapsed or reopened, the tree's strip and the document's left offset travel to their new widths over 200 ms instead of switching in one frame: the strip narrows while the document's edge follows it, so no gap opens, and a reopening reveals the tree through a widening strip. The pane layer marks the surface for the length of that one transition and for nothing else, so a seam drag or a panel resize still moves the boxes frame for frame, and the motion is off entirely under a reduced-motion preference. This is this repo's own extension ([ADR 0009](adr/0009-files-tree-takeover-motion.md)); the reference switches instantly.
- Given a pane is maximized, when I press Escape or click restore, the split returns unchanged.
- Given the host right panel is fullscreen, when it covers the centre, the conversation header and Composer neither paint nor take input behind it; leaving fullscreen restores them with their scroll position intact.
- Given the pane layer has replaced the host strip, when a theme-owned pane is active, that pane exposes a working "收起侧边栏" / "Hide sidebar" control that presses the host's own toggle; the host's hidden 0×0 control is not the only way back. In host Files mode the native strip and its collapse control stay visible and usable.
- Given Files has one or more `files` records and any number of file previews on an older host, when the layer groups the tab set, all of them belong to one theme-owned Files card: a second `files` record cannot become a separate pane, and a preview never becomes an independent card that covers the tree. On 0.2.2+, the host owns this grouping: the theme does not float the Files set, open a Files tab, write the host's tree width or create a Files seam; below the host floor it may paint the ADR 0029 narrow band in a theme variable without writing that host state. The panel reports `data-dsc-files-navigator="host"`, and the presence of a preview navigator is the runtime signal ([ADR 0026](adr/0026-files-navigator-owns-coexistence.md)).
- Given DSH 0.2.2+ opens a file from the Files tab, when the preview appears, the Files tab and the preview remain host dock tabs. When the preview's tree opens, it paints before the document on the leading edge — including where the host's overlay mode would have put it on the trailing edge — and the document keeps the remaining width. Opening another file replaces the preview without removing the tree. The theme's Files-page filter, collapse and row affordances do not run inside the preview navigator ([ADR 0027](adr/0027-preview-tree-leading-edge.md)).
- Given a host preview navigator, when I press the Files tab's yellow mark, the host's own show/hide state changes; the mark exposes the host's current `aria-expanded` state and its localized show/hide name, no preview-only button is added, and the native header control stays in the host's focus/state chain but is not drawn twice.
- Given the preview tree is toggled by click, keyboard, drag or a host remount, all four paths read and write the same per-session tree state. A collapsed tree stays collapsed through a chrome remount, and no later pass re-derives the mode by reading back `hidden` or `aria-expanded`.
- Given I choose a file from the Files page, when its preview mounts, the host navigator opens with it so the tree and document arrive side by side. If I close the tree in that session, the choice persists until I open another file from the Files page or press the yellow mark again.
- Given the preview tree is open, when I drag its divider or press a horizontal arrow key on it, widths at or above the host's 180 px minimum stay host-authoritative and grow or shrink in the direction of the visible leading edge. Carrying the same drag below 180 px continues through a theme-owned visual range down to 120 px; 2 px below that floor runs a 280 ms width/opacity cover, then closes the tree through the host's own toggle, so the document grows into the full card and the opening preference survives. After the cover, clicking anywhere on the top Files tab brings the tree back with the matching 280 ms reveal at the last usable width; reduced motion switches immediately ([ADR 0029](adr/0029-preview-tree-collapse-at-floor.md)).
- Given I drag a seam or the host resizes the panel, when the pointer or the panel moves, the pane layer runs at most one geometry pass per frame — the requests a frame does not need are dropped rather than queued — and a pass costs the same however many tabs are open: the header chips and each pane's chrome are rebuilt only when the inputs they read change, and the queries a pass needs are hoisted out of its loops. Discrete work still repaints in its own task, so no state change waits for a frame. This is this repo's own extension ([ADR 0010](adr/0010-pane-pass-per-frame.md)); the reference runs a synchronous pass per event.
- Given the window shrinks while the right panel is open, when the host rewrites the panel's column width, the pane layer follows that width in the same frame and adds no transition, debounce or second layout decision of its own. The host's 1024 px left-sidebar auto-collapse, 768 px auto-fullscreen and zero-room track are its own thresholds ([ADR 0036](adr/0036-right-panel-resize-follows-the-host.md)); when the track has no room, the panel paints no pane, seam or surface, so no fixed box is left over the centre column. The preview tree's leading-edge layout follows the host's navigator mode (`push`/`overlay`), not the viewport, so a full-screen panel below 768 px keeps the leading tree ([ADR 0027](adr/0027-preview-tree-leading-edge.md)).
- Given the Files pane, when I type in the filter, rows narrow to basename matches with their ancestors kept, a no-match row appears when nothing is left, and clearing restores the tree.
- Given a directory is open in the Files tree, when I read its children, one hairline drops from the directory's disclosure mark through the block of rows that level owns, and each level below adds its own, so nesting reads without counting indents. The line sits inside the host's 18 px step at the chevron's own column, the host's indent, 24 px pitch and row geometry are untouched, and nothing measures the tree in script: a closed, filtered-out or empty level has no height and draws no line. This is this repo's own extension; the reference draws no guides.
- Given a Markdown document is open in a pane — the document pane or the plan tab — when I read it, its prose, fenced-code cards, language rows and tables keep the host's native Markdown presentation, while the host keeps scrolling, selection and the Markdown/source toggle. The theme injects no document typography or code-card override for this surface.
- Given a fenced code block is in a document pane, the plan tab or the reply transcript, when I read its toolbar, the wrap and copy controls keep the host's own glyphs and behavior. The theme's code-card sheet is scoped to `[data-conversation-content]` and adds no button, copied-state or glyph override.
- Given a host whose right-sidebar port exposes no `float`/`dock`, when the panel mounts, the card and strip appear and no pane layer is installed.
- Given the host has no `browser` kind, when I look for Browser, the entry is hidden and external links use the system browser.
- Given a browser toolbar action is waiting, its waiting state comes from the operation attempt that started it, not from the host's `aria-busy`. A newer attempt supersedes an older completion. A missing or refused port shows a visible unavailable overlay and an idle-looking control never swallows the click.
- Given an unknown host build, when the theme loads, token-only + slot UI remains; hash-dependent CSS is disabled with a diagnostic.
- Given a tree row, when I rest the pointer on it for 400 ms, one tooltip shows the row's whole name and the directory above it relative to the workspace (the workspace's own name at the root); it stays inside the viewport, never takes the pointer, and leaves on a pointer move, a press, a scroll, Escape or the row going away. This is this repo's own extension ([ADR 0016](adr/0016-files-tree-row-affordances.md)); the host's row carries no title and the reference draws none.
- Given a tree row, when I right-click it (or press Shift+F10), a menu opens at the pointer with the copy submenu (absolute path, relative path, file name), reveal and open (files only); its copy is Chinese on a zh host and English otherwise, arrow keys and Escape walk it and hand focus back to the row, and a copy or a host call reports its outcome in place. The reveal and open items appear only while the host publishes `remote.session`; a host without it keeps the copies. "Attach as context" is not offered because the host exposes no composer-attach API ([ADR 0016](adr/0016-files-tree-row-affordances.md)).

### 5.5 Settings

- As a user, I can toggle v1 features; accent, radius, font, and density have been removed from the settings page.
- As a user, I can see host light/dark follow the host; DeepSeek-only does not mean a fixed appearance.
- As a user, I can enable the whole plugin from the header switch and scan five feature headings without cards or background panels.

Acceptance criteria:

- Given the theme settings section is open, when I change a setting, it persists and applies without a full reload where the host supports it.
- Given the settings section is open, the header carries one switch for the whole plugin. Five feature headings follow: Sidebar, Conversation, Composer, Workbench, and Data & privacy. Each setting is one row with its label and control; the page does not show per-row descriptions, subgroup headings, module counts, a section rail, integration chips, host-status text, or a density control.
- Given a settings write fails after some fields were written, the port restores every attempted field in reverse order and commits nothing new. The section says the previous value is in effect only in the `rolledBack` state.
- Given a settings rollback cannot restore the host, the transaction enters `diverged`, exposes both host and port snapshots, and the section says it is showing the host state rather than claiming a rollback.
- Given third-party plugins are installed or removed, when the theme loads, their availability is detected internally; the settings page does not show an integration list or a manual integration toggle.

## 6. Functional requirements

- FR1: The theme must not replace host React nodes or move nodes when a slot/port exists. Where the host exposes a port method for a change (right-panel `float`/`dock`, [ADR 0006](adr/0006-right-panel-geometry-layer.md)), the theme calls the port instead of moving nodes.
- FR2: The theme must not register `sidebarRightTabs`, tabs, file viewers, or `urlTarget`. The right panel's `float`/`dock` calls are host-owned geometry, not registration.
- FR3: The theme must publish `data-dsh-deepclaude` and `data-dsc-theme`, and preserve `data-ds-dark-theme` / `color-scheme`.
- FR4: Optional plugins (`dsh-better-sidebar`, `dsh-context`) must be detected with `ctx.get`/capability checks, not top-level `inject`.
- FR5: Every v1 surface in [ownership-matrix.md](ownership-matrix.md) must implement its stated fallback.
- FR6: The composer's context ring must read the host projection; no custom context breakdown, cost or balance UI is added. The model menu may show the peak-rate badge defined by ADR 0032.
- FR7: The theme must support zh/en copy where it owns copy; host copy remains host-owned.
- FR8: Keyboard and ARIA behavior must match the host controls the theme replaces or extends.
- FR9: All observers, timers, listeners, and injected nodes must clean up on unmount.
- FR10: The theme must build as one package whose host half carries only the Node-side capabilities proven necessary — today the usage fold and its snapshot route ([ADR 0007](adr/0007-token-heatmap-host-fold.md)) — plus the minimal Cordis/DSH loader entry.
- FR11: The usage card must draw only numbers the host's own fold published: the client half never reads a session log, never estimates a token count, and never writes usage state.
- FR13: The composer draft memory must persist only its own IndexedDB snapshots and replay them through the composer's own input surfaces (`paste`, the hidden file input's `change`); it must never write host session, composer, or attachment state, never restore without an explicit action, and must remove a snapshot on first-prompt acceptance, discard, clear-all, or teardown. See [ADR 0018](adr/0018-composer-draft-memory.md).

## 7. Non-functional requirements

- NFR1: Client bundle target < 1.5 MB.
- NFR2: No > 50 ms long task on model-menu or Effort open in the reference environment; record measurements and document exceptions.
- NFR3: One MutationObserver per scope; no per-component document-wide observers.
- NFR4: Reduced motion is respected; animations must not be required to understand state.
- NFR5: Light/dark follows the host; contrast must remain readable for text, controls, and focus rings.
- NFR6: Unknown host builds degrade to token-only + slots; no broken layout promises.
- NFR7: The architecture must keep feature boundaries enforceable by a check, not convention alone.

## 8. Compatibility requirements

- **Supported**: `dsh-better-sidebar` 0.28.2, `dsh-context` 0.79.0, `dshmarket` 1.66.44, `billion-context` 0.1.202, `@linxin666/dsh-client-ui-git-graph` 0.4.14, `@linxin666/dsh-client-ui-skill-explorer` 0.4.14, `@linxin666/dsh-client-ui-task-board` 0.4.8, `@michengai/dsh-skills-manager` 1.2.26, `@local/dsh-coding-preset`.
- **Best-effort**: other plugins that use public slots/ports.
- **Unsupported**: custom message renderers, other themes, plugins that replace host DOM or claim single-occupancy slots.
- **Removed**: `dsh-cost-meter` is uninstalled and is not a v1 dependency; no cost/balance fallback is provided. The composer model menu's rate badge is served by this theme's own host route.
- **Host**: Windows DSH `0.2.1-rc.5`, `0.2.2-rc.1`, `0.2.2-rc.2` and `0.2.2-rc.3` = Supported; macOS = Best-effort/unverified; DSH Web = Out of scope.

## 9. Quality gates

Hard gates:

- TypeScript typecheck passes.
- Architecture-boundary check passes.
- No forbidden tab/viewer/`urlTarget` registrations.
- Client bundle < 1.5 MB.
- Agent-browser compatibility smoke passes on the supported matrix.

Targets:

- Model menu/Effort open has no > 50 ms long task; measurements recorded.
- Agent-browser visual checklist passes; no pixel-level regression.
- Keyboard/ARIA checks for theme-owned controls pass.

## 10. Out of scope

See [ownership-matrix.md](ownership-matrix.md) §6. In short: home layout, statistics panels beyond the blank session's usage card (books, model or hour breakdowns), greetings, brand switching, full settings center, custom Markdown/message renderer, custom file/terminal/browser engines, deep third-party DOM theming, DSH Web, and business work beyond the v1 workbench slice. A general pet/assistant character is out of scope.

## 11. Verification limits

- Windows `0.2.1-rc.5`, `0.2.2-rc.1`, `0.2.2-rc.2` and `0.2.2-rc.3` are Supported; macOS remains Best-effort/unverified until its `app.asar` prefix/shell is checked. rc.3 was verified live for the two-level picker, localized descriptions and brand lockups, peak-rate fallback, quick providers, custom-order editor and Agent Teams write/disable confirmation. rc.2 was verified live for the late `modelDirectories` service and the merged model/Effort composer seat.
- Runtime DockKit, 360px layout, simultaneous main/subagent composer mounts, third-party seat yield and external mounting remain host-faithful harness checks rather than live rc.3 UI checks.
- The final browser visual checklist used a host-faithful Chromium fixture. The rc.3 live pass covered the model picker in light/dark themes with the right sidebar open, its search and two-stage Escape behavior, the settings dialogs and the Agent Teams confirmation; the remaining narrow and multi-composer cases stay harness-verified.
- Accessibility coverage is behavioral (roles, names, keyboard paths), not a full WCAG audit.
- The usage card is harness-verified end to end (fold, snapshot, route, seat, poller, ring math, week view, card markup). The built card was rendered from a seeded v2 snapshot in light and dark at the 770px Composer width and at 320–720px to exercise the board and ring breakpoints. The host route was benchmarked against the real 31-log store; the live desktop window was not re-timed after the cache change. The first-snapshot reveal was captured as a paused fixture frame at 240 ms (the headless virtual-time sampler does not expose compositor transform frames); the settled card matches the earlier 770px captures, and the live Desktop window is a manual follow-up. The reading count-up is covered by `tests/usage-reveal.test.ts` with a deterministic frame clock; that paused fixture is static markup, so its readings are settled and the image does not prove the count-up timing.
- The cold fold cost is measured on the real 31-log store at 5.5 s; a warm start answers in 0 ms from a 9.1 KB per-session fold cache, with `FOLD_CONCURRENCY` and a one-minute retry cooldown still bounding a changed-revision refold.
- `dsh-cost-meter` is removed; no cost/balance fallback exists. The model menu's own peak-rate badge is the sole peak-UI exception.
