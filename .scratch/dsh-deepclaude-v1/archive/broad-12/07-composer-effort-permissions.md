# 07: Composer Effort slider and permission card

**What to build:** A DeepSeek-styled Effort control and permission card/menu in the composer. Effort supports keyboard and pointer, shows the current level, and falls back to the host control when the host exposes no effort service. Permissions show risk labels and confirmation, write through the host permission service, and fall back to the host picker when the service is unavailable.

**Blocked by:** 06 (Composer model picker and model icons)

**Status:** ready-for-agent

- [ ] The Effort control shows available levels and current value; keyboard/pointer changes write through the host effort service.
- [ ] The top Effort level keeps the required visual/motion treatment; reduced motion is respected.
- [ ] When the host effort service is unavailable, the theme leaves the host control usable and renders no duplicate slider.
- [ ] The permission card/menu lists available levels with risk labels and current selection.
- [ ] Selecting a permission level writes through the host service and preserves any host confirmation/risk dialog.
- [ ] When the permission service is unavailable, the host picker remains usable.
- [ ] Both controls have accessible names, values, and keyboard operation; cleaned up on unmount.
- [ ] Opening Effort stays within the performance target; no > 50 ms long task in the reference environment.

**Not in this ticket:**
- No context ring/breakdown panel.
- No cost/balance/peak UI.
- No replacement of host permission/effort controls when services are absent.
- No attachment or question-card work.

**Constraints:**
- Use composer sub-slots + host services; no duplicate permission/effort state.
- Preserve host risk-confirmation behavior.
- No `dsh-cost-meter` dependency.
