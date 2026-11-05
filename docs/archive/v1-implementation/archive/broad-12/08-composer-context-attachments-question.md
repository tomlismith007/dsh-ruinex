# 08: Composer context ring, attachment rail, and host question-card boundary

**What to build:** A DeepSeek-styled context ring that reads the host context-pressure projection and hides when no projection exists. Style the host attachment rail/thumbnails without owning attachment state. Style the host interactive question card and use the plan-review action slot; do not render a second question card. This slice makes the composer's context/attachment/question surfaces coherent while keeping the host as the data and interaction owner.

**Blocked by:** 06 (Composer model picker and model icons)

**Status:** ready-for-agent

- [ ] The context ring shows the host's context reading and updates when the projection changes.
- [ ] When no context projection exists, the ring hides and the composer layout remains stable.
- [ ] Attachment rails/thumbnails receive theme styling while host upload/paste/remove behavior remains unchanged.
- [ ] The host interactive question card receives theme styling; answering still uses host state and plan-review actions.
- [ ] No second question card, context breakdown panel, Context page, cost, balance, or peak UI is rendered.
- [ ] Keyboard/ARIA behavior of the host question card and attachments is preserved.
- [ ] The slice cleans up observers/styles on unmount and does not introduce a second scroll observer.

**Not in this ticket:**
- No custom context breakdown panel or Context page.
- No custom question card.
- No attachment state ownership.
- No cost/balance/peak UI.
- No Effort/permission/model-picker work (tickets 06–07).

**Constraints:**
- Use host context projection, host attachment state, and the host question-card/plan-review surfaces.
- Do not replace `conversation.composer.bar` or move attachment nodes.
- No `dsh-cost-meter` dependency.
