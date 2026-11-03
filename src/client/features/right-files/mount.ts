import type { ThemeFeature } from '../../activation.ts'
import { mountFileWorkbench } from '../../compat/file-workbench.ts'

/**
 * The file workbench is the real right-sidebar editor, not a replacement for
 * it. DSH's Files tab may be owned by the host's own file tree/preview pair or
 * by dsh-better-sidebar; both publish stable data hooks for the content they
 * draw. The rules below restyle those nodes and leave every open, edit, save,
 * split and reload handler on the host.
 *
 * Better Sidebar's editor uses CSS-module class names. Their hash prefix moves
 * with its build, while the semantic suffixes (`editorHeader`, `editorBody`,
 * `explorerRow`, …) are the names its own source uses. Attribute substring
 * selectors therefore survive a hash change; the stable `data-dsh-native-tab-host`
 * and `data-dsh-md-surface` hooks keep the whole sheet scoped to the real editor.
 */

const STYLE = `
/* --- the right column's file workbench ---------------------------------- */

/* A file is read as a document, not as a form. The panel keeps the host's
   geometry and handlers; only its surface, density and typography change. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-native-tab-host] {
  background: var(--dsc-surface);
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
  container-type: inline-size;
}

/* The document owns the right side; the tree is the left rail, as in the
   reference. The host's own drag assumes a right-docked tree, so the gesture
   is taken over in compat/file-workbench.ts instead of being left to run
   backwards from the pointer here. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorBody"] {
  flex-direction: row-reverse;
}

/* The path takes the header's own first seat: one row identifies the
   document, and the actions keep their seats to its right. The bar is also
   the affordance for editing the path, so it reads as a quiet chip. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsc-breadcrumb] {
  box-sizing: border-box;
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 3px;
  min-width: 0;
  height: 26px;
  margin-inline-end: 2px;
  padding: 0 6px;
  border-radius: 6px;
  overflow: hidden;
  color: var(--dsc-muted);
  font: 400 12px/18px var(--dsc-font-ui);
  white-space: nowrap;
  cursor: text;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsc-breadcrumb]:hover {
  background: var(--dsc-hover);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsc-breadcrumb] [data-dsc-breadcrumb-sep] {
  flex: none;
  color: var(--dsc-text-placeholder);
  opacity: 0.7;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsc-breadcrumb] [data-dsc-breadcrumb-part] {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsc-breadcrumb] [data-dsc-breadcrumb-current] {
  color: var(--dsc-text);
  font-weight: 500;
}

/* The editor header: the path is the page title, the mode switch is a small
   segmented control, and the native actions keep their seats. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorHeader"] {
  box-sizing: border-box;
  position: relative;
  min-height: var(--dsc-file-header-height);
  gap: 4px;
  padding: 0 8px 0 6px;
  border-bottom: 1px solid var(--dsc-border);
  background: var(--dsc-surface);
}

/* Without a path of its own (a viewer that draws no path input) the header is
   still a right-aligned action row. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorHeader"]:not(:has([data-dsc-breadcrumb])) > [class*="editorModeToggle"] {
  margin-inline-start: auto;
}

/* The path input stays in the DOM for editing; focusing the chip reveals it
   over the chip instead of repeating the filename under it. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-native-tab-host]:has([data-dsc-breadcrumb]) [class*="editorPathInput"] {
  position: absolute;
  inset-block: 6px;
  inset-inline-start: 6px;
  width: min(340px, calc(100% - 208px));
  height: auto;
  opacity: 0;
  pointer-events: none;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-native-tab-host]:has([data-dsc-breadcrumb]) [class*="editorPathInput"]:focus {
  z-index: 2;
  opacity: 1;
  pointer-events: auto;
  border-color: var(--dsc-focus);
  background: var(--dsc-surface);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorPathInput"] {
  box-sizing: border-box;
  min-width: 0;
  height: 28px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-text);
  font: 500 12px/18px var(--dsc-font-ui);
  text-overflow: ellipsis;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorPathInput"]:hover {
  background: var(--dsc-hover);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorPathInput"]:focus {
  border-color: var(--dsc-focus);
  background: var(--dsc-surface);
  outline: none;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorModeToggle"] {
  box-sizing: border-box;
  display: inline-flex;
  flex: none;
  align-items: center;
  height: 26px;
  padding: 2px;
  border: 1px solid var(--dsc-border);
  border-radius: 7px;
  background: var(--dsc-control);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorModeButton"] {
  box-sizing: border-box;
  height: 20px;
  padding: 0 8px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsc-muted);
  font: 500 11px/16px var(--dsc-font-ui);
  cursor: pointer;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorModeActive"] {
  background: var(--dsc-surface);
  color: var(--dsc-text);
  box-shadow: 0 1px 2px var(--dsc-shadow-soft);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorHeader"] > button {
  box-sizing: border-box;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-muted);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorHeader"] > button:not(:disabled):hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorHeader"] > button:disabled {
  opacity: 0.42;
}

/* The tree is the pane's quiet margin: compact rows, a rounded search field,
   and the resize seam kept as a hairline rather than a chrome bar. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorTreeDock"] {
  /* The host persists a 160–480px tree width, and the drag gesture clamps to
     half the pane; the ceiling here matches that limit rather than undercut
     it, so the seam keeps following the pointer to its end. */
  max-width: min(480px, 50%);
  border-left: 0;
  border-right: 1px solid var(--dsc-border);
  /* The rail, not the whole pane, is the width its own controls answer to. */
  container-type: inline-size;
  container-name: dsc-tree;
}

/* The dragged width outranks the host's inline one: it re-applies its own
   width on every render, so the gesture's value lives in a custom property
   and is declared important. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorTreeDock"][data-dsc-tree-dock] {
  width: var(--dsc-tree-width) !important;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorTreePanel"] {
  min-width: 0;
  background: var(--dsc-surface);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorTreeSearch"] {
  box-sizing: border-box;
  min-height: var(--dsc-file-header-height);
  gap: 4px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--dsc-border);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorSearchInput"] {
  box-sizing: border-box;
  flex: 1 1 auto;
  min-width: 0;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--dsc-border);
  border-radius: 6px;
  background: var(--dsc-surface);
  color: var(--dsc-text);
  font: 400 12px/18px var(--dsc-font-ui);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorSearchInput"]::placeholder {
  color: var(--dsc-text-placeholder);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorSearchInput"]:focus {
  border-color: var(--dsc-focus);
  outline: none;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorTreeSearch"] button {
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-muted);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorTreeSearch"] button:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="explorerBody"] {
  padding: 4px 6px 12px;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="explorerRow"] {
  box-sizing: border-box;
  min-height: var(--dsc-file-row-height);
  margin: 1px 0;
  padding-right: 6px;
  border-radius: 5px;
  color: var(--dsc-text-secondary);
  font: 400 12px/18px var(--dsc-font-ui);
}

/* The host draws a real glyph per row: a folder that already encodes
   open/closed and a category glyph per file. The tree keeps them — and keeps
   the selected row's own accent bar, which is the host's ::before, not ours. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="explorerRow"] > svg {
  flex: none;
  opacity: 0.9;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="explorerRow"]:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

/* The open file's folder chain stays legible while the rest of the tree
   recedes, so the tree reads as "where am I" and not just as a list. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="explorerRow"][data-dsc-file-ancestor="true"] {
  color: var(--dsc-text);
}

/* The open document is tinted with the accent rather than filled with the
   neutral selected grey, so "the file I am reading" reads at a glance in a
   rail full of similarly-weighted rows. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="explorerRow"][data-dsc-active-file="true"] {
  background: color-mix(in srgb, var(--dsc-accent) 9%, transparent);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="explorerRow"][data-dsc-active-file="true"] [class*="explorerName"] {
  font-weight: 500;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="explorerRow"]:focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: -2px;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="explorerName"] {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (hover: hover) and (pointer: fine) {
  body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="explorerRef"] {
    flex: none;
    opacity: 0;
    pointer-events: none;
  }

  body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="explorerRow"]:is(:hover, :focus-within) [class*="explorerRef"] {
    opacity: 1;
    pointer-events: auto;
  }
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorTreeResize"]:hover {
  background: color-mix(in srgb, var(--dsc-accent) 24%, transparent);
}

/* The seam sits on the tree's inner edge, where the drag actually happens. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorTreeResize"] {
  left: auto;
  right: 0;
  width: 7px;
  touch-action: none;
}

/* Uploading is a secondary tree action; at the widths the docked rail actually
   takes it costs the search field more than it earns. The query is on the rail
   itself, so a narrow tree answers to its own width, not the pane's. */
@container dsc-tree (max-width: 320px) {
  /* The row's last two direct buttons are the upload pair in the host's own
     order. The sort control lives inside a Menu wrapper, so the child
     combinator is what keeps it out of this rule. */
  body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorTreeSearch"] > button:nth-last-of-type(-n+2) {
    display: none;
  }

  body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorSearchInput"] {
    min-width: 0;
  }
}

/* A narrow column keeps the document full-width and lets the tree slide over
   it. At 560px and above the two columns share the pane, as the host draws
   them; below it a 38% tree would leave a column too narrow to read. */
@container (max-width: 560px) {
  body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorBody"] {
    position: relative;
  }

  body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorMain"] {
    flex: 1 1 100%;
    width: 100%;
  }

  /* The overlay keeps the tree's own width and only caps it: an absolute box
     with width auto is sized by its content, and the tree's inner panel is
     flex 1 with min-width 0, so the column collapses to a hairline. */
  body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorTreeDock"] {
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    inset-inline-end: auto;
    z-index: 3;
    width: min(var(--dsc-tree-width, 240px), 82%) !important;
    max-width: 82%;
    height: 100%;
    box-shadow: 10px 0 28px var(--dsc-shadow-soft);
  }
}

/* --- the document itself ------------------------------------------------ */

/* Markdown and plain-text previews share one reading measure. Headings step
   down in Claude's document rhythm, code blocks become bordered cards, and
   every rule is scoped to the editor's own markdown surface. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] {
  box-sizing: border-box;
  /* A reading measure, not a full-bleed column: the text keeps its 28px gutter
     in a docked pane and centres itself in a fullscreen one. */
  padding: 24px max(28px, calc((100% - 720px) / 2)) 48px;
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
  font-size: var(--dsc-preview-font-size);
  line-height: var(--dsc-preview-line-height);
  overflow-wrap: anywhere;
  scrollbar-width: thin;
  scrollbar-color: var(--dsc-border) transparent;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] :is(h1, h2, h3, h4, h5, h6) {
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
  font-weight: 600;
  letter-spacing: -0.01em;
  text-wrap: balance;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] h1 {
  margin: 4px 0 16px;
  font-size: 22px;
  line-height: 30px;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] h2 {
  margin: 26px 0 12px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--dsc-border);
  font-size: 17px;
  line-height: 24px;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] h3 {
  margin: 22px 0 10px;
  font-size: 15px;
  line-height: 22px;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] :is(h4, h5, h6) {
  margin: 18px 0 8px;
  font-size: 14px;
  line-height: 20px;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] p {
  margin: 12px 0;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] :is(ul, ol) {
  margin: 12px 0;
  padding-left: 1.5em;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] li {
  margin: 4px 0;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] li::marker {
  color: var(--dsc-muted);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] blockquote {
  margin: 16px 0;
  padding: 2px 0 2px 14px;
  border-left: 2px solid var(--dsc-border-strong);
  color: var(--dsc-text-secondary);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] hr {
  margin: 24px 0;
  border: 0;
  border-top: 1px solid var(--dsc-border);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] a {
  color: var(--dsc-accent);
  text-decoration-line: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] :not(pre) > code {
  padding: 1px 5px;
  border: 0;
  border-radius: 4px;
  background: var(--dsc-code-bg);
  color: var(--dsc-text);
  font-family: var(--dsc-font-code);
  font-size: 0.9em;
  font-weight: 500;
  line-height: 1.4;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] pre {
  box-sizing: border-box;
  margin: 16px 0;
  padding: 14px 16px;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-code-radius);
  background: var(--dsc-code-bg);
  overflow: auto;
  color: var(--dsc-text);
  font-family: var(--dsc-font-code);
  font-size: var(--dsc-preview-code-size);
  line-height: var(--dsc-preview-code-line-height);
  scrollbar-width: thin;
  scrollbar-color: var(--dsc-border) transparent;
}

/* A fenced block arrives inside the host's own card (data-code-wrap): a
   language banner, then the scrolling body. The card owns the frame, so the
   pre inside it must not draw a second border and a second fill — one block,
   one edge. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] [data-code-wrap] {
  box-sizing: border-box;
  margin: 16px 0;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-code-radius);
  background: var(--dsc-code-bg);
  overflow: hidden;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] [data-code-wrap] > :first-child {
  box-sizing: border-box;
  min-height: 28px;
  padding: 0 6px 0 12px;
  border-bottom: 1px solid var(--dsc-border);
  background: var(--dsc-control);
  color: var(--dsc-muted);
  font: 500 11px/28px var(--dsc-font-code);
  letter-spacing: 0.02em;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] [data-code-wrap] > :first-child button {
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsc-muted);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] [data-code-wrap] > :first-child button:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] [data-code-wrap] pre {
  margin: 0;
  padding: 12px 14px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] pre code {
  color: inherit;
  font: inherit;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] table {
  box-sizing: border-box;
  width: 100%;
  margin: 16px 0;
  border-collapse: collapse;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-table-radius);
  overflow: hidden;
  font-size: 13px;
  line-height: 20px;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] :is(th, td) {
  padding: 8px 10px;
  border: 1px solid var(--dsc-border);
  text-align: left;
  vertical-align: top;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] th {
  background: var(--dsc-control);
  color: var(--dsc-text);
  font-weight: 600;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] img {
  max-width: 100%;
  height: auto;
  border-radius: var(--dsc-radius);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] input[type="checkbox"] {
  margin-right: 6px;
  accent-color: var(--dsc-accent);
}

/* The host parks its table-of-contents toggle at the surface's top corner. It
   is a real control, so it keeps a hit area and a hover state instead of
   floating as a bare glyph over the first heading. Sticky with no height: the
   bar follows the scroll without taking a row from the document. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] [class*="tocBar"] {
  position: sticky;
  inset-block-start: 0;
  z-index: 1;
  display: flex;
  justify-content: flex-end;
  height: 0;
  padding-block-start: 6px;
  pointer-events: none;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] [class*="tocBar"] button {
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid var(--dsc-border);
  border-radius: 6px;
  background: var(--dsc-surface);
  color: var(--dsc-muted);
  pointer-events: auto;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-md-surface] [class*="tocBar"] button:hover {
  border-color: var(--dsc-border-strong);
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

/* A large file reports its own progress: the host's bare "loading" line gets
   the pane's quiet voice instead of full-strength body text in the middle of
   an empty document. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorPlaceholder"] {
  color: var(--dsc-text-placeholder);
  font: 400 12px/18px var(--dsc-font-ui);
}

/* The source editor keeps the same reading measure and the panel's own quiet
   gutter, so preview and edit are two views of one document. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-native-tab-host] .cm-editor {
  background: var(--dsc-surface);
  color: var(--dsc-text);
  font-family: var(--dsc-font-code);
  font-size: var(--dsc-preview-code-size);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-native-tab-host] .cm-scroller {
  line-height: var(--dsc-preview-code-line-height);
  scrollbar-width: thin;
  scrollbar-color: var(--dsc-border) transparent;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-native-tab-host] .cm-gutters {
  border-right: 1px solid var(--dsc-border);
  background: var(--dsc-sidebar);
  color: var(--dsc-muted);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-native-tab-host] .cm-activeLine {
  background: color-mix(in srgb, var(--dsc-accent) 6%, transparent);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-native-tab-host] .cm-selectionBackground {
  background: color-mix(in srgb, var(--dsc-accent) 22%, transparent) !important;
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-dsh-native-tab-host] .cm-cursor {
  border-left-color: var(--dsc-accent);
}

/* --- the pane's own chrome ---------------------------------------------- */

/* With one document open the strip holds a single tab, so it shows the whole
   name instead of truncating at the strip's default cap. */
body[data-dsh-deepclaude] [data-sidebar-right-panel][data-dsc-file-open="true"] [data-dockkit-tab] {
  max-width: none;
}

/* The document sits on the pane's canvas: a preview page keeps its own edge
   instead of bleeding into the header. */
body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorMain"] {
  background: var(--dsc-canvas);
}

/* --- the host's own Files tab, when Better Sidebar is not installed ------- */

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-files-root] {
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-files-root] > div:not([data-files-body]) {
  box-sizing: border-box;
  min-height: var(--dsc-file-header-height);
  padding: 6px 10px;
  border-bottom: 1px solid var(--dsc-border);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-files-body] [data-files-entry] > :is(button, span) {
  box-sizing: border-box;
  min-height: var(--dsc-file-row-height);
  border-radius: 5px;
  color: var(--dsc-text-secondary);
  font: 400 12px/18px var(--dsc-font-ui);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-files-body] [data-files-entry] > button:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-document-preview] {
  background: var(--dsc-surface);
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-textpreview-body] {
  padding: 22px max(24px, calc((100% - 720px) / 2)) 48px;
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
  font-size: var(--dsc-preview-font-size);
  line-height: var(--dsc-preview-line-height);
}

body[data-dsh-deepclaude] [data-sidebar-right-panel] [data-textpreview-line] {
  font-family: var(--dsc-font-code);
  font-size: var(--dsc-preview-code-size);
  line-height: var(--dsc-preview-code-line-height);
}

@media (prefers-reduced-motion: reduce) {
  body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="explorerRow"],
  body[data-dsh-deepclaude] [data-sidebar-right-panel] [class*="editorHeader"] > button {
    transition: none;
  }
}
`

/** Styles the real right-sidebar file editor; no tab, viewer or node ownership. */
export const rightFilesFeature: ThemeFeature = {
  id: 'right-files',
  install(env) {
    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-right-files-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)
    env.cleanup.add(() => style.remove())
    env.cleanup.add(mountFileWorkbench(env.document, error => {
      env.logger.error('right files: workbench observer failed', error)
    }))
  },
}
