import { SIDEBAR_CSS } from './sidebar.ts'
import { COMPOSER_CSS } from './composer.ts'

export const THEME_TOKENS_ATTRIBUTE = 'data-dsc-theme-tokens'
export const BASE_TOKENS_ATTRIBUTE = 'data-dsc-base-tokens'
export const DEFAULT_ACCENT = '#4d6bfe'
export const DEFAULT_RADIUS = 8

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
  /* The one hairline between the sidebar and the conversation. */
  --dsc-divider: #e2e2e1;
  --dsc-hover: #f5f5f4;
  --dsc-selected: #edece8;
  --dsc-control: #f0f0ef;
  /* View tabs capsule: the track sits a shade below the control fill so the
     white selected pill reads as raised; hover is the step in between. The
     edge is the one continuous hairline that makes the capsule's end caps
     legible against the page, which a fill this close to the canvas cannot do
     on its own. */
  --dsc-segment-track: #ebebe9;
  --dsc-segment-pill: #ffffff;
  --dsc-segment-hover: #e7e7e5;
  --dsc-segment-edge: rgb(0 0 0 / 14%);
  --dsc-segment-ink: #6b6b6b;
  --dsc-segment-ink-active: #1f1f1f;
  --dsc-code-bg: #f3f3f3;
  --dsc-account-card-fill: rgb(255 255 255 / 82%);
  --dsc-account-card-border: rgb(255 255 255 / 72%);
  --dsc-account-card-highlight: rgb(255 255 255 / 88%);
  --dsc-account-card-shadow: 0 14px 34px rgb(39 55 94 / 12%), 0 1px 2px rgb(39 55 94 / 6%);
  --dsc-account-glow-accent: rgb(77 107 254 / 18%);
  --dsc-account-glow-cool: rgb(93 215 190 / 14%);
  --dsc-account-glow-warm: rgb(247 190 148 / 12%);
  --dsc-account-card-ink: #24282f;
  --dsc-account-card-secondary: #666b76;
  --dsc-account-card-rule: rgb(83 99 128 / 28%);
  --dsc-account-avatar-shadow: 0 2px 7px rgb(39 55 94 / 14%);
  --dsc-account-control-fill: rgb(255 255 255 / 36%);
  --dsc-account-control-border: rgb(255 255 255 / 60%);
  --dsc-account-control-hover: rgb(255 255 255 / 68%);
  --dsc-account-control-ink: #444a55;
  --dsc-account-focus: #4d6bfe;
  --dsc-account-danger: #b8564f;
  --dsc-account-danger-fill: rgb(255 241 239 / 64%);
  --dsc-account-danger-border: rgb(184 86 79 / 18%);
  --dsc-effort-knob: #ffffff;
  --dsc-effort-pixel-left: 203 216 255;
  --dsc-effort-pixel-mid: 111 139 255;
  --dsc-effort-pixel-peak: 255 255 255;
  /* Effort tier text: the top tier reuses the slider's end color (accent);
     the tiers below it walk a light warm-to-cool ladder. */
  --dsc-effort-tier-orange: #d1873c;
  --dsc-effort-tier-yellow: #b8922a;
  --dsc-effort-tier-pink: #cd6b9f;
  --dsc-effort-tier-purple: #9379d4;
  --dsc-effort-tier-cyan: #459aa6;
  /* Context ring tones: calm below 40%, warning below 80%, hot above. */
  --dsc-context-low: #5aa860;
  --dsc-context-mid: #c19a22;
  --dsc-context-high: #cc5449;
  /* Peak-rate meter tones and composer model-seat polish. */
  --dsc-meter-peak: #a4621d;
  --dsc-meter-valley: #3d7550;
  --dsc-model-divider: rgb(22 22 22 / 5%);
  --dsc-model-hover: rgb(22 22 22 / 7%);
  --dsc-clear-glow-opacity: 0.42;
  --dsc-model-ink-opacity: 0.72;
  --dsc-model-ink-hover-opacity: 1;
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

  /* Right panel: ported 1:1 from dsh-claude-desktop-theme (values verbatim). */
  --dsc-rp-accent: #4b76ce;
  --dsc-rp-border: #e3e3e1;
  --dsc-rp-browser-canvas: #f7f7f7;
  --dsc-rp-browser-dot: #d1d0ce;
  --dsc-rp-canvas: #fcfcfb;
  --dsc-rp-card: #ffffff;
  --dsc-rp-chip-radius: 6px;
  --dsc-rp-file-close-hover: #d9d9d9;
  --dsc-rp-file-close-pressed: #cecece;
  --dsc-rp-file-tab-hover: #f2f2f2;
  --dsc-rp-file-tab-selected: #e6e6e6;
  --dsc-rp-files-chip-ink: #304e91;
  --dsc-rp-files-field-height: 26px;
  --dsc-rp-files-glyph-size: 16px;
  --dsc-rp-files-ink: #0b0b0b;
  --dsc-rp-files-row-height: 24px;
  --dsc-rp-font-ui: var(--dsc-font-ui);
  --dsc-rp-hover: #f0f0ee;
  --dsc-rp-icon-chevron-right: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none'%3E%3Cpath d='M6 12L9.29289 8.70711C9.68342 8.31658 9.68342 7.68342 9.29289 7.29289L6 4' stroke='black'/%3E%3C/svg%3E");
  --dsc-rp-icon-files-list: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cg fill='black'%3E%3Crect x='6' y='6.5' width='2' height='2' rx='.5'/%3E%3Crect x='9.5' y='6.5' width='8' height='2' rx='.5'/%3E%3Crect x='6' y='11' width='2' height='2' rx='.5'/%3E%3Crect x='9.5' y='11' width='8' height='2' rx='.5'/%3E%3Crect x='6' y='15.5' width='2' height='2' rx='.5'/%3E%3Crect x='9.5' y='15.5' width='8' height='2' rx='.5'/%3E%3C/g%3E%3C/svg%3E");
  --dsc-rp-icon-folder: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none'%3E%3Cpath d='M1.50439 3.11059C1.50439 2.55831 1.95211 2.1106 2.50439 2.1106H5.43389C5.67773 2.1106 5.91318 2.19969 6.09593 2.36113L7.71649 3.79265C7.89924 3.95409 8.1347 4.04319 8.3785 4.04319H13.4958C14.0481 4.04319 14.4958 4.4909 14.4958 5.04319V12.8894C14.4958 13.4417 14.0481 13.8894 13.4958 13.8894H2.50439C1.95211 13.8894 1.50439 13.4417 1.50439 12.8894V4.04319V3.11059Z' stroke='black'/%3E%3C/svg%3E");
  --dsc-rp-icon-more: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none'%3E%3Cpath d='M8 4C8.55228 4 9 3.55228 9 3C9 2.44772 8.55228 2 8 2C7.44772 2 7 2.44772 7 3C7 3.55228 7.44772 4 8 4Z' fill='black'/%3E%3Cpath d='M8 9C8.55228 9 9 8.55228 9 8C9 7.44772 8.55228 7 8 7C7.44772 7 7 7.44772 7 8C7 8.55228 7.44772 9 8 9Z' fill='black'/%3E%3Cpath d='M8 14C8.55228 14 9 13.55228 9 13C9 12.44772 8.55228 12 8 12C7.44772 12 7 12.44772 7 13C7 13.55228 7.44772 14 8 14Z' fill='black'/%3E%3C/svg%3E");
  --dsc-rp-icon-plus: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none'%3E%3Cpath d='M8 2V14' stroke='black'/%3E%3Cpath d='M2 8H14' stroke='black'/%3E%3C/svg%3E");
  --dsc-rp-icon-search: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none'%3E%3Ccircle cx='6.6' cy='6.6' r='4.6' stroke='black'/%3E%3Cpath d='M9.9 9.9L13.9 13.9' stroke='black' stroke-linecap='round'/%3E%3C/svg%3E");
  --dsc-rp-radius-row: 8px;
  --dsc-rp-right-panel-border: #d7d7d6;
  --dsc-rp-right-panel-glyph-bg: #d3e2f9;
  --dsc-rp-right-panel-glyph-size: 24px;
  --dsc-rp-right-panel-gutter: 8px;
  --dsc-rp-right-panel-inset: 8px;
  --dsc-rp-right-panel-radius: var(--dsc-panel-radius);
  --dsc-rp-right-panel-shadow: 0 1px 3px rgb(0 0 0 / 4%), 0 5px 14px rgb(0 0 0 / 8%);
  --dsc-rp-right-panel-strip-height: 32px;
  --dsc-rp-right-panel-tab-ink: #52514f;
  --dsc-rp-text: #1f1f1d;
  --dsc-rp-text-muted: #8f8f8a;
  --dsc-rp-text-placeholder: #89877f;
  --dsc-rp-track: #f3f3f2;
  --dsc-rp-view-menu-border: #d7d7d6;
  --dsc-rp-view-menu-hover: #f5f5f5;
  --dsc-rp-view-menu-muted: #9b9994;
  --dsc-rp-view-menu-radius: 10px;
  --dsc-rp-view-menu-shadow: 0 1px 3px rgba(0, 0, 0, .08), 0 8px 20px rgba(0, 0, 0, .12), 0 16px 32px rgba(0, 0, 0, .06);
  --dsc-rp-view-menu-text: #0b0b0b;

  /* Conversation transcript: ported 1:1 from dsh-claude-desktop-theme (values verbatim). */
  --dsc-tx-border: #e3e3e1;
  --dsc-tx-canvas: #fcfcfb;
  --dsc-tx-card: #ffffff;
  --dsc-tx-code-radius: 12px;
  /* Command tone: the command's own name and its arguments, as the reference paints them. */
  --dsc-tx-command-argument: #159d36;
  --dsc-tx-command-name: #087cff;
  --dsc-tx-composer-radius: 13px;
  --dsc-tx-composer-width: 770px;
  --dsc-tx-dialog-shadow: 0 12px 24px rgba(0, 0, 0, .16), 0 2px 6px rgba(0, 0, 0, .08);
  --dsc-tx-edge-fade: 24px;
  --dsc-tx-font-code: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
  --dsc-tx-font-size-body: 14px;
  --dsc-tx-font-size-h1: 19px;
  --dsc-tx-font-size-h2: 18px;
  --dsc-tx-font-size-h3: 16px;
  --dsc-tx-font-size-muted: 13px;
  --dsc-tx-font-prose: "Source Serif 4", "Iowan Old Style", Palatino, Georgia, "PingFang SC", "Microsoft YaHei", sans-serif;
  --dsc-tx-font-ui: Geist, -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue",
    "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  --dsc-tx-font-weight-strong: 600;
  --dsc-tx-hover: #f0f0ee;
  --dsc-tx-inline-code-border: #e6e6e4;
  --dsc-tx-inline-code-fill: #f1f1f0;
  --dsc-tx-inline-code-text: #0f1115;
  --dsc-tx-link: #2b61b5;
  --dsc-tx-link-underline: #a7badd;
  --dsc-tx-raised: #f0f0ef;
  --dsc-tx-table-head-line: #d9d9d8;
  --dsc-tx-table-radius: 12px;
  --dsc-tx-text: #1f1f1d;
  --dsc-tx-text-inverse: #ffffff;
  --dsc-tx-text-muted: #8f8f8a;
  --dsc-tx-text-secondary: #6f6f6a;
  --dsc-tx-text-strong: #000000;
  --dsc-tx-to-bottom-size: 22px;
  --dsc-tx-transcript-line-height: 23px;
  --dsc-tx-view-menu-border: #d7d7d6;
  --dsc-tx-view-menu-shadow: 0 1px 3px rgba(0, 0, 0, .08), 0 8px 20px rgba(0, 0, 0, .12), 0 16px 32px rgba(0, 0, 0, .06);

  /* Blank-session usage card: the calendar cell, its gap and the five steps the
     heat scale reads. */
  --dsc-usage-weeks: 26;
  --dsc-usage-cell: 12px;
  --dsc-usage-gap: 3px;
  --dsc-usage-radius: 2px;
  --dsc-heat-empty: #f1f0ee;
  --dsc-heat-1: #dfe5ff;
  --dsc-heat-2: #b9c6ff;
  --dsc-heat-3: #8a9dfb;
  --dsc-heat-4: #4d6bfe;

  /* Usage card charts: the workspace ring, the input/output ring and the
     seven-day bars share one four-step series. */
  --dsc-chart-1: #7c5cfc;
  --dsc-chart-2: #5b6cf5;
  --dsc-chart-3: #2fb8a0;
  --dsc-chart-4: #e39a4a;
  --dsc-chart-cache: #b9b7b1;
}

