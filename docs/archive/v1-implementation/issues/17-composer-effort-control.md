# 17: Composer Effort control and host fallback

**What to build:** A DeepSeek-styled Effort control in the composer. It shows available levels and the current value, supports keyboard/pointer, writes through the host effort service, preserves the top-level visual/motion treatment, respects reduced motion, and leaves the host control usable when the effort service is unavailable.

**Blocked by:** 15 (Composer model picker core and host fallback)

**Status:** done

- [x] The Effort control shows available levels and current value.
- [x] Keyboard/pointer changes write through the host effort service.
- [x] The top level keeps the required visual/motion treatment; reduced motion is respected.
- [x] When the host effort service is absent, no duplicate slider is rendered and the host control remains usable.
- [x] The control has an accessible name/value and keyboard operation.
- [x] Opening Effort stays within the performance target; cleanup removes listeners.

**Not in this ticket:**
- No permission card (ticket 18), no context ring (ticket 19), no attachments/question card (ticket 20).
- No cost/balance/peak UI.
- No custom reasoning state.

**Constraints:**
- Use the host effort port; no duplicate effort state.
- Do not replace the host control when the service is absent.

## Implementation log

- 2026-11-02: Implemented the composer Effort range slider.
- UI: native range input over the host effort seat, current level caption, `aria-valuetext`, max-level styling, token focus ring.
- Data: `ComposerEffortPort` reads the selected model's `reasoning.efforts`; changes write through `directory.select({provider,model,reasoningEffort})`.
- Host adapter hides/restores the native effort seat; missing directory/slot leaves the native control visible.
- Tests: slider value/selection write, native seat restore, missing-host fallback; 38 tests total; client bundle 83,415 bytes.
