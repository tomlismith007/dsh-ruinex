export const THEME_TOKENS_ATTRIBUTE = 'data-dsc-theme-tokens'
export const BASE_TOKENS_ATTRIBUTE = 'data-dsc-base-tokens'
export const DEFAULT_ACCENT = '#4d6bfe'
export const DEFAULT_RADIUS = 8

/**
 * The only source of theme color literals. The variable sheet stays installed
 * while the theme is disabled so the Ruinex settings page keeps its palette;
 * the shell sheet is the visual layer and is removed on disable.
 */
export const TOKEN_VARIABLES_CSS = `
@font-face {
  font-family: 'JetBrains Mono';
  src: url('/api/dsh-ruinex/fonts/JetBrainsMonoVariable.woff2') format('woff2');
  font-weight: 100 800;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: 'JetBrains Mono';
  src: url('/api/dsh-ruinex/fonts/JetBrainsMonoItalicVariable.woff2') format('woff2');
  font-weight: 100 800;
  font-style: italic;
  font-display: swap;
}

@font-face {
  font-family: 'Ruinex Inter';
  src: url('/api/dsh-ruinex/fonts/InterVariable.woff2') format('woff2');
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
  unicode-range: U+000D, U+0020-007E, U+00A0-017F, U+0192, U+01CD-01D4, U+01E2-01EB, U+01F4-01FF, U+0218-021B, U+0227, U+022F-0237, U+0245, U+0259, U+028C, U+02B0-02BC, U+02C6-02C7, U+02CD, U+02D8-02DD, U+02E1-02E3, U+0300-0304, U+0306-0313, U+0323-0328, U+0331, U+03A9, U+03C0, U+1D37-1D39, U+1D43-1D5B, U+1D9C-1DA0, U+1DBB, U+1E02-1EF3, U+2002-200B, U+2012-2015, U+2018-2022, U+2026, U+2030-2034, U+2039-203D, U+2044, U+2070-208E, U+20AC, U+2122, U+2153-215F, U+2190-2193, U+2196-2199, U+2202, U+2206, U+220F, U+2211-2212, U+221A, U+221E, U+222B, U+2248, U+2260, U+2264-2265, U+2329-232A, U+25CA, U+25E6, U+2E18, U+2E3A-2E3B, U+FB01-FB02;
}

@font-face {
  font-family: 'Ruinex Noto Serif';
  src: url('/api/dsh-ruinex/fonts/NotoSerifVariable.woff2') format('woff2');
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
  unicode-range: U+0020-007E, U+00A0-00B4, U+00B6-017F, U+01CD-01D4, U+01E2-01EB, U+01F4-01FF, U+0218-021B, U+0227, U+022F-0237, U+0245, U+0259, U+028C, U+02B0-02BC, U+02C6-02C7, U+02CD, U+02D8-02DD, U+02E1-02E3, U+0300-0304, U+0306-0313, U+0323-0328, U+0331, U+1D37-1D39, U+1D43-1D5B, U+1D9C-1DA0, U+1DBB, U+1E02-1EF3, U+2002-200B, U+2012-2015, U+2018-2022, U+2026, U+2030-2034, U+2039-203D, U+2044, U+2070-208E, U+20AC, U+2122, U+2153-215F, U+2212, U+2329-232A, U+25E6, U+2E18, U+2E3A-2E3B, U+E101-E116, U+FB00-FB04;
}

@font-face {
  font-family: 'Ruinex Symbols';
  src: url('/api/dsh-ruinex/fonts/JetBrainsMonoVariable.woff2') format('woff2');
  font-weight: 100 800;
  font-style: normal;
  font-display: swap;
  unicode-range: U+00A7, U+2190-21FF, U+2200-22FF;
}

body[data-dsh-ruinex] {
  --dsc-accent: #4d6bfe;
  --dsc-deepseek-blue: #4d6bfe;
  --dsc-canvas: #eeeef1;
  --dsc-sidebar: #eeeef1;
  --kl-bg: var(--dsc-sidebar);
  --dsc-workbench: #ffffff;
  --dsc-surface: #ffffff;
  --dsc-text: #18181b;
  --dsc-muted: #65656f;
  --dsc-text-secondary: #52525b;
  --dsc-text-placeholder: #65656f;
  --dsc-border: #e3e3e8;
  --dsc-border-strong: #d4d4dc;
  --dsc-hairline: rgb(24 24 27 / 8%);
  --dsc-divider: #e3e3e8;
  --dsc-hover: #e9e9ee;
  --dsc-selected: #e4e4ea;
  --dsc-control: #eeeef2;
  --dsc-btn-surface: #ffffff;
  --dsc-btn-border: rgb(24 24 27 / 10%);
  --dsc-btn-shadow: 0 1px 2px rgb(24 24 27 / 5%);
  /* Account dock card & day/night procedural stage tokens (light). */
  --dsc-account-bg: #ffffff;
  --dsc-account-ink: #000000;
  --dsc-account-ink-muted: rgb(0 0 0 / 58%);
  --dsc-account-tint: color-mix(in oklab, var(--dsc-account-ink) 5.5%, transparent);
  --dsc-account-thumb: #ffffff;
  --dsc-account-thumb-shadow: 0 1px 2px rgb(0 0 0 / 8%), 0 0 0 0.5px rgb(0 0 0 / 8%);
  --dsc-account-shadow: 0 0 0 0.5px rgb(0 0 0 / 12%), 0 2px 4px rgb(0 0 0 / 3%), 0 12px 28px -6px rgb(0 0 0 / 10%);
  --dsc-stage-dawn-glow: 255 196 108;
  --dsc-stage-dawn-mid: 255 224 166;
  --dsc-stage-dawn-sky: 176 210 255;
  --dsc-stage-sun-core: 255 251 236;
  --dsc-stage-sun-mid: 255 210 118;
  --dsc-stage-sun-edge: 244 166 68;
  --dsc-stage-dawn-ridge-far: 138 164 216;
  --dsc-stage-dawn-ridge-warm: 218 186 146;
  --dsc-stage-dawn-ridge-near: 154 170 208;
  --dsc-stage-dawn-ridge-rim: 255 244 222;
  --dsc-stage-dawn-cloud: 255 255 255;
  --dsc-stage-dawn-bird: 72 86 118;
  --dsc-stage-night-glow: 122 152 255;
  --dsc-stage-night-mid: 58 80 184;
  --dsc-stage-night-deep: 24 30 62;
  --dsc-stage-moon-top: 255 255 255;
  --dsc-stage-moon-mid: 226 234 255;
  --dsc-stage-moon-edge: 169 191 252;
  --dsc-stage-star-core: 244 248 255;
  --dsc-stage-star-halo: 162 192 255;
  --dsc-stage-night-ridge-far: 56 72 132;
  --dsc-stage-night-ridge-far-end: 78 102 184;
  --dsc-stage-night-ridge-near: 26 32 56;
  --dsc-stage-night-ridge-near-end: 38 48 86;
  --dsc-stage-night-ridge-rim: 198 218 255;
  --dsc-accent-soft: #eef2ff;
  --dsc-accent-ink: #2740b5;
  --dsc-scrim: rgb(15 17 21 / 32%);
  --dsc-danger-hover: #fdf1f0;
  /* View tabs capsule: the track sits a shade below the white card so the
     white selected pill reads as raised; hover is the step in between. The
     edge is one continuous low-alpha hairline framing both capsule ends. */
  --dsc-segment-track: #f0f0f3;
  --dsc-segment-pill: #ffffff;
  --dsc-segment-hover: #e7e7ec;
  --dsc-segment-edge: rgb(24 24 27 / 9%);
  --dsc-segment-ink: #52525b;
  --dsc-segment-ink-active: #111114;
  --dsc-code-bg: #f3f3f5;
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
  --dsc-font-ui: 'Ruinex Inter', 'Ruinex Symbols', -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif;
  --dsc-font-code: 'JetBrains Mono', ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "PingFang SC", "Microsoft YaHei UI", monospace;
  --dsc-radius: 8px;
  --dsc-shell-top: 4px;
  --dsc-shell-gutter: 6px;
  --dsc-shell-bottom: 6px;
  --dsc-rail-width: 48px;
  --dsc-header-row-height: calc(var(--dsc-wco-height, var(--dsh-windows-titlebar-height, 40px)) - 2 * var(--dsc-shell-top, 4px));
  --dsc-header-bottom-pad: 0px;
  --dsc-header-height: calc(var(--dsc-header-row-height) + var(--dsc-header-bottom-pad));
  --dsc-wco-inset: calc(var(--dsc-wco-width, 140px) - var(--dsc-shell-gutter, 6px) + 2px);
  --dsc-panel-inset: 6px;
  --dsc-panel-radius: 12px;
  --dsc-panel-border: #dfdfe6;
  --dsc-panel-shadow: none;
  --dsc-row-padding: 10px;
  --dsc-composer-width: 770px;
  --dsc-composer-min-height: 42px;
  --dsc-composer-radius: 13px;
  --dsc-composer-padding-block: 8px;
  --dsc-composer-padding-inline: 14px;
  --dsc-composer-row-gap: 4px;
  --dsc-composer-bottom-gap: 5px;
  --dsc-composer-surface: var(--dsc-surface);
  --dsc-composer-border: var(--dsc-border);
  --dsc-composer-border-focus: var(--dsc-border-strong);
  --dsc-composer-hover: var(--dsc-hover);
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

  /* Right panel: top-wrapped framed-sheet card shell. */
  --dsc-rp-border: #eeeef2;
  --dsc-rp-canvas: #eeeef1;
  --dsc-rp-card: #ffffff;
  --dsc-rp-right-panel-border: #dfdfe6;
  --dsc-rp-right-panel-inset: 6px;
  --dsc-rp-right-panel-radius: var(--dsc-panel-radius);
  --dsc-rp-right-panel-shadow: none;
  --dsc-rp-tab-active: #ececf1;
  --dsc-rp-tab-hover: #f2f2f6;
  --dsc-rp-tab-close-hover: rgb(24 24 27 / 9%);

  /* Running status line tokens (messages themselves stay host-native). */
  --dsc-tx-font-size-muted: 13px;
  --dsc-tx-font-ui: var(--dsc-font-ui);
  --dsc-tx-text-muted: #8c8c86;
  --dsc-tx-text-secondary: #686863;
  --dsc-tx-text-strong: #161616;
  --dsc-tx-warn: #9a5b13;
  --dsc-tx-warn-bg: rgb(180 105 14 / 12%);

  /* Blank-session usage card: the calendar cell, its gap, card elevation and
     the five steps the heat scale reads. */
  --dsc-usage-weeks: 26;
  --dsc-usage-cell: 12px;
  --dsc-usage-gap: 3px;
  --dsc-usage-radius: 2px;
  --dsc-usage-shadow: 0 10px 28px -6px rgb(15 23 42 / 11%), 0 4px 12px -2px rgb(15 23 42 / 7%), 0 1px 2px rgb(15 23 42 / 5%);
  --dsc-usage-compact-shadow: 0 6px 20px -4px rgb(24 24 27 / 7%), 0 1px 2px rgb(24 24 27 / 4%);
  --dsc-heat-empty: #f1f0ee;
  --dsc-heat-1: #dfe5ff;
  --dsc-heat-2: #b9c6ff;
  --dsc-heat-3: #8a9dfb;
  --dsc-heat-4: #4d6bfe;
  --dsc-pulse-zero: #e6e7ec;
  --dsc-pulse-base: #c7d1f9;
  --dsc-pulse-mid: #96aefb;
  --dsc-pulse-peak: #4d6bfe;

  /* Usage card charts: the workspace ring, the input/output ring and the
     seven-day bars share one four-step series. */
  --dsc-chart-1: #7c5cfc;
  --dsc-chart-2: #5b6cf5;
  --dsc-chart-3: #2fb8a0;
  --dsc-chart-4: #e39a4a;
  --dsc-chart-cache: #b9b7b1;
}

body[data-dsh-ruinex] :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}

body[data-dsh-ruinex][data-ds-dark-theme] {
  --dsc-accent: #7a98ff;
  --dsc-canvas: #1c1c1f;
  --dsc-sidebar: #1c1c1f;
  --dsc-workbench: #151517;
  --dsc-surface: #1d1d21;
  --dsc-text: #f4f4f6;
  --dsc-muted: #92929d;
  --dsc-text-secondary: #b0b0ba;
  --dsc-text-placeholder: #8e8e98;
  --dsc-border: #2e2e35;
  --dsc-border-strong: #45454f;
  --dsc-hairline: rgb(255 255 255 / 9%);
  --dsc-divider: #2e2e35;
  --dsc-hover: #2c2c32;
  --dsc-selected: #33333a;
  --dsc-control: #242428;
  --dsc-btn-surface: #242429;
  --dsc-btn-border: rgb(255 255 255 / 12%);
  --dsc-btn-shadow: inset 0 1px 0 rgb(255 255 255 / 10%), 0 1px 2px rgb(0 0 0 / 28%);
  /* Account dock card & segmented switch tokens (dark). */
  --dsc-account-bg: #17171a;
  --dsc-account-ink: #f2f2f2;
  --dsc-account-ink-muted: #a3a3a6;
  --dsc-account-tint: rgb(255 255 255 / 7%);
  --dsc-account-thumb: rgb(255 255 255 / 16%);
  --dsc-account-thumb-shadow: none;
  --dsc-account-shadow: 0 0 0 0.5px rgb(255 255 255 / 14%), 0 12px 28px -6px rgb(0 0 0 / 50%);
  --dsc-accent-soft: #1f2740;
  --dsc-accent-ink: #b2c5ff;
  --dsc-scrim: rgb(0 0 0 / 56%);
  --dsc-danger-hover: #2c1c1c;
  /* View tabs capsule, dark palette: the pill is lighter than the track, which
     is what keeps the selected view raised instead of recessed. The edge is a
     low-alpha white hairline: the end caps need a boundary, not another fill. */
  --dsc-segment-track: #242428;
  --dsc-segment-pill: #323238;
  --dsc-segment-hover: #2c2c32;
  --dsc-segment-edge: rgb(255 255 255 / 10%);
  --dsc-segment-ink: #b0b0ba;
  --dsc-segment-ink-active: #ffffff;
  --dsc-code-bg: #242428;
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
  --dsc-panel-border: #2c2c32;
  --dsc-panel-shadow: none;
  --dsc-danger: #e08c83;
  --dsc-focus: #7a98ff;
  --dsc-composer-surface: #28282c;
  --dsc-composer-border: rgb(255 255 255 / 14%);
  --dsc-composer-border-focus: rgb(255 255 255 / 28%);
  --dsc-composer-hover: rgb(255 255 255 / 10%);
  --dsc-composer-shadow: 0 4px 16px rgb(0 0 0 / 38%), 0 1px 3px rgb(0 0 0 / 28%), inset 0 1px 0 rgb(255 255 255 / 6%);

  /* Right panel, dark palette. */
  --dsc-rp-border: #26262c;
  --dsc-rp-canvas: #1c1c1f;
  --dsc-rp-card: #151517;
  --dsc-rp-right-panel-border: #2c2c32;
  --dsc-rp-right-panel-shadow: none;
  --dsc-rp-tab-active: #27272c;
  --dsc-rp-tab-hover: #202025;
  --dsc-rp-tab-close-hover: rgb(255 255 255 / 12%);

  /* Running status line, dark palette. */
  --dsc-tx-text-muted: #999991;
  --dsc-tx-text-secondary: #b5b5ad;
  --dsc-tx-text-strong: #ffffff;
  --dsc-tx-warn: #e5a95e;
  --dsc-tx-warn-bg: rgb(229 169 94 / 16%);

  /* Usage card, dark palette: the empty cell keeps the card's own surface. */
  --dsc-usage-shadow: 0 14px 36px -6px rgb(0 0 0 / 54%), 0 6px 16px -2px rgb(0 0 0 / 38%), inset 0 1px 0 rgb(255 255 255 / 5%);
  --dsc-usage-compact-shadow: none;
  --dsc-heat-empty: #262626;
  --dsc-heat-1: #23305c;
  --dsc-heat-2: #33447f;
  --dsc-heat-3: #4a60ad;
  --dsc-heat-4: #7f9bff;
  --dsc-pulse-zero: #2d2d34;
  --dsc-pulse-base: #303d66;
  --dsc-pulse-mid: #4e64ad;
  --dsc-pulse-peak: #7a98ff;
  --dsc-chart-1: #a291ff;
  --dsc-chart-2: #8494ff;
  --dsc-chart-3: #4fd2b8;
  --dsc-chart-4: #f0b26b;
  --dsc-chart-cache: #77756f;
}
`

