/**
 * Paint for the composer draft-memory chip.
 *
 * The chip is theme-owned chrome that sits between the host's composer block
 * and the composer card. The host keeps every input surface; only this strip is
 * painted, and it is inserted as a sibling of `[data-composer-card]` so it never
 * becomes a grid item inside the card's attachment layout.
 */
export const DRAFT_MEMORY_CSS = `
body[data-dsh-deepclaude] .dsc-draft-chip {
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 12px;
  width: 100%;
  max-width: min(calc(var(--dsh-chat-content-width, 770px) + 32px), 100%);
  margin: 0 auto 8px;
  padding: 7px 10px 7px 12px;
  border: 1px solid color-mix(in srgb, var(--dsc-accent) 20%, var(--dsc-border));
  border-radius: 12px;
  background: color-mix(in srgb, var(--dsc-accent) 6%, var(--dsc-surface));
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
  font-size: 12px;
  line-height: 1.45;
}

body[data-dsh-deepclaude] .dsc-draft-chip[data-state="unavailable"] {
  border-color: var(--dsc-border);
  background: var(--dsc-surface);
}

body[data-dsh-deepclaude] .dsc-draft-chip-text {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 6px;
  min-width: 0;
}

body[data-dsh-deepclaude] .dsc-draft-chip-label {
  font-weight: 600;
}

body[data-dsh-deepclaude] .dsc-draft-chip-meta {
  color: var(--dsc-muted);
}

body[data-dsh-deepclaude] .dsc-draft-chip-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

body[data-dsh-deepclaude] .dsc-draft-chip-button {
  padding: 3px 9px;
  border: 1px solid var(--dsc-border);
  border-radius: 8px;
  background: var(--dsc-surface);
  color: var(--dsc-text);
  font: inherit;
  font-size: 11px;
  line-height: 1.6;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease;
}

body[data-dsh-deepclaude] .dsc-draft-chip-button:hover {
  background: var(--dsc-hover);
}

body[data-dsh-deepclaude] .dsc-draft-chip-restore {
  border-color: color-mix(in srgb, var(--dsc-accent) 32%, var(--dsc-border));
  background: var(--dsc-accent);
  color: var(--dsc-surface);
}

body[data-dsh-deepclaude] .dsc-draft-chip-restore:hover {
  background: color-mix(in srgb, var(--dsc-accent) 88%, var(--dsc-text));
}

body[data-dsh-deepclaude] .dsc-draft-chip-button[disabled] {
  opacity: 0.55;
  cursor: default;
}

body[data-dsh-deepclaude] .dsc-draft-chip-fallback {
  display: grid;
  gap: 6px;
  flex-basis: 100%;
  padding-top: 4px;
}

body[data-dsh-deepclaude] .dsc-draft-chip-pre {
  max-height: 132px;
  margin: 0;
  padding: 8px 10px;
  overflow: auto;
  border: 1px solid var(--dsc-border);
  border-radius: 8px;
  background: var(--dsc-canvas);
  color: var(--dsc-text);
  font-family: var(--dsc-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}

body[data-dsh-deepclaude] .dsc-draft-chip :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`
