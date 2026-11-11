---
status: accepted
---

# Preview Files tree: a narrower floor, and a pull past it closes it

DSH 0.2.2 clamps a preview navigator's width with `navigatorGeometry`: on a wide row the tree has a 180 px floor, and once a drag reaches it, further leftward pointer travel changes nothing. The document stays at its own width and the divider becomes a dead end that the user cannot see. The reference stops there. The theme's older two-card layout already turns the same dead end into a collapse ([ADR 0008](0008-files-tree-collapse-at-seam.md)), but that path is not installed in host navigator mode.

## Decision

`preview-tree-side.ts` keeps forwarding the leading-edge drag to the host while the requested width is at or above the host's published floor. Below that point it stops the move before the host's resize handler sees it and writes `--dsc-preview-tree-width` on the navigator instead. The CSS width becomes `var(--dsc-preview-tree-width, var(--files-navigator-width))`, so the tree can continue down to a 120 px theme floor without pretending the host's own width store moved below 180 px. The override is keyed by pane and reapplied when React remounts the navigator, so reopening and later drags continue from the last narrow width.

When the intended width is 2 px below the 120 px theme floor, the adapter releases the pointer capture, marks the panel with `data-dsc-preview-tree-motion="closing"`, and delays the host toggle until the cover transition finishes. Theme teardown removes the override and hands the painted width back to the host.

The closing motion is 280 ms of width and opacity on the host navigator. Because the navigator is a flex sibling, its shrinking width carries the document's leading edge with it; the content grows into the tree rather than replacing it in one frame. The host toggle then commits the same closed state the mark already uses. Reopening is the reverse: the panel carries `data-dsc-preview-tree-motion="opening"` across the toggle, and the newly mounted navigator grows from zero to the theme or host width. Reduced motion removes both transitions and presses the toggle immediately.

The host still owns the open state and every width at or above its floor. The theme owns only the visual narrow band below that floor; the host's stored preference remains at its last legal value, and the theme override supplies the narrower paint for the current session. Above the host floor, pointer and keyboard behaviour is unchanged.

Once the tree is closed over a preview, clicking anywhere on the top Files tab is a reopen control, not only the yellow mark inside it. The adapter keeps the preview active, forwards that click to the native toggle, and runs the opening motion; when the tree is already open, the tab keeps its normal host behavior of switching to the Files page.

While the theme override is active, the separator's arrow keys move it by 20 px, `Home` goes to the 120 px theme floor and `End` goes to the host maximum. The keyboard never triggers the cover by itself: it stops at the floor, while only a pointer pull past that floor carries the closing intent.

## Consequences

- The visible minimum falls from the host's 180 px floor to 120 px; a drag continues through that narrow band instead of stopping at the host wall, and 2 px of further pull starts the cover.
- The change adds no theme-owned open flag. `closedByReader` only stops the adapter's automatic first-open behavior from undoing the drag; the native toggle remains authoritative and can reopen immediately.
- The host width preference survives the close. The Files tab or mark reopens at the theme width if the reader last held one below the host floor, otherwise at the host's own width.
- The cover and reveal take 280 ms; the tab click is intercepted only while the preview's tree is closed, so ordinary Files-page navigation and the tab's close button keep their host behavior.
- If a future host omits `aria-valuemin` or `aria-valuenow`, the adapter leaves resize behavior untouched and the drag stops at the host floor.
- The narrow preference is a theme paint, not host state: it survives remounts while the theme is active, but a full host reload returns to the host's stored floor.
- This applies only to the host's preview navigator. Older hosts keep the ADR 0008 seam and hidden-state path; the Files page's own toggle remains outside both.

Considered options: changing the host package's `navigatorGeometry` minimum (rejected: this package is a theme layer and must survive host updates); forwarding widths below 180 px to the host (rejected: its store clamps them, so the visual width would snap back on the next render); a CSS-only narrower width (rejected: it still needs the pointer to leave the host's clamp); collapsing at the host floor (rejected: it preserves the wall the reader asked to remove); a JavaScript width animation (rejected: the same host node already has a CSS width, and a keyframed transition leaves one owner for the paint).