body[data-dsh-deepclaude] :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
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
  --dsc-divider: #333333;
  --dsc-hover: #282828;
  --dsc-selected: #303030;
  --dsc-control: #2a2a2a;
  /* View tabs capsule, dark palette: the pill is lighter than the track, which
     is what keeps the selected view raised instead of recessed. The edge is a
     low-alpha white hairline: the end caps need a boundary, not another fill. */
  --dsc-segment-track: #262626;
  --dsc-segment-pill: #333333;
  --dsc-segment-hover: #2c2c2c;
  --dsc-segment-edge: rgb(255 255 255 / 14%);
  --dsc-segment-ink: #a3a3a3;
  --dsc-segment-ink-active: #f2f2f2;
  --dsc-code-bg: #2a2a2a;
  --dsc-effort-knob: #ffffff;
  --dsc-effort-pixel-left: 51 66 120;
  --dsc-effort-pixel-mid: 118 144 255;
  --dsc-effort-pixel-peak: 255 255 255;
  --dsc-effort-tier-orange: #f0aa63;
  --dsc-effort-tier-yellow: #e0c46b;
  --dsc-effort-tier-pink: #f0a0c8;
  --dsc-effort-tier-purple: #bba7f2;
  --dsc-effort-tier-cyan: #78c7d0;
  --dsc-context-low: #7ecb8b;
  --dsc-context-mid: #e3c25f;
  --dsc-context-high: #f28b7f;
  --dsc-meter-peak: #e2a45f;
  --dsc-meter-valley: #8cbf96;
  --dsc-model-divider: rgb(255 255 255 / 6%);
  --dsc-model-hover: rgb(255 255 255 / 8%);
  --dsc-clear-glow-opacity: 0.85;
  --dsc-shadow: rgb(0 0 0 / 35%);
  --dsc-shadow-soft: rgb(0 0 0 / 20%);
  --dsc-shadow-popover: 0 14px 36px rgb(0 0 0 / 45%), 0 2px 8px rgb(0 0 0 / 24%);
  --dsc-panel-border: #3d3d3d;
  --dsc-panel-shadow: 0 1px 3px var(--dsc-shadow-soft), 0 6px 16px var(--dsc-shadow);
  --dsc-danger: #e08c83;
  --dsc-focus: #7f9bff;
  --dsc-composer-shadow: 0 4px 14px var(--dsc-shadow-soft), 0 1px 3px var(--dsc-shadow-soft);

  /* Right panel, dark palette. */
  --dsc-rp-accent: #789be3;
  --dsc-rp-border: #383838;
  --dsc-rp-browser-canvas: #242423;
  --dsc-rp-browser-dot: #454542;
  --dsc-rp-canvas: #141414;
  --dsc-rp-card: #222222;
  --dsc-rp-file-close-hover: #484848;
  --dsc-rp-file-close-pressed: #484848;
  --dsc-rp-file-tab-hover: #303030;
  --dsc-rp-file-tab-selected: #353535;
  --dsc-rp-files-chip-ink: #789be3;
  --dsc-rp-files-ink: #e8e8e6;
  --dsc-rp-hover: #303030;
  --dsc-rp-right-panel-border: #484848;
  --dsc-rp-right-panel-glyph-bg: #2b3a55;
  --dsc-rp-right-panel-shadow: 0 1px 2px rgb(0 0 0 / 35%), 0 4px 10px rgb(0 0 0 / 35%);
  --dsc-rp-right-panel-tab-ink: #e8e8e6;
  --dsc-rp-text: #e8e8e6;
  --dsc-rp-text-muted: #999991;
  --dsc-rp-text-placeholder: #999991;
  --dsc-rp-track: #1e1e1e;
  --dsc-rp-view-menu-border: #383838;
  --dsc-rp-view-menu-hover: #353535;
  --dsc-rp-view-menu-muted: #999991;
  --dsc-rp-view-menu-shadow: 0 1px 3px rgba(0, 0, 0, .4), 0 8px 20px rgba(0, 0, 0, .3), 0 16px 32px rgba(0, 0, 0, .2);
  --dsc-rp-view-menu-text: #e8e8e6;

  /* Conversation transcript, dark palette. */
  --dsc-tx-border: #383838;
  --dsc-tx-canvas: #141414;
  --dsc-tx-card: #222222;
  --dsc-tx-command-argument: #8ccf91;
  --dsc-tx-command-name: #7db3ff;
  --dsc-tx-dialog-shadow: 0 12px 24px rgba(0, 0, 0, .4), 0 2px 6px rgba(0, 0, 0, .25);
  --dsc-tx-hover: #303030;
  --dsc-tx-inline-code-border: #34383f;
  --dsc-tx-inline-code-fill: #35332f;
  --dsc-tx-inline-code-text: #eef1f8;
  --dsc-tx-link: #86b0e8;
  --dsc-tx-link-underline: #4a5c76;
  --dsc-tx-raised: #2c2c2c;
  --dsc-tx-table-head-line: #484848;
  --dsc-tx-text: #e8e8e6;
  --dsc-tx-text-inverse: #000000;
  --dsc-tx-text-muted: #999991;
  --dsc-tx-text-secondary: #b5b5ad;
  --dsc-tx-text-strong: #ffffff;
  --dsc-tx-view-menu-border: var(--dsc-tx-border);
  --dsc-tx-view-menu-shadow: 0 1px 3px rgba(0, 0, 0, .4), 0 8px 20px rgba(0, 0, 0, .3), 0 16px 32px rgba(0, 0, 0, .2);

  /* Usage card, dark palette: the empty cell keeps the card's own surface. */
  --dsc-heat-empty: #262626;
  --dsc-heat-1: #23305c;
  --dsc-heat-2: #33447f;
  --dsc-heat-3: #4a60ad;
  --dsc-heat-4: #7f9bff;
  --dsc-chart-1: #a291ff;
  --dsc-chart-2: #8494ff;
  --dsc-chart-3: #4fd2b8;
  --dsc-chart-4: #f0b26b;
  --dsc-chart-cache: #77756f;
}
`

export const SHELL_CSS = `
body[data-dsh-deepclaude] {
  background: var(--dsc-canvas);
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
}

