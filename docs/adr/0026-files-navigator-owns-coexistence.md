---
status: accepted
---

# Files workbench: the host navigator owns tree/content coexistence

**Amendment (2026-11-11):** the host still owns the preview navigator's state, width and resize behavior. [ADR 0027](0027-preview-tree-leading-edge.md) moves only its painted side: the open tree sits before the document, and the Files tab's existing mark forwards the host's own toggle. [ADR 0029](0029-preview-tree-collapse-at-floor.md) adds one presentation-only exception below the host's floor: the theme paints a 120 px narrow band with `--dsc-preview-tree-width` but never writes the host's width store. The theme still does not float the Files set or adopt the navigator as the Files page.

DSH 0.2.2 draws its Files navigator inside a preview (`[data-files-navigator]`) and opens a preview into the panel that holds the clicked Files tree. A floating pane holds one tab, so the old theme model — float the Files record and the preview as two synchronized cards — cannot survive that open. The preview replaces the tab the tree was using, and the theme's second-card geometry becomes an overlay on content that no longer exists.

That mismatch was repaired several times as a layout bug, but the ownership never changed: the host and the theme both tried to own the Files split. The recurring symptoms were the Files tree disappearing behind a newly opened file, and the right panel losing its usable dock strip.

## Decision

The host owns tree/content coexistence whenever it provides the preview navigator. The pane layer derives one of three modes on every pass and writes it to the panel as `data-dsc-files-navigator`:

- `host`: the known 0.2.2 build advertises `filesNavigator`, or a live preview contains `[data-files-navigator]`.
- `theme`: Files records exist on a host without the navigator capability.
- `absent`: no Files record needs a geometry decision.

In `host` mode the layer docks every tab it previously floated, clears its pane markers, and returns. It does not float Files or previews, call `openTab('files')`, write a tree width, create a Files seam, or mark a tree/preview card. The Files page and preview remain host dock tabs; the preview's own tree, resize divider, `push`/`overlay`/`fill` choice and show/hide state stay host-owned. The native strip and its sidebar-collapse control therefore remain intact. The layer must never write `data-dsc-panes="0"`: the presence of that attribute is the CSS signal that the host strip is covered, so zero theme panes means the attribute is absent.

In `theme` mode the ADR 0006/0008/0009 geometry remains unchanged for older hosts.

The Files-page enhancement only adopts a `[data-files-root]` that is not inside `[data-files-navigator]`. The preview navigator is never treated as the Files page, so it receives no theme filter, tree toggle, header marker or landing block.

## Consequences

- Files and previews share one host pane on 0.2.2; opening another file replaces the preview and leaves the navigator in place.
- The theme no longer offers its Files-card maximize or Files seam on 0.2.2. That is the cost of a single owner for the split.
- Terminal and other non-Files behavior keeps the old geometry outside a host Files tab set; while Files is present, the theme stands down so it cannot hide the host strip.
- The build table carries the capability bit, and the runtime navigator remains the fallback signal for an unknown build.

