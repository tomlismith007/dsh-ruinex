import { observeElementAttributes } from '../compat/dom-observer.ts'
import { createSurfaceObserver } from '../compat/surface-observer.ts'

export const SIDEBAR_STYLE_ATTRIBUTE = 'data-dsc-sidebar-style'
export const SIDEBAR_RAIL_ATTRIBUTE = 'data-dsc-sidebar-rail'
export const SIDEBAR_RAIL_WIDTH_PX = 48

const FRAME_SELECTOR = '[data-slot="root"] > div'
const ZERO_TRACK_PREFIX = /^0(?:px)?(?=\s|$)/
const RAIL_TRACK_PREFIX = new RegExp(`^${SIDEBAR_RAIL_WIDTH_PX}px(?=\\s|$)`)

const WHALE_MASK_SVG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 21'%3E%3Cpath fill='black' d='M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 01-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 00-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 01-.465.137 9.597 9.597 0 00-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 001.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588zM11.581 18c-2.089-1.642-3.102-2.183-3.52-2.16-.392.024-.321.471-.235.763.09.288.207.486.371.739.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.167-1.361-.802-2.5-1.86-3.301-3.307-.774-1.393-1.224-2.887-1.298-4.482-.02-.386.093-.522.477-.592a4.696 4.696 0 011.529-.039c2.132.312 3.946 1.265 5.468 2.774.868.86 1.525 1.887 2.202 2.891.72 1.066 1.494 2.082 2.48 2.914.348.292.625.514.891.677-.802.09-2.14.11-3.054-.614zm1-6.44a.306.306 0 01.415-.287.302.302 0 01.2.288.306.306 0 01-.31.307.303.303 0 01-.304-.308zm3.11 1.596c-.2.081-.399.151-.59.16a1.245 1.245 0 01-.798-.254c-.274-.23-.47-.358-.552-.758a1.73 1.73 0 01.016-.588c.07-.327-.008-.537-.239-.727-.187-.156-.426-.199-.688-.199a.559.559 0 01-.254-.078c-.11-.054-.2-.19-.114-.358.028-.054.16-.186.192-.21.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.391.451.462.576.685.914.176.265.336.537.445.848.067.195-.019.354-.25.452z'/%3E%3C/svg%3E\")"

/**
 * Anchored Dock (Scheme B) styling for the host-owned left sidebar, paired with
 * a 48px Windows collapsed icon rail.
 *
 * Keeps every host DOM node, event handler, context menu and third-party panel
 * registration intact while locking the expanded sidebar to a strict 4px rhythm,
 * one unified vertical icon/label axis (8px inset -> 16px icon -> 8px gap -> 32px label),
 * and a truly fixed upper section (brand + New Session + global nav + Workspaces header)
 * so only the workspace session list (_listArea) scrolls.
 *
 * When collapsed on Windows (non-drawer), the host still mounts the complete
 * collapsed icon tree (toggle, New Session, global panels, workspace quick
 * actions, and footer dock) but hides it behind 0px track width and Windows CSS.
 * `mountSidebarRail` preserves track 1 at 48px without touching the centre or
 * rightbar tracks, and the collapsed rules below restore the quiet 48px rail:
 * - Top whale mark at rest swapping to the native expand icon on hover/focus
 * - 32x32 centered controls on a 4px vertical rhythm with 16px icons
 * - 20px centered hairlines flanking global navigation
 * - Signature 2px DeepSeek blue left anchor bar on the active global panel
 */