/*
 * Claude Desktop rules the sidebar off from the conversation with one hairline.
 * The host draws that rule itself on macOS; its Windows frame drops both column
 * borders, and a border on the slot anchor could never paint, because the host
 * renders every slot anchor as display:contents. The sidebar's own column takes
 * the border, so the Composer's sticky seat cannot paint over it, and the frame
 * carries the same line up through the titlebar strip — the band above the
 * columns — at the width the host publishes while the splitter is dragged.
 */
html[data-windows-titlebar] body[data-dsh-deepclaude] [data-slot="root"] > div:not([data-sidebar-collapsed]) [class*="_sidebarCol"] {
  border-inline-end: 1px solid var(--dsc-divider);
}

html[data-windows-titlebar] body[data-dsh-deepclaude] [data-slot="root"] > div:not([data-sidebar-collapsed])::after {
  content: "";
  position: absolute;
  top: 0;
  height: var(--dsh-windows-titlebar-height, 40px);
  inset-inline-start: calc(var(--dsh-windows-sidebar-width, 280px) - 1px);
  width: 1px;
  background: var(--dsc-divider);
  pointer-events: none;
}

body[data-dsh-deepclaude] [data-slot="main"],
body[data-dsh-deepclaude] [data-slot="main.conversation"] {
  background: var(--dsc-canvas);
  color: var(--dsc-text);
}

