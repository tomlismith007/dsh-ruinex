/**
 * Sidebar geometry and row treatments for the host-owned Claude layout.
 *
 * The host keeps the brand, navigation, workspace tree and account row. These
 * rules only compress their existing boxes into Claude Desktop's 28px rhythm;
 * the DeepSeek brand slot and every host click handler remain untouched.
 */
export const SIDEBAR_CSS = `
/*
 * The seam's hairline is drawn on the frame (see SHELL_CSS): the host renders
 * every slot anchor as display:contents, so a border here would never paint.
 */
body[data-dsh-deepclaude] [data-slot="sidebar"] {
  font-family: var(--dsc-font-ui);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_logoRow"] {
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px;
  height: 32px;
  margin: 0 0 6px;
  padding: 0 8px;
  overflow: visible;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_topStrip"] + [class*="_logoRow"] {
  margin-top: -12px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_logoRow"] > :is(button, span):has([data-slot="sidebar.brand.mark"]) {
  grid-area: 1 / 1;
  min-width: 0;
  width: 100%;
  height: 24px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsc-text);
  justify-content: flex-start;
  transition: opacity 150ms ease, visibility 150ms ease;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_brandIdentity"] {
  height: 20px;
  gap: 6px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_brandName"] {
  height: 20px;
  min-width: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 20px;
  letter-spacing: 0;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [data-slot="sidebar.brand.mark"] {
  display: inline-flex;
  width: 18px;
  height: 18px;
  align-items: center;
  justify-content: center;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [data-slot="sidebar.brand.mark"] svg,
body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_brandMark"] svg {
  width: 18px;
  height: 18px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [data-slot="sidebar.brand.name"] {
  min-width: 0;
  overflow: hidden;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_logoRow"] > button[class*="_toggle"] {
  grid-area: 1 / 2;
  width: 24px;
  height: 24px;
  min-width: 24px;
  min-height: 24px;
  padding: 0;
  border-radius: 6px;
  color: var(--dsc-muted);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_logoRow"] > button[class*="_toggle"]:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] :is([class$="_newSession"], [class*="_newSession "]) {
  box-sizing: border-box;
  height: 28px;
  min-height: 28px;
  margin: 0;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-text);
  justify-content: flex-start;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] :is([class$="_newSession"], [class*="_newSession "]):hover {
  background: var(--dsc-hover);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_newSessionContent"] {
  display: flex;
  align-items: center;
  height: 20px;
  width: auto;
  min-width: 0;
  justify-content: flex-start;
  gap: 6px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_newSessionLabelMask"] {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  justify-content: flex-start;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_newSessionContent"] > svg {
  box-sizing: content-box;
  width: 14px;
  height: 14px;
  padding: 3px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsc-control);
  color: var(--dsc-text);
  flex: none;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_newSessionShortcut"] {
  margin-inline-start: auto;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_scrollRegion"] {
  margin-top: 0;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_scrollArea"] {
  grid-template-rows: 0 max-content 2px max-content;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_panelList"] {
  gap: 0;
  margin-bottom: 8px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_panelList"] > [class*="_panelRow"] {
  box-sizing: border-box;
  height: 28px;
  min-height: 28px;
  margin: 0 0 2px;
  padding: 0 8px;
  border-radius: 6px;
  gap: 8px;
  color: var(--dsc-text);
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_panelRow"]:hover {
  background: var(--dsc-hover);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_panelRow"]:is([aria-current="page"], [aria-expanded="true"], [class*="_panelActive"]) {
  background: var(--dsc-selected);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_panelGlyph"] svg {
  width: 14px;
  height: 14px;
}

body[data-dsh-deepclaude]:has([data-dsc-search-entry]) [data-slot="sidebar.workspaces"] [class*="_searchSlot"] {
  display: none;
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_sectionHeader"] {
  height: 30px;
  margin: 4px 0 2px;
  padding-left: 8px;
  color: var(--dsc-muted);
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_sectionLabel"] {
  margin-right: auto;
  font-size: 12px;
  line-height: 18px;
  letter-spacing: 0;
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] :is([class*="_projectRow"], [class*="_sessionRow"]) {
  box-sizing: border-box;
  height: 28px;
  min-height: 28px;
  padding: 0 6px;
  padding-inline-start: calc(6px + var(--dsh-workspace-indent, 0px));
  border-radius: 6px;
  gap: 4px;
  font-family: var(--dsc-font-ui);
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_sessionRow"] {
  color: var(--dsc-muted);
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_sessionRow"] :is([class*="_title"], [class*="_meta"]) {
  font-size: 13px;
  line-height: 18px;
  letter-spacing: 0;
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_sessionRow"] [class*="_title"] {
  margin: 0 4px;
  color: inherit;
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_sessionRow"] [class*="_time"] {
  font-size: 11px;
  line-height: 16px;
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_sessionRow"]:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_sessionRow"]:is([class*="_selected"], [class*="_menuOpen"]) {
  background: var(--dsc-selected);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_projectRow"] {
  background: transparent;
  color: var(--dsc-muted);
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_projectRow"] :is([class*="_title"], [class*="_projectText"]) {
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  letter-spacing: 0;
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_projectRow"]:hover {
  background: transparent;
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_groupSection"] > * + * {
  margin-top: 1px;
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_groupSection"] + [class*="_groupSection"] {
  margin-top: 6px;
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_slot"] {
  width: 14px;
  height: 16px;
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_rowActions"] {
  gap: 6px;
}

body[data-dsh-deepclaude] [data-slot="sidebar.workspaces"] [class*="_rowIconButton"] {
  width: 16px;
  height: 16px;
  margin: 0;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] {
  padding-top: 6px;
  border-top: 1px solid var(--dsc-border);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button {
  border-radius: 6px;
  font-family: var(--dsc-font-ui);
  font-size: 13px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button:hover {
  background: var(--dsc-hover);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] {
  box-sizing: border-box;
  display: flex;
  width: 100%;
  height: 32px;
  align-items: center;
  gap: 8px;
  padding: 0 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-text);
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  text-align: start;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] {
  display: inline-flex;
  width: 20px;
  height: 20px;
  flex: none;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--dsc-border);
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsc-control);
  color: var(--dsc-muted);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] svg {
  width: 14px;
  height: 14px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_label"] {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--dsc-text);
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out][data-collapsed="true"] {
  width: 36px;
  height: 36px;
  justify-content: center;
  gap: 0;
  padding: 0;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out][data-collapsed="true"] [class*="_label"] {
  display: none;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out][data-collapsed="true"] [class*="_avatar"] {
  width: 24px;
  height: 24px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] :is([class$="_newSession"], [class*="_newSession "]) {
  width: 36px;
  height: 36px;
  min-height: 36px;
  margin: 0 0 12px;
  padding: 0;
  justify-content: center;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] :is(
  [class$="_newSessionLabel"],
  [class*="_newSessionLabel "],
  [class$="_newSessionShortcut"],
  [class*="_newSessionShortcut "]
) {
  display: none;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_logoRow"] {
  grid-template-columns: 36px;
  justify-content: center;
  gap: 0;
  height: 36px;
  margin: 0 0 12px;
  padding: 0;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_logoRow"] > button[class*="_toggle"] {
  width: 36px;
  height: 36px;
  min-width: 36px;
  min-height: 36px;
  border-radius: 12px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_newSessionContent"] > svg {
  width: 18px;
  height: 18px;
  padding: 0;
  background: transparent;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_panelList"] {
  gap: 12px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_panelRow"] {
  width: 36px;
  height: 36px;
  min-height: 36px;
  margin: 0;
  padding: 0;
  justify-content: center;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_panelGlyph"] svg {
  width: 18px;
  height: 18px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] {
  border-top: 0;
}

@media (prefers-reduced-motion: reduce) {
  body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_logoRow"] > :is(button, span):has([data-slot="sidebar.brand.mark"]) {
    transition: none;
  }
}
`