export const SHELL_CSS = `
body[data-dsh-ruinex] {
  background: var(--dsc-canvas);
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
}

/*
 * Framed-sheet three-pane shell: the outer frame and left sidebar share one
 * flat neutral ground (--dsc-canvas / --dsc-sidebar) with no vertical divider
 * rule, while both the centre workbench and the right workbench rise as paired
 * rounded cards wrapped all the way to the top edge (--dsc-shell-top).
 *
 * On Windows desktop, the host's 40px top caption padding moves off the outer
 * frame and onto the left sidebar column alone, so the sidebar keeps its native
 * toggle and [data-windows-menu] clearance while both cards reach y = 4px.
 */
body[data-dsh-ruinex] [data-slot="root"] > div {
  background: var(--dsc-canvas) !important;
}

html[data-windows-titlebar] body[data-dsh-ruinex] [data-slot="root"] > div {
  padding-top: 0 !important;
  --dsh-windows-content-radius: 0px;
}

html[data-windows-titlebar] body[data-dsh-ruinex] [data-slot="root"] > div::before {
  content: none !important;
  display: none !important;
  background: transparent !important;
  pointer-events: none !important;
  -webkit-app-region: no-drag !important;
  z-index: -1;
}

body[data-dsh-ruinex] [data-slot="root"] > div > [class*="_sidebarCol"] {
  --dsw-specific-sidebar-fill: var(--dsc-sidebar);
  background: var(--dsc-sidebar);
}

html[data-windows-titlebar] body[data-dsh-ruinex] [data-slot="root"] > div > [class*="_sidebarCol"] {
  position: relative;
  padding-top: var(--dsc-wco-height, var(--dsh-windows-titlebar-height, 40px));
}

/* Keep the empty top-left sidebar strip beside [data-windows-menu] draggable
   without letting the outer frame's full-width ::before cover the cards. */
html[data-windows-titlebar] body[data-dsh-ruinex] [data-slot="root"] > div:not([data-sidebar-collapsed]):not([data-sidebar-drawer]) > [class*="_sidebarCol"]::before {
  content: "";
  position: absolute;
  top: 0;
  left: var(--dsc-windows-menu-right, 156px);
  right: 0;
  height: var(--dsc-wco-height, var(--dsh-windows-titlebar-height, 40px));
  -webkit-app-region: drag;
}

body[data-dsh-ruinex] [data-slot="root"] > div > [class*="_centerCol"] {
  position: relative;
  box-sizing: border-box;
  background: var(--dsc-canvas) !important;
  border-radius: 0 !important;
  border-left: 0 !important;
  padding: var(--dsc-shell-top, 4px) var(--dsc-shell-gutter, 6px) var(--dsc-shell-bottom, 6px) 0;
}

body[data-dsh-ruinex] [data-slot="root"] > div:is([data-sidebar-collapsed], [data-sidebar-drawer]) > [class*="_centerCol"] {
  padding-left: var(--dsc-shell-gutter, 6px);
}

/* When the collapsed icon rail is active on Windows (non-drawer), track 1 holds
   the 48px rail whose own 8px trailing inset already frames the centre card. */
html[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) > [class*="_centerCol"] {
  padding-left: 0 !important;
}

body[data-dsh-ruinex] [data-slot="root"] > div > [class*="_centerCol"] > [class*="_mainPanel"] {
  box-sizing: border-box;
  background: var(--dsc-workbench);
  border: 1px solid var(--dsc-panel-border);
  border-radius: var(--dsc-panel-radius);
  box-shadow: var(--dsc-panel-shadow);
  overflow: hidden;
}

html[data-windows-titlebar] body[data-dsh-ruinex] [data-slot="root"] > div > [class*="_centerCol"] > [class*="_mainPanel"][data-global-panel] {
  padding-top: var(--dsc-header-height, 32px);
}

body[data-dsh-ruinex] [data-slot="main"],
body[data-dsh-ruinex] [data-slot="main.conversation"] {
  background: var(--dsc-workbench);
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
body[data-dsh-ruinex] [data-rightbar-fullscreen]:has([data-sidebar-right-panel][data-sidebar-right-open]) > [class*="_centerCol"] {
  visibility: hidden;
  pointer-events: none;
}

/*
 * Both the centre workbench and right workbench share paired rounded cards
 * (--dsc-workbench = #ffffff light / #151517 dark) framed by the outer shell
 * and left sidebar (--dsc-canvas / --dsc-sidebar = #eeeef1 light / #1c1c1f dark),
 * keeping host-native conversation surfaces legible across blank and active sessions.
 */
body[data-dsh-ruinex] [data-slot="main.conversation"] > [class*="_root"] {
  background: var(--dsc-workbench);
}

/*
 * The sticky Composer seat fades the transcript out into the host's own page
 * fill, --dsw-alias-bg-base — white in the light theme — so on the tinted
 * workbench the bottom of a scrolled session ends in a paler band than the page
 * behind it. End that same fade on the fill the page actually uses: same 36px
 * ramp, same geometry, only the colour follows the workbench.
 */
body[data-dsh-ruinex] [data-slot="main.conversation"] [data-phase="active"] [data-composer-seat],
body[data-dsh-ruinex] [data-slot="main.conversation"] [data-content-phase="active"] [data-composer-seat] {
  background: linear-gradient(180deg, transparent 0px, var(--dsc-workbench) 36px);
}

body[data-dsh-ruinex] [data-slot="conversation.header"],
body[data-dsh-ruinex] [data-slot="conversation.session.header"] {
  border-bottom: 1px solid var(--dsc-border);
}

/* A host component's own display rule must not defeat the hidden native seat. */
body[data-dsh-ruinex] [data-slot^="conversation.input."] > [hidden] {
  display: none !important;
}

body[data-dsh-ruinex] [data-slot="conversation.header"] [aria-selected="true"],
body[data-dsh-ruinex] [data-slot="conversation.session.header"] [aria-selected="true"] {
  color: var(--dsc-accent);
  border-color: var(--dsc-accent);
}

body[data-dsh-ruinex] [data-slot="rightbar"],
body[data-dsh-ruinex] [data-slot="shell.bottom"] {
  background: var(--dsc-sidebar);
  border-color: var(--dsc-border);
}
`

export const TOKENS_CSS = TOKEN_VARIABLES_CSS + SHELL_CSS
