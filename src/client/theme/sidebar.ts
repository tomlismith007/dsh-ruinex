export const SIDEBAR_STYLE_ATTRIBUTE = 'data-dsc-sidebar-style'

/**
 * Anchored Dock (Scheme B) styling for the host-owned left sidebar.
 *
 * Keeps every host DOM node, event handler, context menu and third-party panel
 * registration intact while locking the expanded sidebar to a strict 4px rhythm,
 * one unified vertical icon/label axis (8px inset -> 16px icon -> 8px gap -> 32px label),
 * and a truly fixed upper section (brand + New Session + global nav + Workspaces header)
 * so only the workspace session list (_listArea) scrolls:
 * - Zeroes --dsh-sidebar-paint-inset so New Session, _panelEntry, More and workspace rows
 *   share one exact left edge without 3px drift
 * - Locks _scrollArea to `0 max-content 0 minmax(0, 1fr)` with `overflow-y: hidden` so the
 *   host hands wheel scrolling straight to _listArea instead of sliding the top nav away
 * - Normalizes _panelEntry and More wrapper geometry (margin/padding/border/display) so
 *   every navigation row shares one 30px height and 2px pitch
 * - Tightens _groupSection row pitch to 2px so the centered 1px vertical hierarchy guide
 *   paints as one continuous line behind the 2px DeepSeek blue active bar
 *
 * Every expanded layout rule scopes to `:not([class*="_collapsed"])` so the
 * host's collapsed icon rail keeps its own geometry.
 */
