# 06: Composer model picker and model icons

**What to build:** A DeepSeek-styled model picker in the composer. It groups providers/models, supports search and a second-level submenu, shows model icons with a text/fallback icon for unknown models, reflects the current selection, and falls back to the host picker when the host model directory service is unavailable. Selection is written through the host service; the theme does not keep a second model state.

**Blocked by:** 01 (Walking skeleton — activation, root markers, tokens, host probe, settings shell)

**Status:** ready-for-agent

- [ ] The picker opens from the host composer model seat and shows provider grouping, current selection, and model rows.
- [ ] Search filters the model list and supports keyboard navigation, Enter to select, and Esc to close.
- [ ] Second-level model details/submenu behave correctly and do not trap focus.
- [ ] Known models show a model icon; unknown models show a label/fallback icon and never a blank row.
- [ ] Selecting a model writes through the host model service; the host picker/selection updates.
- [ ] When the model directory service is unavailable, the theme leaves the host picker usable and renders no duplicate picker.
- [ ] The picker has accessible names/states and cleans up its popover/observers on close/unmount.
- [ ] Model-menu open stays within the performance target; no > 50 ms long task in the reference environment.

**Not in this ticket:**
- No Effort, permissions, context ring, attachments, or question-card work.
- No cost/balance/peak UI.
- No duplicate model selection state or custom model catalog.

**Constraints:**
- Use the host composer sub-slots and model directory port; DOM is fallback only.
- Do not replace `conversation.composer.bar`; append/control the model seat.
- No `dsh-cost-meter` dependency.