export const SIDEBAR_CSS = `
body[data-dsh-ruinex] [data-slot="sidebar"] [data-dsc-kubai-host="true"] {
  display: none !important;
}

body[data-dsh-ruinex] [data-slot="sidebar"] .dsc-kubai-slot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  line-height: 0;
  color: inherit;
}

body[data-dsh-ruinex] [data-slot="sidebar"] .dsc-kubai-slot > svg {
  display: block;
  flex: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) {
  --dsh-sidebar-inline-padding: 10px;
  --dsh-sidebar-row-padding: 8px;
  --dsh-sidebar-paint-inset: 0px;
  --kl-bg: var(--dsc-sidebar);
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
  --kl-bg: var(--dsc-btn-surface);
  box-sizing: border-box;
  height: 34px;
  min-height: 34px;
  margin: 0 0 8px;
  padding: 0 10px 0 7px;
  border: 1px solid var(--dsc-btn-border);
  border-radius: 8px;
  corner-shape: round;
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

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_newSessionContent"] > :is(svg, .dsc-kubai-slot) {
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
  overflow: visible;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_regionArea"] [class*="_root"]:has([class*="_listArea"]) {
  flex: 1 1 0;
  height: 100%;
  max-height: 100%;
  min-height: 0;
}

/* Keep the host's negative right margin so the 5px scrollbar lives in Track 3
   of _scrollArea without indenting rows, and restore the matching right inset
   so session-row right corners land flush with the content column edge. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_listArea"] {
  box-sizing: border-box;
  min-height: 0;
  margin-left: 0;
  margin-right: calc(2px - var(--dsh-sidebar-inline-padding));
  padding-left: 0;
  padding-right: max(0px, calc(var(--dsh-sidebar-inline-padding) - var(--dsh-scrollbar-width, 5px) - 2px));
  padding-bottom: 12px;
  overflow-x: hidden;
  overflow-y: auto;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_listArea"] :is([class$="_list"], [class*="_list "]) {
  margin-left: 0;
  padding-left: 0;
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
  corner-shape: round;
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
  corner-shape: round;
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
  --kl-bg: var(--dsc-hover);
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
  --kl-bg: var(--dsc-selected);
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
  display: flex;
  align-items: center;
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

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sectionHeader"] :is([class*="_searchSlot"], [class*="_search"]) {
  display: flex;
  align-items: center;
  height: 24px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sectionHeader"] [class*="_headerActions"] {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 24px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sectionHeader"] [class*="_headerActions"] > :is(div, span) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 24px;
  line-height: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sectionHeader"] button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin: 0;
  padding: 0;
  border-radius: 6px;
  corner-shape: round;
  color: var(--dsc-muted);
  line-height: 0;
  vertical-align: middle;
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sectionHeader"] button :is(svg, .dsc-kubai-slot) {
  width: 15px;
  height: 15px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sectionHeader"] button:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

/* Workspace groups: 30px folders aligned to the same 8px icon axis + tight 2px
   row rhythm. */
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
  corner-shape: round;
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

/* Session rows (Scheme A): keep the host's native left 16px status slot
   aligned under the folder icon, align titles on the 32px axis (8px padding +
   16px slot + 8px gap), and place the 2px DeepSeek blue active bar at the
   leading edge of the row pill (left: 2px) with no vertical tree guide. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"] {
  position: relative;
  box-sizing: border-box;
  height: 30px;
  min-height: 30px;
  margin: 0;
  padding: 0 8px;
  padding-inline-start: calc(8px + var(--dsh-workspace-indent, 0px));
  border-radius: 8px;
  corner-shape: round;
  color: var(--dsc-text-secondary);
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"]:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"] [class*="_title"] {
  margin-inline: 8px 6px;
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

/* Active session: neutral step + signature 2px DeepSeek blue anchor bar at the
   leading edge of the row pill (left: 2px), clear of the native status slot. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"][class*="_selected"] {
  background: var(--dsc-selected);
  color: var(--dsc-text);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"][class*="_selected"] [class*="_title"] {
  font-weight: 500;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_root"]:not([class*="_collapsed"]) [class*="_sessionRow"][class*="_selected"]:not([class*="_dropAfter"])::after {
  content: "";
  position: absolute;
  left: 2px;
  top: 50%;
  width: 2px;
  height: 14px;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsc-accent);
  transform: translateY(-50%);
  pointer-events: none;
}

/* ============================================================================
   Collapsed 48px Icon Rail on Windows (non-drawer)
   ============================================================================ */

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) > [class*="_sidebarCol"],
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) > [class*="_sidebarCol"] > [data-slot="sidebar"] {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0 !important;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] {
  --dsh-sidebar-inline-padding: 0px;
  --dsh-sidebar-row-padding: 0px;
  --dsh-sidebar-paint-inset: 0px;
  --kl-bg: var(--dsc-sidebar);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center !important;
  width: 100% !important;
  height: 100%;
  margin: 0 !important;
  padding: var(--dsc-shell-top, 4px) 0 8px !important;
  overflow: hidden;
  font-family: var(--dsc-font-ui);
}

/* Top row: 32px tall centered at y = 20px (4px shell top + 16px), holding the
   toggle button back in normal flow inside the 48px rail. */
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_logoRow"] {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 100%;
  height: var(--dsc-header-row-height, 32px) !important;
  min-height: var(--dsc-header-row-height, 32px);
  margin: 0 0 4px !important;
  padding: 0 !important;
  overflow: visible;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_logoRow"] .dsc-windows-menu-toggle {
  display: none !important;
}

/* Option B rail toggle: DeepSeek whale mark at rest, swapping cleanly to the
   animated Kubai sidebar icon (or native fallback) on hover/focus. */
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_toggle"] {
  position: static !important;
  top: auto !important;
  left: auto !important;
  z-index: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px !important;
  height: 32px !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0;
  border-radius: 8px !important;
  background: transparent;
  color: var(--dsc-text-secondary) !important;
  line-height: 0;
  -webkit-app-region: no-drag !important;
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_toggle"]::before {
  content: "";
  display: block;
  width: 20px;
  height: 17px;
  background-color: var(--dsc-text);
  -webkit-mask-image: ${WHALE_MASK_SVG};
  mask-image: ${WHALE_MASK_SVG};
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-size: contain;
  mask-size: contain;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_toggle"] :is([class*="_panelIcon"], .dsc-kubai-toggle-icon) {
  display: none !important;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_toggle"]:hover,
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_toggle"]:focus-visible {
  --kl-bg: var(--dsc-hover);
  background: var(--dsc-hover);
  color: var(--dsc-text) !important;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_toggle"]:hover::before,
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_toggle"]:focus-visible::before {
  display: none;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_toggle"]:hover :is([class*="_panelIcon"]:not([data-dsc-kubai-host="true"]), .dsc-kubai-toggle-icon),
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_toggle"]:focus-visible :is([class*="_panelIcon"]:not([data-dsc-kubai-host="true"]), .dsc-kubai-toggle-icon) {
  display: inline-flex !important;
}

/* Return New Session from fixed titlebar coordinates into the rail flow and
   center every wrapper + inner mask so the icon sits dead-center in 32x32. */
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] :is([class*="_newSessionRow"], [data-slot="sidebar.session.action"]) {
  display: flex !important;
  justify-content: center !important;
  align-items: center !important;
  width: 100% !important;
  margin: 0 !important;
  padding: 0 !important;
  gap: 0 !important;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_newSessionRow"] > :empty {
  display: none !important;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] :is([class$="_newSession"], [class*="_newSession "]) {
  --kl-bg: var(--dsc-btn-surface);
  position: static !important;
  top: auto !important;
  left: auto !important;
  z-index: auto;
  box-sizing: border-box;
  align-self: center !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  width: 32px !important;
  min-width: 32px !important;
  height: 32px !important;
  min-height: 32px !important;
  margin: 0 auto !important;
  padding: 0 !important;
  border: 1px solid var(--dsc-btn-border) !important;
  border-radius: 8px !important;
  background: var(--dsc-btn-surface);
  color: var(--dsc-accent) !important;
  box-shadow: var(--dsc-btn-shadow);
  line-height: 0 !important;
  -webkit-app-region: no-drag !important;
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), border-color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] :is([class$="_newSession"], [class*="_newSession "]):hover {
  border-color: var(--dsc-border-strong) !important;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_newSessionLabelMask"],
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_newSessionContent"] {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  width: 100% !important;
  height: 100% !important;
  flex: 1 1 auto !important;
  margin: 0 !important;
  padding: 0 !important;
  gap: 0 !important;
  line-height: 0 !important;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_newSessionContent"] > :is(svg, .dsc-kubai-slot) {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--dsc-accent);
}

/* Middle scroll region: centers global nav and workspace quick icons, allowing
   silent vertical scroll on unusually short windows. */
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_scrollRegion"] {
  flex: 1 1 0;
  min-height: 0;
  width: 100%;
  margin-top: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  overflow: hidden;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_scrollArea"] {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  flex: 1 1 0;
  min-height: 0;
  margin: 0;
  padding: 0;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: none;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_scrollArea"]::-webkit-scrollbar {
  display: none;
}

/* Global navigation icons flanked by two 20px centered hairlines. */
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelList"] {
  display: flex !important;
  flex-direction: column;
  align-items: center;
  flex: none;
  width: 100%;
  gap: 4px;
  margin: 0;
  padding: 8px 0;
  border: 0;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelList"]::before,
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelList"]::after {
  content: "";
  display: block;
  flex: none;
  width: 20px;
  height: 1px;
  background: var(--dsc-hairline);
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelList"]::before {
  margin-bottom: 4px;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelList"]::after {
  margin-top: 4px;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelList"] > :empty {
  display: none;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelEntry"] {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelList"] > :is(div, span):not([class*="_panelEntry"]) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  margin: 0;
  padding: 0;
  border: 0;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelRow"] {
  position: relative;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  min-height: 32px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsc-muted);
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelRow"] [class*="_panelGlyph"],
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelRow"] svg {
  width: 16px;
  height: 16px;
  flex: none;
  color: inherit;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelEntry"]:hover,
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelRow"]:hover {
  --kl-bg: var(--dsc-hover);
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelEntry"]:hover [class*="_panelRow"] {
  background: transparent;
  color: var(--dsc-text);
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelEntryActive"],
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelActive"] {
  --kl-bg: var(--dsc-selected);
  background: var(--dsc-selected);
  color: var(--dsc-text);
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelEntryActive"] [class*="_panelRow"] {
  background: transparent;
  color: var(--dsc-text);
}

/* Signature 2px DeepSeek blue anchor bar on the active rail entry. */
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelEntryActive"]::before,
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_panelRow"][class*="_panelActive"]::before {
  content: "";
  position: absolute;
  left: -6px;
  top: 50%;
  width: 2px;
  height: 14px;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsc-accent);
  transform: translateY(-50%);
  pointer-events: none;
}

/* Workspace quick icons (Add Workspace + Search Sessions) in the rail. */
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_regionArea"] {
  display: flex !important;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: center;
  width: 100%;
  margin: 0;
  padding: 0;
  overflow: visible;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_regionArea"] [class*="_rail"] {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
  margin: 0;
  padding: 0;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_regionArea"] [class*="_rail"] [class*="_sectionHeader"],
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_regionArea"] [class*="_rail"] [class*="_headerActions"],
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_regionArea"] [class*="_rail"] [class*="_search"] {
  display: flex;
  align-items: center;
  justify-content: center;
  width: auto;
  height: auto;
  min-height: 0;
  margin: 0;
  padding: 0;
  gap: 4px;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_regionArea"] [class*="_rail"] :is([class*="_iconButton"], [class*="_searchButton"]) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsc-muted);
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_regionArea"] [class*="_rail"] :is([class*="_iconButton"], [class*="_searchButton"]):hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_regionArea"] [class*="_rail"] :is([class*="_iconButton"], [class*="_searchButton"]) svg {
  width: 16px;
  height: 16px;
}

html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] [class*="_regionArea"] [class*="_rail"] [class*="_listArea"] {
  display: none;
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
  ),
  html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_root"][class*="_collapsed"] :is(
    [class*="_toggle"],
    [class$="_newSession"],
    [class*="_newSession "],
    [class*="_panelEntry"],
    [class*="_panelRow"],
    [class*="_iconButton"],
    [class*="_searchButton"]
  ) {
    transition: none;
  }
}
`

