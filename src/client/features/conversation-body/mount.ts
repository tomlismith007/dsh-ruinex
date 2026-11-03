import type { ThemeFeature } from '../../activation.ts'

/**
 * rc.5 renders assistant prose as `_markdown_1ypvv_5` without a
 * `data-markdown-variant` attribute. The group part is the stable way to keep
 * reasoning/tool Markdown out of the response treatment.
 */
const RESPONSE = 'body[data-dsh-deepclaude] [data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"], [data-variant="think"]) [class*="_markdown"]:not([data-markdown-variant="compact"])'

const STYLE = `
/* The transcript column follows the Composer card instead of the host's
   viewport share, so the reply column and the input share one edge. */
body[data-dsh-deepclaude] [data-conversation-content] {
  --dsh-chat-content-width: var(--dsc-composer-width);
  --dsh-composer-card-max-width: calc(var(--dsc-composer-width) + 32px);
  --dsh-chat-flow-gap: 10px;
}

/* The fixed Composer makes the host width handles a dead affordance. */
body[data-dsh-deepclaude] [data-width-handle] {
  display: none;
}

/* Assistant prose. Compact Markdown belongs to reasoning and tool rows and
   keeps the host's tighter presentation. */
${RESPONSE} {
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
  font-size: 14px;
  line-height: var(--dsc-transcript-line-height);
  overflow-wrap: anywhere;
}

${RESPONSE} p:not(li p) {
  margin: 10px 0;
  text-wrap: pretty;
}

${RESPONSE} :is(h1, h2, h3) {
  margin: 8px 0 6px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

${RESPONSE} h1 {
  font-size: 19px;
  line-height: 26px;
}

${RESPONSE} h2 {
  font-size: 16px;
  line-height: 22px;
}

${RESPONSE} h3 {
  font-size: 15px;
  line-height: 20px;
}

${RESPONSE} :is(h4, h5, h6) {
  margin: 10px 0 6px;
  font-weight: 600;
}

${RESPONSE} :is(ul, ol) {
  margin: 10px 0;
}

${RESPONSE} li::marker {
  line-height: inherit;
}

${RESPONSE} :is(
  li:has(> input[type="checkbox"]),
  li:has(> p:first-child > input[type="checkbox"])
) {
  list-style: none;
  margin-top: 0;
}

${RESPONSE} input[type="checkbox"] {
  margin-right: 6px;
}

${RESPONSE} blockquote {
  margin: 10px 0;
  border-left: 4px solid var(--dsc-border-strong);
  padding-left: 15px;
  color: var(--dsc-text-secondary);
}

${RESPONSE} hr {
  height: 1px;
  margin: 20px 0;
  border: 0;
  background: var(--dsc-border);
}

${RESPONSE} :is(a, [class*="_fileMention"]) {
  color: var(--dsc-accent);
  font-weight: 500;
  text-decoration-line: underline;
  text-decoration-style: solid;
  text-decoration-color: color-mix(in srgb, var(--dsc-accent) 42%, transparent);
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}

${RESPONSE} :is(a, [class*="_fileMention"]):is(:hover, :focus) {
  text-decoration-color: var(--dsc-accent);
}

${RESPONSE} [class*="_linkIcon"] {
  display: none;
}

${RESPONSE} :not(pre) > code {
  display: inline-block;
  box-sizing: border-box;
  max-width: 100%;
  padding: 1px 5px;
  border: 0;
  border-radius: 4px;
  background: var(--dsc-code-bg);
  color: var(--dsc-text);
  font-family: var(--dsc-font-code);
  font-size: 0.95em !important;
  font-weight: 500;
  line-height: 1.3;
  vertical-align: baseline;
  overflow-wrap: anywhere;
}

/* Fenced blocks keep the language row above the code, as in the reference.
   The host owns the banner controls; the theme only gives the card one edge. */
${RESPONSE} [data-code-wrap] {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  margin: 12px 0;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-code-radius);
  background: var(--dsc-surface);
  overflow: hidden;
}

${RESPONSE} [data-code-wrap] > *,
${RESPONSE} [data-code-wrap] [data-code-block-banner],
${RESPONSE} [data-code-wrap] pre {
  background: transparent;
  border-radius: 0;
}

${RESPONSE} [data-code-wrap] > :has(> [data-code-block-banner]) {
  position: static;
  z-index: auto;
  display: flex;
  width: 100%;
  align-items: center;
}

${RESPONSE} [data-code-wrap] [data-code-block-banner] {
  box-sizing: border-box;
  display: flex;
  width: 100%;
  min-height: 31px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 5px 11px;
  border-bottom: 1px solid var(--dsc-border);
  background: var(--dsc-control);
  color: var(--dsc-text-secondary);
  font: 500 12px/19px var(--dsc-font-ui);
}

${RESPONSE} [data-code-wrap] [data-code-block-banner] > :first-child {
  color: var(--dsc-text-secondary);
  font: inherit;
}

${RESPONSE} [data-code-wrap] pre {
  margin: 0;
  padding: 12px 16px;
  overflow: auto;
  color: var(--dsc-text);
  font-family: var(--dsc-font-code);
  font-size: 13px;
  line-height: 19px;
}

${RESPONSE} [data-code-wrap] pre code {
  font-size: inherit !important;
  font-weight: 500;
  line-height: inherit;
}

${RESPONSE} table {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-table-radius);
  border-collapse: separate;
  border-spacing: 0;
  overflow: hidden;
  font-size: 14px;
  line-height: var(--dsc-transcript-line-height);
}

${RESPONSE} :is(th, td) {
  padding: 6px 10px;
  border: 0;
  border-bottom: 1px solid var(--dsc-border);
  vertical-align: middle;
}

${RESPONSE} thead th {
  background: var(--dsc-control);
  color: var(--dsc-text);
  font-weight: 600;
}

${RESPONSE} tbody tr:last-child :is(th, td) {
  border-bottom: 0;
}

${RESPONSE} [class*="md-table-wide"] {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  margin-left: 0;
  padding-left: 0;
  padding-bottom: 0;
  overflow-x: auto;
}

/* The reader's message is the one soft raised surface in the transcript. */
body[data-dsh-deepclaude] [data-chat-flow-kind="user"] [class*="_userStack"] {
  max-width: min(calc(var(--dsh-chat-content-width) * 0.72), 82%);
  gap: 6px;
}

body[data-dsh-deepclaude] [data-chat-flow-kind="user"] [class*="_bubble"],
body[data-dsh-deepclaude] [data-submission-echo] [class*="_bubble"] {
  padding: 8px 14px;
  border-radius: var(--dsc-composer-radius);
  background: var(--dsc-control);
  color: var(--dsc-text);
  font-size: 14px;
  line-height: 22px;
}

body[data-dsh-deepclaude] [data-chat-flow-kind="user"] [class*="_fileCard"] {
  border-color: var(--dsc-border);
  border-radius: var(--dsc-radius);
  background: var(--dsc-surface);
}

/* Reasoning and tool rows stay quiet single lines. */
body[data-dsh-deepclaude] :is([data-chat-flow-kind="tool-call"], [data-variant="think"]) {
  color: var(--dsc-text-secondary);
  font-size: 14px;
}

/* Keep the completed reply's actions close to the text. */
body[data-dsh-deepclaude] [data-turn-tail] [data-clock="end"] {
  height: 24px;
  gap: 0;
  margin-top: 4px;
  margin-left: -4px;
}

body[data-dsh-deepclaude] [data-turn-tail] [data-clock="end"] button:has(> svg:only-child) {
  box-sizing: border-box;
  width: 24px;
  min-width: 24px;
  height: 24px;
  padding: 4px;
}

body[data-dsh-deepclaude] [data-turn-tail] [data-clock="end"] button:has(> svg:only-child) > svg {
  width: 16px;
  height: 16px;
}

body[data-dsh-deepclaude] [data-turn-tail] [data-clock="end"] > span:last-child {
  gap: 6px;
  margin-left: 6px;
  font-size: 12px;
  line-height: 20px;
}

/* The reference keeps message actions readable at rest and strengthens them
   on hover. The host still owns every button and its click behavior. */
body[data-dsh-deepclaude] :is([data-chat-flow-kind="user"], [data-turn-tail]) [data-clock] {
  opacity: 0.62;
  transition: opacity 100ms ease;
}

body[data-dsh-deepclaude] :is([data-chat-flow-kind="user"], [data-turn-tail]):is(:hover, :focus-within) [data-clock],
body[data-dsh-deepclaude] [data-chat-flow-kind="assistant-step"]:has([class*="_markdown"]:hover) + [data-chat-flow-kind="turn-tail"] [data-clock] {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  body[data-dsh-deepclaude] :is([data-chat-flow-kind="user"], [data-turn-tail]) [data-clock] {
    transition: none;
  }
}
`

export const conversationBodyFeature: ThemeFeature = {
  id: 'conversation-body',
  install(env) {
    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-conversation-body-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)
    env.cleanup.add(() => style.remove())
  },
}
