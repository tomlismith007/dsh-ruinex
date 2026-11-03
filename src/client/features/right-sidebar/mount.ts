import type { ThemeFeature } from '../../activation.ts'

const STYLE = `
/* The host keeps the push panel mounted while its column is collapsed. The
   panel is still painted at the column edge, so a themed surface would cover
   the transcript; an aria-hidden panel has no content to show in that state. */
body[data-dsh-deepclaude] [data-rightbar-collapsed] [data-sidebar-right-panel][aria-hidden="true"] {
  display: none;
}

/* The right panel floats as a card over the column. Two boxes make it: the
   column is the frame the card sits on, and the panel is the occupant whose
   padding is the gutter that separates the card from the column's top, right
   and bottom edges. The inset is not part of the width the host writes, so it
   holds at every width, mid-drag and in the full-screen state, where the panel
   is 100vw and the same inset reads as the window's own four edges. */
body[data-dsh-deepclaude] [data-rightbar-col] {
  background: var(--dsc-canvas);
}

[data-sidebar-right-panel] {
  box-sizing: border-box;
  padding: var(--dsc-panel-inset);
  border-left: 0;
  background: transparent;
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
  scrollbar-width: thin;
  scrollbar-color: var(--dsc-border) transparent;
}

/* The fill, outline and shadow belong to the DockKit surface, not to the panel:
   the surface is the one box that holds every column of a split panel, so two
   panes share one card and their divider stays a hairline inside it. Scoped to
   the open state — a collapsed panel keeps the track's height while hidden, and
   a card painted there would hang over the centre column. */
[data-sidebar-right-panel] [data-dockkit-surface] {
  background: transparent;
  border: 0;
  border-radius: 0;
  box-shadow: none;
  overflow: hidden;
}

[data-sidebar-right-panel][data-sidebar-right-open] [data-dockkit-surface] {
  background: var(--dsc-surface);
  border: 1px solid var(--dsc-panel-edge, var(--dsc-panel-border));
  border-radius: var(--dsc-panel-radius);
  box-shadow: var(--dsc-panel-shadow);
  overflow: hidden;
}

/* A dock column gives up its own fill: the card is the surface, and the host
   fills each pane and empty column with the canvas token — the colour of the
   frame around the card. Column 0's hairline is the column's outer edge, not
   the card's, so it goes too. */
[data-sidebar-right-panel] [data-dockkit-pane],
[data-sidebar-right-panel] [data-dockkit-empty] {
  background: transparent;
  color: var(--dsc-text);
}

/* Column 0's hairline is the column's outer edge, not the card's: inside the
   card it would read as a second border against the card's own. The selector
   repeats the surface and the open state because the host states the same
   edge with a specificity that a plain descendant rule does not beat. */
body[data-dsh-deepclaude] [data-sidebar-right-panel][data-sidebar-right-open] [data-dockkit-surface] [data-dockkit-pane][data-dockkit-column="0"],
body[data-dsh-deepclaude] [data-sidebar-right-panel][data-sidebar-right-open] [data-dockkit-surface] [data-dockkit-column="0"] > [data-dockkit-pane] {
  border-left: 0;
}

/* The host slides its docked content in and out; the card is a static frame, so
   only the host's final transforms and visibility states matter. */
[data-sidebar-right-panel] [data-dockkit-host="dock"],
[data-sidebar-right-panel] [data-dockkit-empty],
[data-sidebar-right-panel] [data-dockkit-divider] {
  transition: none;
}

/* The seam the reader resizes is the panel's layout edge, but the card starts
   one inset inside it — so the strip that actually drags sits 8px left of the
   line the reader sees, over the transcript, and the visible border is not a
   grab target at all. The host's handle is 8px wide and centred on that layout
   edge; it grows to 20px anchored on the same left offset, so it covers the
   gutter and the card's own border without reaching into the transcript (where
   it would swallow the bottom panel's buttons) or the centre column. The card
   answers the hover and the drag, so the gesture points at something. */
body[data-dsh-deepclaude] [data-side="rightbar"] {
  width: 20px;
  margin-inline-start: -4px;
}

/* Hover and drag are one inherited token, so the two states cannot fight over
   specificity: both rules sit on the frame, and the later one wins. */
body[data-dsh-deepclaude] [class*="frame"]:has([data-side="rightbar"]:hover) {
  --dsc-panel-edge: var(--dsc-border-strong);
}

body[data-dsh-deepclaude] [class*="frame"]:has([data-side="rightbar"][data-dragging]) {
  --dsc-panel-edge: var(--dsc-accent);
  /* A card this size repaints its outline and shadow on every frame of a
     resize, and the edge is what the gesture is about. */
  --dsc-panel-shadow: none;
}

[data-sidebar-right-panel] [data-dockkit-strip] {
  box-sizing: border-box;
  min-height: var(--dsc-file-strip-height);
  gap: 4px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--dsc-border);
  background: var(--dsc-surface);
}

[data-sidebar-right-panel] [data-dockkit-tab] {
  box-sizing: border-box;
  height: 28px;
  padding-inline: 8px;
  border-radius: 6px;
  color: var(--dsc-muted);
  font: 500 12px/18px var(--dsc-font-ui);
}

[data-sidebar-right-panel] [data-dockkit-tab]:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

[data-sidebar-right-panel] [data-dockkit-tab][data-active="true"],
[data-sidebar-right-panel] [data-dockkit-tab][aria-selected="true"] {
  background: var(--dsc-control);
  color: var(--dsc-text);
}

[data-sidebar-right-panel] [data-dockkit-tab-title] svg {
  width: 15px;
  height: 15px;
}

[data-sidebar-right-panel] [data-dockkit-strip] button {
  border-radius: 6px;
  color: var(--dsc-muted);
}

[data-sidebar-right-panel] [data-dockkit-strip] button:not(:disabled):hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

/* A file tab is the document's title; the separate Files page is only useful
   before a document is open. Once the active content is a file, the tree is
   available from the editor header, so the extra page and its + control leave
   the strip, matching the single-tab file pane in the reference. */
[data-sidebar-right-panel][data-dsc-file-open="true"] [data-dockkit-tab]:has(svg[class*="_folder"]) {
  display: none;
}

[data-sidebar-right-panel][data-dsc-file-open="true"] [data-dockkit-add-tab] {
  display: none;
}

[data-sidebar-right-panel] [data-sidebar-right-header] {
  border-bottom: 1px solid var(--dsc-border);
}

[data-sidebar-right-panel] :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`

/** CSS-only slice: theme the host DockKit; never register tabs, viewers, or url targets. */
export const rightSidebarThemeFeature: ThemeFeature = {
  id: 'right-sidebar-theme',
  install(env) {
    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-right-sidebar-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)
    env.cleanup.add(() => style.remove())
  },
}
