/**
 * Claude-style geometry for the host-owned conversation composer.
 *
 * The host keeps the editor, attachment rail, control slots and every send /
 * stop handler. Only the painted boxes move: the card becomes a transparent
 * column, the editor scroll becomes the 42px input surface, and the host row
 * sits below it as one compact line. No host node is moved or replaced.
 */
export const COMPOSER_CSS = `
/* The transcript column follows the Composer card instead of the host's
   viewport share, so the reply column and the input share one edge. The host
   derives the card cap from this same variable, so both boxes move together. */
body[data-dsh-deepclaude] [data-conversation-content] {
  --dsh-chat-content-width: var(--dsc-composer-width);
  --dsh-composer-card-max-width: calc(var(--dsc-composer-width) + 32px);
}

body[data-dsh-deepclaude] [data-slot="main.conversation"] div:has(> [data-composer-card]) {
  padding-bottom: var(--dsc-composer-bottom-gap);
  container: dsc-composer / inline-size;
}

body[data-dsh-deepclaude] [data-composer-card] {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  max-width: min(var(--dsc-composer-width), 100%);
  margin-inline: auto;
  gap: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  font-family: var(--dsc-font-ui);
}

/* One editable face owns the border, fill and elevation. */
body[data-dsh-deepclaude] [data-composer-card] > [class*="_scroll"] {
  box-sizing: border-box;
  min-height: var(--dsc-composer-min-height);
  max-height: var(--dsh-composer-text-max-height, 336px);
  margin-right: 0;
  padding: var(--dsc-composer-padding-block) var(--dsc-composer-padding-inline);
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-composer-radius);
  background: var(--dsc-surface);
  box-shadow: var(--dsc-composer-shadow);
  transition: border-color 120ms ease, box-shadow 120ms ease;
}

/* The host renders the attachment rail as the editor's previous sibling inside
   the same card (the attachments slot outlet is display: contents). Paint one
   surface behind the rail and the editor, and let each half draw only its own
   border: two separate boxes cast two shadows at their join and leave a
   hairline of the page between them. No host node is moved or replaced. */
body[data-dsh-deepclaude] [data-composer-card]:has(> [data-slot="conversation.input.attachments"] > [class*="_rail"]) {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

body[data-dsh-deepclaude] [data-composer-card]:has(> [data-slot="conversation.input.attachments"] > [class*="_rail"])::before {
  content: "";
  grid-area: 2 / 1 / 4 / 2;
  border-radius: var(--dsc-composer-radius);
  background: var(--dsc-surface);
  box-shadow: var(--dsc-composer-shadow);
  pointer-events: none;
}

/* An optional accessory keeps the first row, outside the painted surface. */
body[data-dsh-deepclaude] [data-composer-card]:has(> [data-slot="conversation.input.attachments"] > [class*="_rail"]) > [class*="_accessory"] {
  grid-area: 1 / 1;
}

body[data-dsh-deepclaude] [data-composer-card]:has(> [data-slot="conversation.input.attachments"] > [class*="_rail"]) > [data-slot="conversation.input.attachments"] > [class*="_rail"] {
  grid-area: 2 / 1;
  box-sizing: border-box;
  min-width: 0;
  margin: 0;
  padding: 8px var(--dsc-composer-padding-inline) 6px;
  border: 1px solid var(--dsc-border);
  border-bottom: 0;
  border-radius: var(--dsc-composer-radius) var(--dsc-composer-radius) 0 0;
  background: transparent;
  box-shadow: none;
}

body[data-dsh-deepclaude] [data-composer-card]:has(> [data-slot="conversation.input.attachments"] > [class*="_rail"]) > [class*="_scroll"] {
  grid-area: 3 / 1;
  border-top: 0;
  border-radius: 0 0 var(--dsc-composer-radius) var(--dsc-composer-radius);
  background: transparent;
  box-shadow: none;
}

body[data-dsh-deepclaude] [data-composer-card] [class*="_input"] {
  box-sizing: border-box;
  min-height: 24px;
  padding: 0 30px 0 0;
  color: var(--dsc-text);
  caret-color: var(--dsc-accent);
  font-family: var(--dsc-font-ui);
  font-size: 14px;
  line-height: 24px;
  outline: none;
}

body[data-dsh-deepclaude] [data-composer-card] [class*="_placeholder"] {
  inset: 0 30px auto 0;
  padding: 0;
  color: var(--dsc-text-placeholder);
  font-family: var(--dsc-font-ui);
  font-size: 14px;
  line-height: 24px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

body[data-dsh-deepclaude] [data-composer-card] :is(
  [class*="_input"][aria-disabled="true"],
  [class*="_inputDisabled"]
) {
  color: var(--dsc-text-placeholder);
  cursor: not-allowed;
}

/* The editor owns the focus face. Menus inside the card do not leave it lit. */
body[data-dsh-deepclaude] [data-composer-card]:has([class*="_input"]:focus) > [class*="_scroll"] {
  border-color: var(--dsc-border-strong);
}

/* With attachments the cap above the editor carries the same focus face. */
body[data-dsh-deepclaude] [data-composer-card]:has([class*="_input"]:focus) > [data-slot="conversation.input.attachments"] > [class*="_rail"] {
  border-color: var(--dsc-border-strong);
}

body[data-dsh-deepclaude] [data-composer-card][class*="_cardWorkspaceTrigger"]::after {
  content: none;
}

body[data-dsh-deepclaude] [data-composer-card][class*="_cardWorkspaceTrigger"] > [class*="_scroll"] {
  border-style: dashed;
}

body[data-dsh-deepclaude] [data-composer-card][class*="_cardWorkspaceTrigger"] > [data-slot="conversation.input.attachments"] > [class*="_rail"] {
  border-style: dashed;
}

/* The row is a layout line, not another card. */
body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] {
  box-sizing: border-box;
  /* Used by the shared attachment surface; ignored by the plain flex card. */
  grid-area: 4 / 1;
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--dsc-chip-gap);
  width: 100%;
  height: var(--dsc-control-row-height);
  min-height: var(--dsc-control-row-height);
  margin: var(--dsc-composer-row-gap) 0 0;
  padding: 0 4px;
  border: 0;
  background: transparent;
  box-shadow: none;
  color: var(--dsc-text-secondary);
  font-family: var(--dsc-font-ui);
  font-size: 13px;
  line-height: 20px;
}

body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] :is(
  [class*="_tools"],
  [class*="_modes"],
  [class*="_trailing"],
  [class*="_standardControls"]
) {
  align-items: center;
  gap: var(--dsc-chip-gap);
  min-width: 0;
}

body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] [class*="_tools"] {
  flex: none;
}

body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] [class*="_modes"] {
  display: inline-flex;
}

body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] [class*="_trailing"] {
  flex: 0 1 auto;
  margin-left: auto;
}

body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] [class*="_standardControls"] {
  flex: 1 1 auto;
  min-width: 0;
}

body[data-dsh-deepclaude] [data-dsc-context-seat] [data-composer-card] > [class*="_row"] [class*="_trailing"] {
  margin-right: var(--dsc-context-reserve);
}

/* The model seat owns both values; a host that also publishes an effort seat
   must not draw the same control twice. */
body[data-dsh-deepclaude] [data-composer-card]:has([data-dsc-model-host]) [data-slot="conversation.input.effort"] {
  display: none !important;
}

/* Host controls on the line share one 20px chip and one warm hover step. */
body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] :is(
  [class*="_tools"] > button:not([class*="_primary"]),
  [class*="_modes"] > button,
  [class*="_modes"] > * > button,
  [class*="_standardControls"] > * > button,
  [class*="_standardControls"] > button:not([class*="_primary"])
) {
  box-sizing: border-box;
  height: var(--dsc-chip-height);
  min-height: var(--dsc-chip-height);
  padding: 0 var(--dsc-chip-padding-inline);
  border: 0;
  border-radius: var(--dsc-chip-radius);
  background: transparent;
  color: var(--dsc-text-secondary);
  font: 500 13px/20px var(--dsc-font-ui);
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] :is(
  [class*="_tools"] > button:not([class*="_primary"]),
  [class*="_modes"] > button,
  [class*="_modes"] > * > button,
  [class*="_standardControls"] > * > button,
  [class*="_standardControls"] > button:not([class*="_primary"])
):hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] :is(
  [class*="_tools"] > button:not([class*="_primary"]),
  [class*="_modes"] > button,
  [class*="_modes"] > * > button,
  [class*="_standardControls"] > * > button,
  [class*="_standardControls"] > button:not([class*="_primary"])
):disabled {
  opacity: 0.45;
  cursor: default;
}

/* The add control stays on the row, immediately before the permission seat. */
body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] [class*="_tools"] > button[class*="_add"] {
  position: static;
  display: inline-flex;
  flex: none;
  box-sizing: border-box;
  width: var(--dsc-chip-height);
  height: var(--dsc-chip-height);
  min-height: var(--dsc-chip-height);
  padding: 0;
  align-items: center;
  justify-content: center;
  border-radius: var(--dsc-chip-radius);
  background: transparent;
  color: var(--dsc-text-secondary);
}

body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] button[class*="_add"]:hover:not(:disabled) {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] button[class*="_add"] svg {
  width: 14px;
  height: 14px;
}

/* Send / stop are return-style glyphs inside the input surface, never pills. */
body[data-dsh-deepclaude] [data-composer-card] button[class*="_primary"] {
  position: absolute;
  right: var(--dsc-composer-padding-inline);
  bottom: calc(
    var(--dsc-control-row-height)
    + var(--dsc-composer-row-gap)
    + var(--dsc-composer-padding-block)
    + 1px
  );
  z-index: 3;
  display: inline-flex;
  width: var(--dsc-send-size);
  height: var(--dsc-send-size);
  min-width: var(--dsc-send-size);
  min-height: var(--dsc-send-size);
  padding: 0;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--dsc-chip-radius);
  background: transparent;
  color: var(--dsc-text-secondary);
  transform: none;
  transition: background-color 120ms ease, color 120ms ease;
}

body[data-dsh-deepclaude] [data-composer-card] button[class*="_primary"]:hover:not(:disabled) {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-deepclaude] [data-composer-card] button[class*="_primary"]:disabled {
  background: transparent;
  opacity: 0.35;
}

body[data-dsh-deepclaude] [data-composer-card] button[class*="_primary"] svg {
  display: none;
}

body[data-dsh-deepclaude] [data-composer-card] button[class*="_primary"]:not(:has(rect))::after {
  content: "";
  width: 16px;
  height: 16px;
  background: currentColor;
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 4.5V8A2 2 0 0 1 10 10H3.5M6.5 7L3.5 10L6.5 13'/%3E%3C/svg%3E") center / contain no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 4.5V8A2 2 0 0 1 10 10H3.5M6.5 7L3.5 10L6.5 13'/%3E%3C/svg%3E") center / contain no-repeat;
}

body[data-dsh-deepclaude] [data-composer-card] button[class*="_primary"]:has(rect)::before {
  content: "";
  width: 16px;
  height: 16px;
  box-sizing: border-box;
  border: 1.5px solid currentColor;
  border-radius: 50%;
}

body[data-dsh-deepclaude] [data-composer-card] button[class*="_primary"]:has(rect)::after {
  content: "";
  position: absolute;
  inset: 0;
  margin: auto;
  width: 4px;
  height: 4px;
  border-radius: 1px;
  background: currentColor;
}

/* A draft entered during a running turn exposes both stop and send. */
body[data-dsh-deepclaude] [data-composer-card] button[class*="_primary"]:has(+ button[class*="_primary"]) {
  right: calc(var(--dsc-composer-padding-inline) + var(--dsc-send-size) + 6px);
}

body[data-dsh-deepclaude] [data-composer-card]:has(button[class*="_primary"] + button[class*="_primary"]) [class*="_input"] {
  padding-right: 60px;
}

body[data-dsh-deepclaude] [data-composer-card]:has(button[class*="_primary"] + button[class*="_primary"]) [class*="_placeholder"] {
  right: 60px;
}

/* Host statistics and context meter sit on the same line as the card controls. */
body[data-dsh-deepclaude] [data-composer-dock] {
  position: absolute;
  left: 50%;
  bottom: var(--dsc-composer-bottom-gap);
  z-index: 2;
  box-sizing: border-box;
  display: flex;
  width: min(var(--dsc-composer-width), calc(100% - 32px));
  max-width: none;
  height: var(--dsc-control-row-height);
  margin: 0;
  padding: 0 var(--dsc-dock-right, 180px) 0 var(--dsc-stats-left, 128px);
  align-items: center;
  justify-content: flex-start;
  gap: 12px;
  overflow: hidden;
  color: var(--dsc-text-secondary);
  font-family: var(--dsc-font-ui);
  font-size: 12px;
  line-height: 20px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transform: translateX(-50%);
  pointer-events: none;
  opacity: 0;
  transition: opacity 100ms ease;
}

body[data-dsh-deepclaude] [data-dsc-layout-ready] [data-composer-dock] {
  opacity: 1;
}

body[data-dsh-deepclaude] [data-composer-dock] > * {
  pointer-events: auto;
}

body[data-dsh-deepclaude] [data-composer-dock] > :not(:is(
  [data-slot="conversation.input.context"],
  [data-dsc-context-host],
  :has(.dsc-context-ring),
  [class*="_root"]:has(button[class*="_trigger"])
)) {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* The context meter is the row's final seat, after the model/effort pair. */
body[data-dsh-deepclaude] [data-composer-dock] > :is(
  [data-slot="conversation.input.context"],
  [data-dsc-context-host],
  :has(.dsc-context-ring),
  [class*="_root"]:has(button[class*="_trigger"])
) {
  position: absolute;
  right: var(--dsc-context-inset);
  top: 50%;
  display: flex;
  width: var(--dsc-context-size);
  min-width: var(--dsc-context-size);
  height: var(--dsc-context-size);
  flex: none;
  align-items: center;
  justify-content: center;
  transform: translateY(-50%);
}

body[data-dsh-deepclaude] [data-composer-dock] :is(span, button, [class*="_trigger"]) {
  color: var(--dsc-text-secondary);
  font-size: 12px;
  line-height: 20px;
}

body[data-dsh-deepclaude] [data-composer-dock] :is(button, [class*="_trigger"]) {
  box-sizing: border-box;
  height: var(--dsc-chip-height);
  padding: 0 6px;
  border-radius: var(--dsc-chip-radius);
  transition: background-color 120ms ease;
}

body[data-dsh-deepclaude] [data-composer-dock] :is(button, [class*="_trigger"]):hover {
  background: var(--dsc-hover);
}

body[data-dsh-deepclaude] [data-composer-dock] [class*="_trigger"] > span {
  font-size: 0;
}

/* New-session workspace chips share the footer's chip geometry and its column.
   The row is a child of the hero block, whose own box is the Composer's column
   plus one side clearance on each edge — wider than the 770px card this theme
   pins — so an inset measured from the hero leaves the chips in a gutter of
   their own: on the reference desktop window the folder mark sat 91px left of
   the input's border, a second column beside the one the Composer draws. Take
   the card's own measure and centre the row on the same axis instead, and the
   leading chip's border lands on the input's border while the trailing seats
   land on its right edge. The clearance is subtracted rather than assumed, so a
   narrow window — where the host shrinks the card before the row — keeps the
   two boxes equal. */
body[data-dsh-deepclaude] [data-slot="main.conversation"] [class*="_heroWorkspaceRow"] {
  box-sizing: border-box;
  align-items: center;
  gap: 2px;
  width: min(var(--dsc-composer-width), calc(100% - 2 * var(--dsh-composer-side-clearance, 16px)));
  max-width: 100%;
  min-width: 0;
  margin: var(--dsc-composer-row-gap) auto 0;
  padding: 0;
}

/* The row is a flex line of host seats, not a wrapping bar: a long workspace
   name gives way inside its own chip (the host ellipsises the label) instead of
   pushing the preset and the branch past the card's right edge. */
body[data-dsh-deepclaude] [data-slot="main.conversation"] [class*="_heroWorkspaceRow"] > * {
  min-width: 0;
}

body[data-dsh-deepclaude] [data-slot="main.conversation"] [class*="_heroWorkspaceRow"] button {
  box-sizing: border-box;
  height: var(--dsc-chip-height);
  min-height: var(--dsc-chip-height);
  padding: 0 6px;
  border: 0;
  border-radius: var(--dsc-chip-radius);
  background: transparent;
  color: var(--dsc-text-secondary);
  font: 500 13px/20px var(--dsc-font-ui);
}

body[data-dsh-deepclaude] [data-slot="main.conversation"] [class*="_heroWorkspaceRow"] button:hover,
body[data-dsh-deepclaude] [data-slot="main.conversation"] [class*="_heroWorkspaceRow"] button[aria-expanded="true"] {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

/* Blank session. The host centres the hero block inside the scroll body, so the
   Composer floats in the middle of the page with a void underneath. Let the
   block keep the free height instead: greeting at the top, the whole Composer
   group on the bottom edge, which is the layout the reference gives a new
   session. The chain outlet renders the fallback through a display: contents
   wrapper, so the hero block is a direct flex item of the seat. */
body[data-dsh-deepclaude] [data-phase="hero"] [data-conversation-scroll] {
  justify-content: flex-start;
}

body[data-dsh-deepclaude] [data-phase="hero"] [data-composer-seat] {
  flex: 1 1 auto;
  min-height: 0;
}

body[data-dsh-deepclaude] [data-phase="hero"] [class*="_composerHero"] {
  flex: 1 1 auto;
  min-height: 0;
  justify-content: flex-end;
  padding-bottom: 0;
}

/* HeroShell is always the block's first child: size it to its greeting and let
   the auto margin above the Composer absorb the rest. */
body[data-dsh-deepclaude] [data-phase="hero"] [class*="_composerHero"] > :first-child {
  box-sizing: border-box;
  height: auto;
  margin-bottom: auto;
  padding-top: 16px;
}

@keyframes dsc-popover-in {
  from {
    transform: translateY(3px);
  }
  to {
    transform: translateY(0);
  }
}

@media (max-width: 980px) {
  body[data-dsh-deepclaude] [data-composer-dock] > :not(:is(
    [data-slot="conversation.input.context"],
    [data-dsc-context-host],
    :has(.dsc-context-ring),
    [class*="_root"]:has(button[class*="_trigger"])
  )) {
    display: none;
  }

  body[data-dsh-deepclaude] [data-composer-dock] [data-composer-stat] {
    display: none !important;
  }
}

@container dsc-composer (max-width: 700px) {
  body[data-dsh-deepclaude] [data-composer-dock] > :not(:is(
    [data-slot="conversation.input.context"],
    [data-dsc-context-host],
    :has(.dsc-context-ring),
    [class*="_root"]:has(button[class*="_trigger"])
  )) {
    display: none;
  }

  body[data-dsh-deepclaude] [data-composer-dock] [data-composer-stat] {
    display: none !important;
  }
}

@container dsc-composer (max-width: 420px) {
  body[data-dsh-deepclaude] [data-slot="conversation.input.permission"] :is(
    [class*="_triggerLabel"],
    [class*="_chevron"]
  ) {
    display: none;
  }

  body[data-dsh-deepclaude] [data-slot="conversation.input.permission"] button {
    gap: 0;
    padding-inline: 5px;
  }
}

@container dsc-composer (max-width: 300px) {
  body[data-dsh-deepclaude] [data-composer-dock] > :is(
    [data-slot="conversation.input.context"],
    [data-dsc-context-host],
    :has(.dsc-context-ring),
    [class*="_root"]:has(button[class*="_trigger"])
  ) {
    display: none;
  }

  body[data-dsh-deepclaude][data-dsc-context-seat] [data-composer-card] > [class*="_row"] [class*="_trailing"] {
    margin-right: 0;
  }
}

@media (max-width: 760px) {
  body[data-dsh-deepclaude] [data-composer-card] {
    max-width: 100%;
  }

  body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] {
    padding-inline: 2px;
  }

  body[data-dsh-deepclaude] [data-composer-card] > [class*="_row"] [class*="_standardControls"] {
    min-width: 0;
    flex-shrink: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  body[data-dsh-deepclaude] [data-composer-card] > [class*="_scroll"],
  body[data-dsh-deepclaude] [data-composer-card] button[class*="_primary"],
  body[data-dsh-deepclaude] [data-composer-dock],
  body[data-dsh-deepclaude] [data-composer-dock] :is(button, [class*="_trigger"]) {
    transition: none;
  }
}
`
