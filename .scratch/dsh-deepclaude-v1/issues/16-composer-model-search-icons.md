# 16: Composer model search, submenu, and unknown-model icons

**What to build:** The model picker's second layer: search filtering, second-level model details/submenu, model icons, and a text/fallback icon for unknown models. Search and keyboard navigation must work with large catalogs; no row may render blank.

**Blocked by:** 15 (Composer model picker core and host fallback)

**Status:** done

- [x] Search filters provider/model rows and supports Arrow/Enter/Esc.
- [x] The second-level submenu/details render and return focus correctly.
- [x] Known models show an icon; unknown models show a label/fallback icon, never a blank row.
- [x] Large catalogs remain usable; open/typing stays within the performance target.
- [x] No duplicate model state or custom catalog is introduced.
- [x] Cleanup removes search timers/listeners on close/unmount.

**Not in this ticket:**
- No provider grouping/core selection (ticket 15).
- No Effort/permissions/context/attachments/question-card work.
- No cost/balance/peak UI.

**Constraints:**
- Use the host model directory port; model selection remains host-owned.
- No > 50 ms long task target on model-menu open in the reference environment.

## Implementation log

- 2026-11-02: Added model search, provider collapse/expand, icon fallback, and keyboard selection.
- Search filters models/provider names; Enter selects the first visible match; Esc still closes and restores focus.
- Provider headers are collapsible submenus with `aria-expanded`; search temporarily reveals matching rows.
- Each row exposes a `data-icon` glyph (model icon or name initial) via CSS, so row labels remain clean.
- Tests: search/no-result, icon fallback, Enter selection, provider collapse; 36 tests total; client bundle 77,897 bytes.
