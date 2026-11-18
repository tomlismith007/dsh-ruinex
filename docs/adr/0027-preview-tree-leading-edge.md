---
status: accepted
---

# Preview Files tree: leading-edge paint, Files-tab switch, host-owned state

DSH 0.2.2 draws a file preview's navigator after the document. Above 400 px of pane width it is an overlay pinned to the trailing edge; between 400 and 560 px the host chooses `overlay`, so the tree covers the right side of the document even though the rest of the workbench reads leading-edge first. The reference instead keeps the tree beside the document. The Files tab also already carries a yellow file mark in both the tree page and the preview, so a second tree button appearing only after a file opens reads as an unnecessary mode change.

## Decision

In host navigator mode the theme paints the open preview tree on the leading edge without moving its React node. From 768 px viewport width upward, both the host's `push` and `overlay` boxes take `order: -1`, become relative/in-flow, and exchange their leading border and separator side for a trailing hairline. A narrow `fill` navigator keeps the host's whole-content layout.

The host's native toggle remains the owner of the open state. The Files tab's existing mark is the only tree control: when a preview is active, `preview-tree-side.ts` marks that icon and forwards a click to the native toggle. No new button is inserted, so opening a file does not make a control appear. The native header toggle stays in the document for focus/state lifetime but is hidden visually so it is not drawn twice. The Files mark mirrors the host's expanded state and localized show/hide label.

The first preview in a pane opens its navigator by itself, after React has mounted the native toggle. This makes the common action — choose a file from the Files page — arrive as tree plus document rather than a full-width document replacing the tree. Closing the tree from the Files mark or Escape records that session's choice and keeps it closed; choosing another file from the Files page clears that choice, so the tree opens with the new preview. The theme does not create a second open-state store.

The host also remains the width and keyboard owner. Because its separator and arrow-key handlers were written for a trailing tree (`width + origin - clientX`), the adapter mirrors horizontal pointer movement and the two horizontal arrow keys around the leading edge. Escape still closes the tree through the host; after that commit, focus returns to the leading button rather than the visually hidden source.

The host's 180 px floor is not the visual end of the tree: below it, the adapter continues the same drag with a theme-owned width down to 120 px, then plays the cover transition when the leading edge is carried 2 px below that floor and presses the native toggle, so the document takes the card ([ADR 0029](0029-preview-tree-collapse-at-floor.md)).

The theme still does not float the Files tab set, call `openTab('files')`, adopt `[data-files-navigator]` as the Files page, or add the page filter/landing state to the preview navigator. Those are the boundaries of [ADR 0026](0026-files-navigator-owns-coexistence.md); this decision changes presentation only.

## Consequences

- The right panel reads tree first in the same way as the reference, including at 400–560 px where the host would otherwise overlay the tree on the trailing side.
- Opening a file keeps the Files tab's mark in place as the tree switch; no theme button appears only in preview mode. One mutation observer re-marks the tab after React replaces it.
- A preview opens its tree once after mount unless the reader closed it in this session. The host still owns the actual open state and the width.
- A leftward pull below the host floor continues into the theme's 120 px band; only 2 px below that theme floor closes the tree through the native toggle. After it closes, the whole Files tab is also a reopen control, not only its yellow mark.
- The tree's `push`/`overlay` state still comes from the host. Its overlay layout becomes in-flow visually, while `fill` stays native.
- The adapter depends on `data-files-navigator`, `data-files-navigator-toggle`, `data-files-navigator-resize`, `data-textpreview-content`, the Files tab mark and the DockKit tab hooks, not host class hashes. A host that renames them degrades to the native tree; it does not lose file-open or resize behavior.
- If a future host draws the navigator on the leading edge itself, the CSS still paints the same box and the adapter's mirror becomes redundant; removing the adapter and its sheet restores the host behavior.

Considered options: a new plugin button in the strip (rejected: it appears abruptly when a preview replaces the Files page, and duplicates a mark the tab already owns); reparenting the navigator into the strip or leading edge (rejected: it is a React-owned node and its host handlers assume their current owner); a second toggle with its own store (rejected: two owners for one open state); CSS-only placement while leaving the host toggle in the document header (rejected: it does not make the persistent Files mark the switch); changing the host package (rejected: this package is a theme layer and must survive host updates).

## Amendment (2026-11-17)

The 768 px viewport gate is gone. It was written for a host that kept the panel
in its grid at every window size, but DSH 0.2.2 auto-fullscreens the right panel
below 768 px: the pane is then ~100vw while the viewport is narrow, and the
media query dropped the full-screen card back to the host's small-pane layout in
the same frame the host expanded it. Measured in
`docs/evidence/fixtures/right-panel-resize.html` at a 760 px window, the
navigator computed `order: 0; position: static; width: 744px` before the change
and `order: -1; position: relative; width: 240px` after it.

The condition is now the host's own navigator mode: the `push`/`overlay` boxes
take the leading edge wherever they are drawn, and `fill` keeps the host's
whole-content layout. The host already chooses the mode by pane width, and the
mode is what the rules were really about ([ADR 0036](0036-right-panel-resize-follows-the-host.md)).