export const SIDEBAR_CSS = `
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) {
  --dsh-sidebar-inline-padding: 10px;
  --dsh-sidebar-row-padding: 8px;
  --dsh-sidebar-paint-inset: 0px;
  font-family: var(--dsc-font-ui);
}

/* Fixed New Session anchor: clear host _newSessionRow horizontal paint inset
   and bottom margin so the raised button aligns flush with the rows below it. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_newSessionRow"] {
  margin: 0 0 8px;
  padding: 0;
  gap: 4px;
  align-items: center;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) :is([class$="_newSession"], [class*="_newSession "]) {
  box-sizing: border-box;
  height: 34px;
  min-height: 34px;
  margin: 0 0 8px;
  padding: 0 10px 0 7px;
  border: 1px solid var(--dsc-btn-border);
  border-radius: 8px;
  background: var(--dsc-btn-surface);
  color: var(--dsc-text);
  box-shadow: var(--dsc-btn-shadow);
  justify-content: flex-start;
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), border-color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_newSessionRow"] :is([class$="_newSession"], [class*="_newSession "]) {
  margin: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) :is([class$="_newSession"], [class*="_newSession "]):hover {
  border-color: var(--dsc-border-strong);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_newSessionContent"] {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  width: 100%;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_newSessionContent"] > svg {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--dsc-accent);
}

/* Fixed-top scroll topology: collapse the host's ghost grid tracks and constrain
   Track 4 (_regionArea) to minmax(0, 1fr) with outer overflow-y hidden, so the
   global nav and Workspaces header stay pinned while _listArea scrolls sessions. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_scrollRegion"] {
  min-height: 0;
  margin-top: 0;
  overflow: hidden;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_scrollArea"] {
  height: 100%;
  min-height: 0;
  grid-template-rows: 0 max-content 0 minmax(0, 1fr);
  overflow-x: hidden;
  overflow-y: hidden;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_regionArea"] {
  min-height: 0;
  height: 100%;
  padding-inline: 0;
  overflow: hidden;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_regionArea"] [class*="_root"]:has([class*="_listArea"]) {
  flex: 1 1 0;
  height: 100%;
  max-height: 100%;
  min-height: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_listArea"] {
  box-sizing: border-box;
  min-height: 0;
  padding-inline: 0;
  padding-bottom: 12px;
  overflow-x: hidden;
  overflow-y: auto;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_treeBody"] {
  padding-inline: 0;
}

/* Navigation rows: compact 30px rhythm with 2px pitch and one hairline separating
   fixed global tool entries from the Workspaces section below. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelList"] {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0 0 6px;
  padding: 0 0 8px;
  border-bottom: 1px solid var(--dsc-hairline);
}

/* Collapse empty slot anchors inside _panelList so they never add a phantom gap. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelList"] > :empty {
  display: none;
}

/* Normalize both _panelEntry wrappers and the standalone More launcher wrapper
   (whether div or span, direct or one level nested) so every row shares the exact
   same 30px pitch, 0 border/margin, and 8px icon axis. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelEntry"] {
  display: flex;
  align-items: center;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelList"] > :is(div, span):not([class*="_panelEntry"]),
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelList"] > :is(div, span):not([class*="_panelEntry"]) > :is(div, span) {
  display: flex;
  align-items: center;
  width: 100%;
  margin: 0;
  padding: 0;
  border: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelRow"],
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) button[class*="_panelRow"][aria-haspopup="menu"] {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 30px;
  height: 30px;
  margin: 0;
  padding: 0 8px;
  border: 0;
  border-radius: 8px;
  color: var(--dsc-text-secondary);
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  letter-spacing: 0;
  gap: 8px;
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelRow"] [class*="_panelGlyph"] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  flex: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelRow"] svg {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--dsc-muted);
  transition: color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelEntry"] [class*="_panelRow"] {
  background: transparent;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelEntry"]:hover,
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelRow"]:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelEntry"]:hover [class*="_panelRow"] {
  background: transparent;
  color: var(--dsc-text);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelEntry"]:hover svg,
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelRow"]:hover svg,
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelActive"] svg,
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelEntryActive"] svg {
  color: var(--dsc-text);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelActive"],
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelEntryActive"] {
  background: var(--dsc-selected);
  color: var(--dsc-text);
  font-weight: 500;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_panelEntryActive"] [class*="_panelRow"] {
  background: transparent;
  color: var(--dsc-text);
  font-weight: 500;
}

/* Fixed Workspaces section header: sits above _listArea on the exact 8px left
   axis with uniform 24px action targets. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sectionHeader"] {
  position: sticky;
  top: 0;
  z-index: 2;
  flex: none;
  box-sizing: border-box;
  height: 28px;
  min-height: 28px;
  margin: 0 0 2px;
  padding-inline: 8px 4px;
  background: var(--dsc-sidebar);
  color: var(--dsc-muted);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sectionHeader"] button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 6px;
  color: var(--dsc-muted);
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sectionHeader"] button svg {
  width: 15px;
  height: 15px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sectionHeader"] button:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

/* Workspace groups: 30px folders aligned to the same 8px icon axis + tight 2px
   row rhythm so the centered 1px vertical hierarchy guide renders unbroken. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_groupSection"] {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_groupSection"] > :is(div, button, a) {
  margin-top: 0;
  margin-bottom: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_groupSection"] + [class*="_groupSection"] {
  margin-top: 10px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_projectRow"] {
  box-sizing: border-box;
  height: 30px;
  min-height: 30px;
  margin: 0;
  padding: 0 8px;
  padding-inline-start: calc(8px + var(--dsh-workspace-indent, 0px));
  gap: 8px;
  border-radius: 8px;
  color: var(--dsc-text);
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_projectRow"] [class*="_folder"] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  flex: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_projectRow"] [class*="_folder"] svg {
  width: 16px;
  height: 16px;
}

/* Host shows a hover chevron while hiding the folder; keep the folder steady
   and suppress the chevron so hovering never shifts the workspace title. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_projectRow"] [class*="_chevron"] {
  display: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_projectRow"]:hover {
  background: var(--dsc-hover);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_projectRow"] [class*="_title"] {
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
  letter-spacing: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"] {
  position: relative;
  box-sizing: border-box;
  height: 30px;
  min-height: 30px;
  margin: 0;
  padding: 0 8px;
  padding-inline-start: calc(8px + var(--dsh-workspace-indent, 0px));
  border-radius: 8px;
  color: var(--dsc-text-secondary);
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

/* 1px vertical hierarchy guide centered under the 16px folder icon (8px + 8px).
   With 2px row gap, top/bottom -1px joins adjacent segments into one unbroken line. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_groupSection"] [class*="_sessionRow"]::before {
  content: "";
  position: absolute;
  top: -1px;
  bottom: -1px;
  left: calc(15.5px + var(--dsh-workspace-indent, 0px));
  width: 1px;
  background: var(--dsc-hairline);
  pointer-events: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"]:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"] [class*="_title"] {
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  letter-spacing: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"] [class*="_time"] {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--dsc-muted);
}

/* Active session: neutral step + signature 2px DeepSeek blue vertical anchor
   centered directly over the 1px hierarchy guide. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"][class*="_selected"] {
  background: var(--dsc-selected);
  color: var(--dsc-text);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"][class*="_selected"] [class*="_title"] {
  font-weight: 500;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"][class*="_selected"]::after {
  content: "";
  position: absolute;
  left: calc(15px + var(--dsh-workspace-indent, 0px));
  top: 50%;
  width: 2px;
  height: 14px;
  border-radius: 999px;
  background: var(--dsc-accent);
  transform: translateY(-50%);
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) :is(
    [class$="_newSession"],
    [class*="_newSession "],
    [class*="_panelEntry"],
    [class*="_panelRow"],
    [class*="_panelRow"] svg,
    [class*="_sectionHeader"] button,
    [class*="_projectRow"],
    [class*="_sessionRow"]
  ) {
    transition: none;
  }
}
`
