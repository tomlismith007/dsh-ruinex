---
status: accepted
---

# The view-tab row is measured at the caption corridor's width

> Amended by [ADR 0035](0035-caption-measurement-and-single-capsule.md): the
> corridor, the three layers and the capsule ownership are unchanged; the band
> no longer tears down on a resize, and the track is painted once on the
> measured row.

The host decides how many views its tab row shows from that row's own
`clientWidth` (`floor((width - 48) / 120)`, at least one). The caption band gave
the row `width: max-content`, so the host measured the one or two entries that
had already survived the fold and the strip could never grow: on a 1920px window
that fits six views the row still showed two. [ADR 0028](0028-windows-header-band.md)
fixed the row's place in the caption row but left its width to its own content.

## Decision

- The row the host measures is the whole caption corridor: from where the
  session title starts to where the utilities stop, less the title floor and the
  gaps. That width depends on the window, the sidebar and the caption furniture,
  never on the visible view count or on the title's text, so the host reads the
  corridor instead of its own output.
- `tabsBudget()` turns the corridor, the capsule's content width, the
  conversation column's centre and the title's natural width into
  `{boxWidth, center, titleMax}`, or `null` when the corridor cannot hold the
  floor of `120 + 88 + 2 × 8`. A null budget leaves the row unsized and the
  header hands every piece back to the host row.
- The box is centred on the conversation column's centre while the title's
  natural width allows it and slides right past that point. The title cap is the
  capsule's final left edge minus the title's inset and the gap, so the cap
  follows the budget instead of feeding it.
- The visible capsule is stitched from the host's own two children of the row:
  the `[role="tablist"]` paints the left half and the overflow anchor paints the
  right half, the pair reading as one pill; a row without an overflow anchor
  paints a whole pill. Appearance only — width and place stay in the caption
  geometry layer.
- The measured box is transparent to the pointer and to window dragging; only
  its children take pointer events. It is a budget, not a control.
- Below that corridor floor the header falls back to the host row. Web and macOS
  keep the stock row and never load the capsule stylesheet.

## Considered options

- **Let the row grow to its own content** — rejected: that is the self-lock. The
  host measures the row it is asked to fill, so a content-sized row can only
  ever report the entries that already fit.
- **Give the row a fixed width per breakpoint** — rejected: the corridor moves
  with the sidebar, the native menu and the window controls, so hand-maintained
  breakpoints would rediscover measurements this layer already has.
- **Keep the host's underline tabs and only widen the row** — rejected: the
  requested surface is one pill holding pill-shaped entries; the row's underline
  affordance would double up with the pill.
- **Clone the host tabs into a theme-owned strip** — rejected: it duplicates the
  host's view registry, labels and overflow actions, and would drift from them.

## Consequences

- The visible view count is a function of the corridor alone. The host's fold and
  this geometry converge over a few passes, so the caption settle limit rises
  from three to five.
- The theme depends on the host's fold rule staying a pure function of the row's
  width. A host that measures something else would pin the strip again, which is
  why the overflow count is never part of the geometry signature.
- The title's natural width is read once per geometry signature and reused; a
  session switch is picked up because the signature covers the title's rect.
- The capsule stylesheet is anchored behind the Windows caption markers, so web
  and macOS cannot match it by accident.
