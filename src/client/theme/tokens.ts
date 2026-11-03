import { SIDEBAR_CSS } from './sidebar.ts'
import { COMPOSER_CSS } from './composer.ts'

export const THEME_TOKENS_ATTRIBUTE = 'data-dsc-theme-tokens'
export const BASE_TOKENS_ATTRIBUTE = 'data-dsc-base-tokens'
export const DEFAULT_ACCENT = '#4d6bfe'
export const DEFAULT_RADIUS = 8
export const DEFAULT_FONT = ''

/**
 * The only source of theme color literals. The variable sheet stays installed
 * while the theme is disabled so the DeepClaude settings page keeps its palette;
 * the shell sheet is the visual layer and is removed on disable.
 */
export const TOKEN_VARIABLES_CSS = `
body[data-dsh-deepclaude] {
  --dsc-accent: #4d6bfe;
  --dsc-canvas: #fcfcfb;
  --dsc-sidebar: #fbfbf9;
  --dsc-surface: #ffffff;
  --dsc-text: #1f1f1f;
  --dsc-muted: #6b6b6b;
  --dsc-text-secondary: #6b6b6b;
  --dsc-text-placeholder: #8a8a8a;
  --dsc-border: #e6e6e6;
  --dsc-border-strong: #d4d4d4;
  --dsc-hover: #f5f5f4;
  --dsc-selected: #edece8;
  --dsc-control: #f0f0ef;
  --dsc-code-bg: #f3f3f3;
  --dsc-effort-knob: #ffffff;
  --dsc-effort-pixel-left: 203 216 255;
  --dsc-effort-pixel-mid: 111 139 255;
  --dsc-effort-pixel-peak: 255 255 255;
  --dsc-shadow: rgb(31 30 27 / 8%);
  --dsc-shadow-soft: rgb(31 30 27 / 4%);
  --dsc-shadow-popover: 0 12px 32px rgb(31 30 27 / 16%), 0 2px 6px rgb(31 30 27 / 5%);
  --dsc-danger: #b8564f;
  --dsc-focus: #4d6bfe;
  --dsc-font-ui: "Söhne", "Styrene B", "Geist", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --dsc-font-code: "Söhne Mono", "Geist Mono", "SF Mono", "JetBrains Mono", ui-monospace, monospace;
  --dsc-radius: 8px;
  --dsc-panel-inset: 8px;
  --dsc-panel-radius: 12px;
  --dsc-panel-border: #e3e2df;
  --dsc-panel-shadow: 0 1px 3px var(--dsc-shadow-soft), 0 6px 16px var(--dsc-shadow);
  --dsc-row-padding: 10px;
  --dsc-composer-width: 770px;
  --dsc-composer-min-height: 42px;
  --dsc-composer-radius: 13px;
  --dsc-composer-padding-block: 8px;
  --dsc-composer-padding-inline: 14px;
  --dsc-composer-row-gap: 4px;
  --dsc-composer-bottom-gap: 5px;
  --dsc-composer-shadow: 0 4px 12px var(--dsc-shadow-soft), 0 1px 3px var(--dsc-shadow-soft);
  --dsc-control-row-height: 28px;
  --dsc-chip-height: 20px;
  --dsc-chip-radius: 6px;
  --dsc-chip-gap: 6px;
  --dsc-chip-padding-inline: 7px;
  --dsc-transcript-line-height: 20px;
  --dsc-code-radius: 10px;
  --dsc-table-radius: 10px;
  --dsc-send-size: 24px;
  --dsc-context-reserve: 30px;
  --dsc-context-size: 20px;
  --dsc-context-inset: 4px;
  --dsc-popover-radius: 12px;
  --dsc-file-panel-radius: 14px;
  --dsc-file-panel-inset: 8px;
  --dsc-file-header-height: 40px;
  --dsc-file-strip-height: 44px;
  --dsc-file-row-height: 24px;
  --dsc-preview-font-size: 14px;
  --dsc-preview-line-height: 22px;
  --dsc-preview-code-size: 12px;
  --dsc-preview-code-line-height: 19px;
}

body[data-dsh-deepclaude] :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}

body[data-dsh-deepclaude][data-dsc-density="compact"] {
  --dsc-row-padding: 6px;
}

body[data-dsh-deepclaude][data-ds-dark-theme] {
  --dsc-accent: #7f9bff;
  --dsc-canvas: #151515;
  --dsc-sidebar: #1b1b1b;
  --dsc-surface: #202020;
  --dsc-text: #f2f2f2;
  --dsc-muted: #a8a8a8;
  --dsc-text-secondary: #b4b4b4;
  --dsc-text-placeholder: #8f8f8f;
  --dsc-border: #333333;
  --dsc-border-strong: #474747;
  --dsc-hover: #282828;
  --dsc-selected: #303030;
  --dsc-control: #2a2a2a;
  --dsc-code-bg: #2a2a2a;
  --dsc-effort-knob: #ffffff;
  --dsc-effort-pixel-left: 51 66 120;
  --dsc-effort-pixel-mid: 118 144 255;
  --dsc-effort-pixel-peak: 255 255 255;
  --dsc-shadow: rgb(0 0 0 / 35%);
  --dsc-shadow-soft: rgb(0 0 0 / 20%);
  --dsc-shadow-popover: 0 14px 36px rgb(0 0 0 / 45%), 0 2px 8px rgb(0 0 0 / 24%);
  --dsc-panel-border: #3d3d3d;
  --dsc-panel-shadow: 0 1px 3px var(--dsc-shadow-soft), 0 6px 16px var(--dsc-shadow);
  --dsc-danger: #e08c83;
  --dsc-focus: #7f9bff;
  --dsc-composer-shadow: 0 4px 14px var(--dsc-shadow-soft), 0 1px 3px var(--dsc-shadow-soft);
}
`

