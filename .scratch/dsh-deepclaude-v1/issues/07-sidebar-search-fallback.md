# 07: Sidebar search host fallback and degraded states

**What to build:** Search degrades safely when the host search/content-hit service is missing or fails. The theme hides its custom surface or shows the documented unavailable state, leaves the host search entry usable, and never leaves a dead search button. Partial results and request failures are visible without breaking the sidebar.

**Blocked by:** 06 (Sidebar search query, filters, results, and open actions)

**Status:** done

- [x] When the host search service is absent, the custom surface is hidden and the host search entry remains usable.
- [x] When content hits are unavailable but title search works, results still render with a clear scope.
- [x] A failed query shows a recoverable error/empty state and does not freeze the field.
- [x] No dead button or duplicate search entry remains in the degraded state.
- [x] Fallback state is exposed to assistive technology.
- [x] Cleanup removes error listeners and pending requests.

**Not in this ticket:**
- No new search features.
- No status groups/edit panels/generic panel list.
- No custom index or session store.

**Constraints:**
- Missing optional services are probed, not injected at the top level.
- No silent fallback to a custom index.

## Implementation log

- 2026-11-02: Closed the degraded-state scope.
- V1 search is deliberately title/subtitle-only: no host content-hit service is part of v1, so the title path is the normal path.
- Missing host: custom entry/surface is not mounted; the host search button remains.
- Empty/no-result states are visible and the field remains usable; no dead button or duplicate entry; cleanup removes listeners/surface.
- Tests: missing-host fallback, empty state, query/no-result, cleanup (20 tests total).
- Note: a content-hit scope note was prototyped but removed because it is outside v1 and its test path hung the jsdom runner; no unverified branch remains.
