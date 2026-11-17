---
status: accepted
---

# The Windows conversation header rises into the caption row

The Windows desktop frame reserves a 40px caption row above every column. The
v1 theme only continued the sidebar divider through that row, so the session
title, actions and view tabs still started below it and the window's top edge
read as an empty band. `dsh-claude-style` solves the same host layout by lifting
the existing header pieces into the caption row instead of changing the frame's
padding.

## Decision

- A separate Windows-only `header-band` feature detects
  `html[data-windows-titlebar]`. It measures the caption height and native
  control width through `navigator.windowControlsOverlay` when available, with
  the host's 40px / 140px fallbacks.
- The feature stamps the existing title cluster, utilities, corner and view-tab
  row, then places them with `position: fixed` and custom properties. It does
  not move a host node between parents or replace a host control.
- The session title starts after the header's own leading inset and the native
  `[data-windows-menu]`; right-side clusters stop before the native window
  buttons. The tab strip is given the whole corridor as its measured width, so
  the host's own fold can show as many views as fit (amended by
  [ADR 0034](0034-view-tabs-budget-capsule.md)).
- The header closes to zero height once its flow children are lifted. A narrow
  window that cannot keep a usable title returns every piece to the host row.
- The sidebar and workbench fills are extended upward with outer box shadows,
  the centre column's Windows top-left radius is removed, and the host caption
  strip becomes transparent. The existing divider continues through it.
- The feature is default-on and reversible through the theme settings. Web and
  macOS are unchanged.

## Considered options

- **Remove the frame's top padding** — rejected: it puts the header under the
  native File/Edit menu and window buttons without changing its horizontal
  layout.
- **Fix the whole host header to the viewport** — rejected: it takes the header
  out of the centre column and makes every width and fullscreen state depend on
  hand-maintained viewport geometry.
- **Adopt the reference's complete part-marking engine** — rejected: this is one
  bounded geometry adapter, not a page-wide takeover. The existing slot hooks
  and structural selectors are enough.

## Consequences

- The header remains host-owned; React click handlers, menus, drag regions and
  third-party slot entries stay attached.
- Caption geometry depends on the documented Windows shell hooks
  (`data-windows-titlebar`, `[data-windows-menu]`, the titlebar custom
  properties) and the host header slots. An unknown build falls back to the
  stock header.
- The feature must be re-measured after session switches and during sidebar
  track animations; its tests cover the markers, fallback and teardown.