/**
 * Keep Track 1 of the Windows AppFrame at 48px (`SIDEBAR_RAIL_WIDTH_PX`) while
 * the sidebar is collapsed (and not in narrow drawer mode), leaving the centre
 * and right-panel tracks completely untouched.
 */
export function mountSidebarRail(
  document: Document,
  report: (error: unknown) => void,
): () => void {
  let disposed = false
  let watchedFrame: HTMLElement | null = null
  let stopFrameObserver: () => void = () => {}
  let appliedFrame: HTMLElement | null = null

  const frameOf = (): HTMLElement | null => document.querySelector<HTMLElement>(FRAME_SELECTOR)

  const restoreFrame = (frame: HTMLElement | null) => {
    if (frame === null || appliedFrame !== frame) return
    appliedFrame = null
    const cols = frame.style.gridTemplateColumns
    if (RAIL_TRACK_PREFIX.test(cols)) {
      frame.style.gridTemplateColumns = cols.replace(RAIL_TRACK_PREFIX, '0px')
    }
    if (frame.style.getPropertyValue('--dsh-windows-sidebar-width') === `${SIDEBAR_RAIL_WIDTH_PX}px`) {
      frame.style.setProperty('--dsh-windows-sidebar-width', '0px')
    }
  }

  const syncFrame = () => {
    if (disposed) return
    const windows = document.documentElement.hasAttribute('data-windows-titlebar')
    if (windows) {
      if (document.body.getAttribute(SIDEBAR_RAIL_ATTRIBUTE) !== 'true') {
        document.body.setAttribute(SIDEBAR_RAIL_ATTRIBUTE, 'true')
      }
    } else if (document.body.hasAttribute(SIDEBAR_RAIL_ATTRIBUTE)) {
      document.body.removeAttribute(SIDEBAR_RAIL_ATTRIBUTE)
    }

    const frame = frameOf()
    if (frame !== watchedFrame) {
      stopFrameObserver()
      restoreFrame(watchedFrame)
      watchedFrame = frame
      stopFrameObserver = frame === null
        ? () => {}
        : observeElementAttributes(
          frame,
          ['style', 'data-sidebar-collapsed', 'data-sidebar-drawer'],
          syncFrame,
        )
    }
    if (frame === null) return

    const collapsed = frame.getAttribute('data-sidebar-collapsed') === 'true'
    const drawer = frame.hasAttribute('data-sidebar-drawer')
    const wantRail = windows && collapsed && !drawer

    if (!wantRail) {
      restoreFrame(frame)
      return
    }

    const cols = frame.style.gridTemplateColumns
    if (ZERO_TRACK_PREFIX.test(cols)) {
      const next = cols.replace(ZERO_TRACK_PREFIX, `${SIDEBAR_RAIL_WIDTH_PX}px`)
      if (next !== cols) frame.style.gridTemplateColumns = next
      appliedFrame = frame
    }
    const widthVar = frame.style.getPropertyValue('--dsh-windows-sidebar-width').trim()
    if (widthVar === '0px' || widthVar === '0') {
      frame.style.setProperty('--dsh-windows-sidebar-width', `${SIDEBAR_RAIL_WIDTH_PX}px`)
      appliedFrame = frame
    }
  }

  syncFrame()

  const surface = createSurfaceObserver(document, report)
  const unsubscribe = surface?.subscribe(records => {
    for (const record of records) {
      if (record.type === 'childList') {
        if (watchedFrame === null || !watchedFrame.isConnected) {
          syncFrame()
          return
        }
        continue
      }
      if (
        record.attributeName === 'data-windows-titlebar'
        || record.attributeName === 'data-sidebar-collapsed'
        || record.attributeName === 'data-sidebar-drawer'
      ) {
        syncFrame()
        return
      }
    }
  }) ?? (() => {})

  return () => {
    if (disposed) return
    disposed = true
    unsubscribe()
    surface?.dispose()
    stopFrameObserver()
    stopFrameObserver = () => {}
    restoreFrame(watchedFrame)
    watchedFrame = null
    document.body.removeAttribute(SIDEBAR_RAIL_ATTRIBUTE)
  }
}
