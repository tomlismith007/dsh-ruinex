export const THEME_TOKENS_ATTRIBUTE = 'data-dsc-theme-tokens'

/**
 * The only source of theme color literals. Feature styles read `--dsc-*`;
 * the shell selectors are gated by the root markers so the sheet is inert
 * before activation and after teardown.
 */
export const TOKENS_CSS = `
body[data-dsh-deepclaude] {
  --dsc-accent: #4d6bfe;
  --dsc-canvas: #fcfcfb;
  --dsc-sidebar: #fafafa;
  --dsc-surface: #ffffff;
  --dsc-text: #1f2329;
  --dsc-muted: #6b7280;
  --dsc-border: #e3e3e1;
  --dsc-focus: #4d6bfe;
  --dsc-font-ui: "Geist", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --dsc-font-code: "Geist Mono", "JetBrains Mono", ui-monospace, monospace;
  --dsc-radius: 8px;
  background: var(--dsc-canvas);
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
}

body[data-dsh-deepclaude] :where([data-slot="sidebar"]) {
  background: var(--dsc-sidebar);
}

body[data-dsh-deepclaude] :where([data-slot="main"]) {
  background: var(--dsc-canvas);
}

body[data-dsh-deepclaude] :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}

body[data-dsh-deepclaude][data-ds-dark-theme],
body[data-dsh-deepclaude][data-theme="dark"] {
  --dsc-accent: #7f9bff;
  --dsc-canvas: #141414;
  --dsc-sidebar: #111111;
  --dsc-surface: #222222;
  --dsc-text: #f2f2f2;
  --dsc-muted: #a3a3a3;
  --dsc-border: #383838;
  --dsc-focus: #7f9bff;
}
`
