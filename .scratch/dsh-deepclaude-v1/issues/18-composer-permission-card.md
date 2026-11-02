# 18: Composer permission card, confirmation, and host fallback

**What to build:** A DeepSeek-styled permission card/menu in the composer. It lists available levels with risk labels and current selection, writes through the host permission service, preserves the host risk-confirmation dialog, and leaves the host picker usable when the service is unavailable.

**Blocked by:** 15 (Composer model picker core and host fallback)

**Status:** ready-for-agent

- [ ] The permission card/menu lists levels, risk labels, and the current selection.
- [ ] Selecting a level writes through the host service.
- [ ] The host risk-confirmation/approval flow remains intact.
- [ ] When the permission service is absent, no duplicate card is rendered and the host picker remains usable.
- [ ] The control has an accessible name/value, keyboard operation, and clear destructive-action semantics.
- [ ] Cleanup removes listeners/popovers on close/unmount.

**Not in this ticket:**
- No Effort control (ticket 17), no context ring (ticket 19), no attachments/question card (ticket 20).
- No custom permission policy or risk model.
- No cost/balance/peak UI.

**Constraints:**
- Use host permission services/projection; preserve host confirmation.
- Do not replace the host picker when the service is absent.
