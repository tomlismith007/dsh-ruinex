# 17: Composer Effort control and host fallback

**What to build:** A DeepSeek-styled Effort control in the composer. It shows available levels and the current value, supports keyboard/pointer, writes through the host effort service, preserves the top-level visual/motion treatment, respects reduced motion, and leaves the host control usable when the effort service is unavailable.

**Blocked by:** 15 (Composer model picker core and host fallback)

**Status:** ready-for-agent

- [ ] The Effort control shows available levels and current value.
- [ ] Keyboard/pointer changes write through the host effort service.
- [ ] The top level keeps the required visual/motion treatment; reduced motion is respected.
- [ ] When the host effort service is absent, no duplicate slider is rendered and the host control remains usable.
- [ ] The control has an accessible name/value and keyboard operation.
- [ ] Opening Effort stays within the performance target; cleanup removes listeners.

**Not in this ticket:**
- No permission card (ticket 18), no context ring (ticket 19), no attachments/question card (ticket 20).
- No cost/balance/peak UI.
- No custom reasoning state.

**Constraints:**
- Use the host effort port; no duplicate effort state.
- Do not replace the host control when the service is absent.
