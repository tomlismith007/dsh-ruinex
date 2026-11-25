---
status: accepted
---

# The host owns the panel's width, and the theme adds no second flip

Shrinking the window with the right panel open made the panel flash: the card
and its panes changed width several times inside a short drag, and on Windows
the sequence repeated the same shapes. The host's column math was read from the
shipped `app.asar` (AppFrame and SidebarRight modules), then reproduced in
`docs/evidence/fixtures/right-panel-resize.html` and measured in Chromium.

## What the host does

```js
function computeColumns(viewport, sidebar, rightbar, collapsedWidth = 56, centeredSidebar = false) {
  const s = sidebar === 0 ? collapsedWidth : centeredSidebar ? viewport / 2 : clampWidth(sidebar, 264, 420);
  const available = viewport - s - 400;
  const r = rightbar === 0 || available < 300 ? 0
          : Math.min(available, clampWidth(rightbar, 300, viewport * 0.7));
  return { sidebar: s, center: Math.max(0, viewport - s - r), rightbar: r };
}
```

- **1024 px**: crossing it resets `narrowExpanded`, so an expanded left sidebar
  auto-collapses and the right track gains its 280 px. The panel jumps in one
  frame and is not animated (the host only animates a track toggle, and a
  viewport change clears that state).
- **768 px**: `autoFullscreen = viewportWidth < 768` turns the panel into a
  `100vw` overlay and stops reserving its track.
- **`available < 300`**: the host gives the right track up entirely; the panel
  stays open (`data-sidebar-right-open`), but its width is 0.
- There is no hysteresis on any of them. At a boundary, 1 px of window travel
  changes the layout, and the width is a pure function of the window.

## What the theme was adding

Measured in the fixture (host column math reproduced; 1140 → 700 px window):

| window | panel | surface | Files card |
| --- | --- | --- | --- |
| 1140 | 460 | 444 | split, tree 177.6 |
| 1116 | 436 | 420 | split, tree 168 |
| 1114 | 434 | 418 | **compact**, tree 418 |
| 1024 | 344 | 328 | compact, tree 328 |
| 1023 | 576 | 560 | **split**, tree 224 (left sidebar collapses, +232 px) |
| 900 | 500 | 484 | split, tree 193.6 |
| 800 | 400 | 384 | **compact**, tree 384 |
| 768 | 368 | 352 | compact |
| 767 | 767 | 751 | **fullscreen**, split, tree 300.4 |

The 420 px compact rule (ADR 0008) is the theme's only width-driven layout
decision, and it is correct at each width: the card really is 418 or 560 px
wide. The extra flips between 1114 and 767 come from the host's jumps, not
from a theme oscillation: every step settled in one pass, every pane stayed
inside the card, and no step wrote `data-dsc-pane-motion`.

Two things were the theme's own, though:

- `right-panel.css` and `files-header.css` gated the preview navigator's
  leading-edge layout on `@media (width >= 768px)`. The host auto-fullscreens
  the panel below 768, so that pane is ~100vw while the viewport is narrow;
  the viewport gate dropped the full-screen card back to the host's small-pane
  layout in the same frame the host expanded it. Measured at a 760 px window:
  the navigator computed `order: 0; position: static; width: 744px` before the
  change, and `order: -1; position: relative; width: 240px` after it.
- `right-panes.ts` returned early when the surface had no area and left its
  fixed panes at the last rectangle. Because a pane is `position: fixed`, it
  escaped the card and kept painting over the centre column. The card's 8 px
  inset keeps a zero-width panel's border box at 16 px, so the panel's own box
  survives the host giving the track up; the invisible inset is not the paint —
  the 0-width surface's hairline and shadow were.

## Decision

> Amended by [ADR 0037](0037-transcript-row-skip.md): the transcript's 140 ms
> width settle decides when its own rows are re-measured, not the panel's
> width. The host still owns the width, its thresholds and its jumps; the theme
> adds no panel transition, hysteresis or second layout decision.

1. **The host owns the width and its thresholds.** The theme never animates,
   clamps or debounces the panel width. A host jump is drawn as one host frame;
   the theme's job is to move the same boxes in that frame (ADR 0010, ADR 0011).
2. **No room means no theme layer.** When the surface has no area,
   `right-panes.ts` marks the panel `data-dsc-panes-empty`; the sheet hides the
   panes, the seams and the surface until the host gives the track room again.
   The mark is removed in the pass that writes the new geometry, so nothing is
   left stale. The 8 px inset stays in place: it is not part of the width the
   host writes, and restoring it inside a pass that has already measured the
   surface would make that pass lay out against a stale width.
3. **Layout follows the host's mode, not the viewport.** The preview tree's
   leading-edge rules key on the host's `data-files-navigator-mode` (`push` /
   `overlay`); `fill` keeps the host's whole-content layout. The host already
   chooses that mode by pane width, including in the fullscreen state, so the
   theme does not need — or want — a second threshold of its own at 768 px.
4. **No resize transition.** `data-dsc-pane-motion` remains the tree-state
   flip's signal only. A resize writes no motion mark (pinned by
   `tests/right-panel.test.ts`); the 200 ms takeover can therefore never run
   under a width the host is still changing.

## Consequences

- A shrink still shows the host's 1024 and 768 jumps, because they belong to
  the host's column model. The theme no longer adds a layout flip at the same
  instant as the fullscreen jump, and the compact rule is the only theme flip
  left, at the width where the card genuinely crosses 420 px.
- A zero-width panel paints nothing: no pane, no seam, no surface hairline.
- At a boundary the host can still alternate by 1 px of window travel (its
  `narrowExpanded` reset has no hysteresis). That is upstream; the theme
  follows whichever width the host writes.
- The fixture is the regression harness: `docs/evidence/fixtures/right-panel-resize.html`
  reproduces the host's column math, the 1024 collapse, the 768 fullscreen and
  the zero-room case, and records one snapshot per width step.