export const SHELL_CSS = `
body[data-dsh-deepclaude] {
  background: var(--dsc-canvas);
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] {
  background: var(--dsc-sidebar);
  border-inline-end: 1px solid var(--dsc-border);
  font-family: var(--dsc-font-ui);
}

body[data-dsh-deepclaude] [data-slot="main"],
body[data-dsh-deepclaude] [data-slot="main.conversation"] {
  background: var(--dsc-canvas);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-slot="conversation.header"],
body[data-dsh-deepclaude] [data-slot="conversation.session.header"] {
  border-bottom: 1px solid var(--dsc-border);
}

body[data-dsh-deepclaude] [data-slot="conversation.composer.bar"] {
  background: transparent;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

body[data-dsh-deepclaude] [data-slot="conversation.input.model"] button,
body[data-dsh-deepclaude] [data-slot="conversation.input.permission"] button {
  color: var(--dsc-text-secondary);
  font-family: var(--dsc-font-ui);
}

/* A host component's own display rule must not defeat the hidden native seat. */
body[data-dsh-deepclaude] [data-slot^="conversation.input."] > [hidden] {
  display: none !important;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] button:hover {
  background: var(--dsc-hover);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [aria-current],
body[data-dsh-deepclaude] [data-slot="sidebar"] [data-active="true"],
body[data-dsh-deepclaude] [data-slot="sidebar"] [data-selected="true"] {
  background: var(--dsc-selected);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-slot="conversation.header"] [aria-selected="true"],
body[data-dsh-deepclaude] [data-slot="conversation.session.header"] [aria-selected="true"] {
  color: var(--dsc-accent);
  border-color: var(--dsc-accent);
}

body[data-dsh-deepclaude] [data-dsc-edit-sidebar] {
  margin: 4px 8px;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-radius);
  padding: 4px 8px;
  background: transparent;
  color: var(--dsc-muted);
  font-family: var(--dsc-font-ui);
  font-size: 11px;
  cursor: pointer;
}

body[data-dsh-deepclaude] [data-dsc-edit-sidebar]:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-slot="rightbar"],
body[data-dsh-deepclaude] [data-slot="shell.bottom"] {
  background: var(--dsc-sidebar);
  border-color: var(--dsc-border);
}
`

export const TOKENS_CSS = TOKEN_VARIABLES_CSS + SHELL_CSS + SIDEBAR_CSS + COMPOSER_CSS
