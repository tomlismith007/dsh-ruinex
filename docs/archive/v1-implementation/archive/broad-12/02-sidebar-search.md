# 02: Left sidebar search

**What to build:** A DeepSeek-styled search surface opened from the left sidebar. It shows recent items before typing, filters by all/session/project/schedule, supports arrow/Enter/Esc, opens the selected item, shows an empty state, and falls back to the host search entry when the host search service is unavailable. It does not write session state or duplicate the host session list.

**Blocked by:** 01 (Walking skeleton — activation, root markers, tokens, host probe, settings shell)

**Status:** ready-for-agent

- [ ] Opening search from the sidebar entry or the host shortcut shows the theme-owned search surface.
- [ ] Recent items, type filters, query filtering, result sections, and empty/no-result states render.
- [ ] Arrow keys move the active row; Enter opens it; Esc closes; the active row is exposed to assistive technology.
- [ ] Selecting a result opens the host session/project/schedule through the host action, without writing session state.
- [ ] When the host search service is missing, the theme hides the custom search surface and leaves the host search entry usable.
- [ ] No hardcoded plugin panel names or session ordering; host services remain authoritative.
- [ ] The search surface cleans up its observers/timers and does not introduce a second document-wide observer.

**Not in this ticket:**
- No status grouping, pinned/empty groups, edit-sidebar, or generic panel-list work.
- No brand takeover, account/footer changes, or balance/cost UI.
- No custom session store or index.

**Constraints:**
- Use the host search/catalog ports; DOM is fallback only.
- Preserve host session actions and ordering.
- No tab/viewer/`urlTarget` registration; no `dsh-cost-meter` dependency.
