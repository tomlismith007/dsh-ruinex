# 18: Composer permission card, confirmation, and host fallback

**What to build:** A DeepSeek-styled permission card/menu in the composer. It lists available levels with risk labels and current selection, writes through the host permission service, preserves the host risk-confirmation dialog, and leaves the host picker usable when the service is unavailable.

**Blocked by:** 15 (Composer model picker core and host fallback)

**Status:** done

- [x] The permission card/menu lists levels, risk labels, and the current selection.
- [x] Selecting a level writes through the host service.
- [x] The host risk-confirmation/approval flow remains intact.
- [x] When the permission service is absent, no duplicate card is rendered and the host picker remains usable.
- [x] The control has an accessible name/value, keyboard operation, and clear destructive-action semantics.
- [x] Cleanup removes listeners/popovers on close/unmount.

**Not in this ticket:**
- No Effort control (ticket 17), no context ring (ticket 19), no attachments/question card (ticket 20).
- No custom permission policy or risk model.
- No cost/balance/peak UI.

**Constraints:**
- Use host permission services/projection; preserve host confirmation.
- Do not replace the host picker when the service is absent.

## Implementation log

- 2026-11-02: Implemented the composer permission card.
- UI: trigger with current level, popover rows with low/medium/high risk labels and descriptions, `aria-expanded`/`aria-pressed`, Escape and focus restoration.
- Data: `ComposerPermissionPort` reads host permission presets and writes selection through the host service; the host owns the confirmation/approval dialog.
- Host adapter hides/restores the native permission seat; missing service/slot leaves the native control visible.
- Tests: risk rows, selection write, native seat restore, missing-host fallback; 40 tests total; client bundle 90,493 bytes.
