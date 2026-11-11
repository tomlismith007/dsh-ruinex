---
status: accepted
---

# The panel's edge is hit where it is drawn, and a column drag costs the transcript once

Dragging the right panel's left edge did not follow the pointer: the card's border stayed put, then jumped 25–30px, then finished ~250ms after the pointer stopped. Measured on the live window (Windows, 1920×1080 at 100%, screen sampled every ~16ms during a scripted drag):

- the border the user aims at is **not** the host's handle: the card's left border sits at `panel.left + --dsc-rp-right-panel-inset` (8px), the host handle is an 8px box straddling the column edge (`left: viewport - rightbar`, `width: 8px`, `margin-left: -4px`), and the card's layer (62) is above the handle's (11) — so a press on the drawn border started **no drag at all**;
- a press on the handle did drag, but the edge moved 5 times in 634ms, first change 200ms behind the first pointer move, and one 40px width step took 139ms to appear;
- the theme's own pane layer was not the cause: its in-panel seams tracked the pointer at 60Hz (16 of 16 samples within one 16ms frame), and the **left** sidebar's handle — which never touches that layer — showed the same ~80–110ms cadence.

The cost is the host's column commit: `setRightbar` rewrites `grid-template-columns`, so the transcript re-lays out on every frame it lands on, and a long session pays >100ms for it. The theme cannot make that cheaper, but it can stop paying for work that is off screen and stop adding a frame of its own.

## What changed

1. `features/right-panel/panel-seam.ts` (new, not a port) forwards a press landing within 5px of the card's border to the host's `[data-side="rightbar"]` handle — with the real `pointerId`, so the host's own `setPointerCapture` takes the pointer and the rest of the drag stays the host's. It only replays when the press is on the panel's open edge and a handle exists; the card keeps its presses everywhere else.
2. `features/conversation/transcript.css` (new, not a port) gives each chat row `content-visibility: auto` with `contain-intrinsic-size: auto 96px`, so the rows outside the viewport are skipped by the layout a column commit triggers, and `auto` remembers the height of a row it has already rendered instead of re-guessing it.
3. The surface `ResizeObserver` runs the pass synchronously (`schedule`) instead of asking for a frame (`scheduleFrame`): the host writes the new track width in its commit, and the panes then move in the same frame rather than one frame later. `schedule()` still coalesces to a frame while the theme itself is dragging a seam.
4. `frame.css` and `right-panel.css` are rewritten through `aliasHostClasses` at mount: the host hashes its CSS-module classes per build, and the authored `_6Qf49G_*` rules were dead on this build (`mP3x-q_*`).

## Measured after

- a press exactly on the drawn border starts a drag (it did not before);
- one 40px width step lands in 106ms (139ms before);
- a continuous drag updates the edge at ~12Hz (8Hz before);
- with the transcript sheet switched to `content-visibility: visible`, the left sidebar's handle produced **no movement at all** across the 380ms drag, twice — the sheet is what turns "no frame" into "a frame every ~80ms";
- the stepping that remains is the host's: the same cadence appears on the left sidebar's handle with the pane layer uninvolved.

## Considered

- Moving the card with the pointer during a host drag (rejected: the card would sit over the transcript for a frame and the transcript's edge would then jump to meet it — trading a trailing line for an overlapping one).
- Hiding the transcript while a column drag runs (rejected: the content flashes on every drag, and the drag is not modal).
- Virtualising the transcript ourselves (rejected: the host owns the scroll, the paging and the row lifecycle; a second owner would fight it).
- Keeping the `ResizeObserver` on a frame and accepting the extra frame (rejected: it is free to remove, and a drag is exactly when the extra frame shows).

Cost: one new module and one new sheet, both outside the port lists; `compat/right-panes.ts` drops the deviation that moved the observer onto a frame and now carries eighteen.

## Amendment (2026-11-11)

The replay above made a press on the drawn border start a drag, but it did not
give the border a hover state: the host handle remained an 8px band centred on
the column edge, while the card border stayed one 8px inset inside it. Hovering
the line therefore still missed the host's `col-resize` cursor, and the reader
had to aim at the blank canvas to its left.

`frame.css` now widens the rightbar handle to `4px + inset + 1px` and lifts it
above the card, which puts the native hover and pointer-down band on the drawn
border itself. `panel-seam.ts` remains as a fallback for a host whose handle is
covered or cannot be restyled.
