import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import { HeaderUtility } from './HeaderUtility.tsx'

const STYLE = `
/* rc.5 lays the session header out as two rows: title and utilities, then the
   view tabs. The reference uses one row, so the title wrappers dissolve and the
   native controls become siblings without moving any host node. */
body[data-dsh-deepclaude] [data-slot="conversation.header"] > header {
  display: flex;
  width: 100%;
  box-sizing: border-box;
  min-height: 48px;
  align-items: center;
  gap: 12px;
  padding: 0 20px;
  border-bottom: 1px solid var(--dsc-border);
}

body[data-dsh-deepclaude] div:has(> [data-slot="conversation.header"]) {
  container: dsc-conversation / inline-size;
}

body[data-dsh-deepclaude] [data-slot="conversation.header"] > header > :has(> [data-slot="conversation.header.leading"]) {
  display: contents;
}

body[data-dsh-deepclaude] [data-slot="conversation.session.header"] > div:first-child {
  display: contents;
}

body[data-dsh-deepclaude] [data-slot="conversation.session.header"] > div > :first-child {
  flex: 0 1 auto;
  min-width: 0;
}

body[data-dsh-deepclaude] [data-slot="conversation.session.header"] > div > :has(> [data-slot="conversation.session.header.utilities"]) {
  order: 3;
  margin-left: auto;
}

body[data-dsh-deepclaude] [data-slot="conversation.session.header"] > div > :has(> [data-slot="conversation.session.header.corner"]) {
  order: 4;
  margin-left: 0;
  margin-right: 0;
}

/* The host hides the utilities and the tabs on a blank session, so the corner
   is the only cell in the title row. The host keeps it on the trailing edge
   with .headerBlank .headerCorner { margin-left: auto }; the zero margin above
   is for the active layout where the utilities carry the auto margin. Restore
   the pin while nothing precedes the corner. */
body[data-dsh-deepclaude] [data-slot="conversation.session.header"] > div > :first-child:has(> [data-slot="conversation.session.header.corner"]) {
  margin-left: auto;
}

/* The host re-renders its own panel toggle inside the corner anchor, and the
   anchor is display: contents, so its children are the corner's flex items.
   Pin the visual order instead of the append order: the host control keeps the
   trailing edge in both states. */
body[data-dsh-deepclaude] [data-slot="conversation.session.header.corner"] > [data-dsc-header-host] {
  order: -2;
}

body[data-dsh-deepclaude] [data-slot="conversation.session.header.corner"] > [data-dsc-browser-entry] {
  order: -1;
}

body[data-dsh-deepclaude] [data-slot="conversation.session.header"] > div:has(> [role="tablist"]) {
  display: flex;
  order: 2;
  flex: 0 0 auto;
  width: max-content;
  max-width: 100%;
  min-width: 0;
  margin: 0 0 0 auto;
  padding: 0;
  gap: 12px;
  overflow-x: auto;
  scrollbar-width: none;
}

body[data-dsh-deepclaude] [data-slot="conversation.session.header"] > div:has(> [role="tablist"]) > [role="tablist"] {
  gap: 16px;
}

body[data-dsh-deepclaude] [data-slot="conversation.session.header"] > div:has(> [role="tablist"])::-webkit-scrollbar {
  display: none;
}

/* The host renders only the core views that fit its measured tabs box and
   moves plugin views into the More menu. Reserve enough room for the core
   Conversation / Trajectory pair; below this width the host collapses to one
   tab rather than overflowing the header. */
@container dsc-conversation (min-width: 900px) {
  body[data-dsh-deepclaude] [data-slot="conversation.session.header"] > div:has(> [role="tablist"]) {
    width: 320px;
    flex-basis: 320px;
  }
}

.dsc-header-utility {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.dsc-header-utility-button {
  position: relative;
  display: inline-flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  border: 0;
  border-radius: calc(var(--dsc-radius) - 2px);
  padding: 0;
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  cursor: pointer;
}

/* The DeepSeek whale stands in for the wordmark: one mask-free inline SVG, so it
   inherits the button's colour in both palettes. */
.dsc-header-utility-button > svg {
  display: block;
  width: 20px;
  height: 15px;
  fill: currentColor;
}

.dsc-header-utility-button:hover,
.dsc-header-utility-button[aria-expanded="true"] {
  background: var(--dsc-border);
  color: var(--dsc-text);
}

.dsc-header-popover {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 2147483647;
  display: grid;
  gap: 6px;
  min-width: 180px;
  padding: 10px 12px;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-radius);
  background: var(--dsc-surface);
  color: var(--dsc-text);
  box-shadow: 0 12px 32px color-mix(in srgb, var(--dsc-text) 18%, transparent);
  font-family: var(--dsc-font-ui);
  font-size: 12px;
}

.dsc-header-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.dsc-header-row > :last-child {
  color: var(--dsc-muted);
}

.dsc-header-utility :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`

export const conversationHeaderFeature: ThemeFeature = {
  id: 'conversation-header',
  install(env) {
    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-header-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)
    env.cleanup.add(() => style.remove())

    const port = env.host.conversationHeader
    const surface = env.host.conversationHeaderSurface
    if (port === undefined || surface === undefined) return

    const container = env.document.createElement('span')
    container.setAttribute('data-dsc-header-host', 'true')
    const root = createRoot(container)
    root.render(createElement(HeaderUtility, { port, document: env.document }))

    let unmount: (() => void) | null = null
    try {
      unmount = surface.mount(container)
    } catch (error) {
      root.unmount()
      throw error
    }

    env.cleanup.add(() => {
      unmount?.()
      root.unmount()
    })
  },
}
