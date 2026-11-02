# 16: Composer model search, submenu, and unknown-model icons

**What to build:** The model picker's second layer: search filtering, second-level model details/submenu, model icons, and a text/fallback icon for unknown models. Search and keyboard navigation must work with large catalogs; no row may render blank.

**Blocked by:** 15 (Composer model picker core and host fallback)

**Status:** ready-for-agent

- [ ] Search filters provider/model rows and supports Arrow/Enter/Esc.
- [ ] The second-level submenu/details render and return focus correctly.
- [ ] Known models show an icon; unknown models show a label/fallback icon, never a blank row.
- [ ] Large catalogs remain usable; open/typing stays within the performance target.
- [ ] No duplicate model state or custom catalog is introduced.
- [ ] Cleanup removes search timers/listeners on close/unmount.

**Not in this ticket:**
- No provider grouping/core selection (ticket 15).
- No Effort/permissions/context/attachments/question-card work.
- No cost/balance/peak UI.

**Constraints:**
- Use the host model directory port; model selection remains host-owned.
- No > 50 ms long task target on model-menu open in the reference environment.