/*
 * The host's fullscreen right panel is an overlay: it keeps the wide-screen
 * centre track in place so closing the panel does not reflow the conversation.
 * The Composer seat is a promoted sticky layer, so the centre can otherwise
 * keep painting above the overlay after the fullscreen switch. Hide only its
 * paint and hit testing while the host's marker is present; visibility keeps
 * the conversation's layout and scroll state for the return.
 */
body[data-dsh-deepclaude] [data-rightbar-fullscreen]:has([data-sidebar-right-panel][data-sidebar-right-open]) > [class*="_centerCol"] {
  visibility: hidden;
  pointer-events: none;
}

/*
 * The workbench keeps the sidebar's fill, so the frame reads as one surface
 * instead of a white page between two tinted columns. The fill is the host's
 * own sidebar token, which switches with the host theme; the Composer's input
 * face (--dsc-surface) and the right panel's canvas (--dsc-rp-*) keep their own
 * tokens, so only the page behind them changes. --dsc-tx-canvas follows the
 * same fill, so the transcript's edge fades end on it instead of on a slightly
 * different white.
 */
body[data-dsh-deepclaude] [data-slot="main.conversation"] {
  --dsc-workbench: var(--dsw-specific-sidebar-fill, var(--dsc-sidebar));
  --dsc-tx-canvas: var(--dsc-workbench);
}

