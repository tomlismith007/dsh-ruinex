# 07: Sidebar search host fallback and degraded states

**What to build:** Search degrades safely when the host search/content-hit service is missing or fails. The theme hides its custom surface or shows the documented unavailable state, leaves the host search entry usable, and never leaves a dead search button. Partial results and request failures are visible without breaking the sidebar.

**Blocked by:** 06 (Sidebar search query, filters, results, and open actions)

**Status:** ready-for-agent

- [ ] When the host search service is absent, the custom surface is hidden and the host search entry remains usable.
- [ ] When content hits are unavailable but title search works, results still render with a clear scope.
- [ ] A failed query shows a recoverable error/empty state and does not freeze the field.
- [ ] No dead button or duplicate search entry remains in the degraded state.
- [ ] Fallback state is exposed to assistive technology.
- [ ] Cleanup removes error listeners and pending requests.

**Not in this ticket:**
- No new search features.
- No status groups/edit panels/generic panel list.
- No custom index or session store.

**Constraints:**
- Missing optional services are probed, not injected at the top level.
- No silent fallback to a custom index.