body[data-dsh-deepclaude] [data-slot="main.conversation"] > [class*="_root"] {
  background: var(--dsc-workbench);
}

/*
 * The sticky Composer seat fades the transcript out into the host's own page
 * fill, --dsw-alias-bg-base — white in the light theme — so on the tinted
 * workbench the bottom of a scrolled session ends in a paler band than the page
 * behind it. End that same fade on the fill the page actually uses: same 36px
 * ramp, same geometry, only the colour follows the workbench.
 */
body[data-dsh-deepclaude] [data-slot="main.conversation"] [data-phase="active"] [data-composer-seat],
body[data-dsh-deepclaude] [data-slot="main.conversation"] [data-content-phase="active"] [data-composer-seat] {
  background: linear-gradient(180deg, transparent 0px, var(--dsc-workbench) 36px);
}

/*
 * The same alias fills the header of an expanded reasoning row: the host pins it
 * sticky and paints it with --dsw-alias-bg-base, so a 思考 title strip reads as a
 * white band over the tinted workbench once it is opened. Repaint only that
 * strip with the page it sits on; the host keeps its own sticky behaviour and the
 * rule stays inside the main conversation slot, so previews elsewhere keep the
 * host fill.
 */
body[data-dsh-deepclaude] [data-slot="main.conversation"] [data-variant="think"][data-expanded] [data-disclosure-header] {
  background: var(--dsc-workbench);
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
