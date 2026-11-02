# 12: Conversation process fold and summary chrome

**What to build:** Theme chrome for process and reasoning groups: summary rows, fold/unfold affordances, and visual treatment that matches the DeepSeek design system. Host content/folding behavior remains authoritative; the theme does not rewrite message structure or process data.

**Blocked by:** 11 (Conversation header utilities and title actions)

**Status:** done

- [x] Process and reasoning groups show theme summary/fold chrome.
- [x] Expanding/collapsing uses host behavior and does not duplicate or lose process content.
- [x] Nested process rows remain scannable; long groups do not force the whole card to grow unbounded.
- [x] Reduced motion is respected for theme-added transitions.
- [x] Keyboard/assistive behavior of host disclosures remains correct.
- [x] Teardown removes injected chrome/listeners.

**Not in this ticket:**
- No tool-call chrome or plan/task notices (ticket 13).
- No custom process data model or message renderer.
- No scroll pill (ticket 14).

**Constraints:**
- Append chrome to host process rows; do not move host nodes.
- Host folding/state remains authoritative.

## Implementation log

- 2026-11-02: Implemented process summary chrome without replacing host folding.
- The feature annotates top-level process groups and appends a small `N steps` summary; host step content and disclosure behavior remain authoritative.
- If no turn-level group exists, the feature falls back to step groups.
- Tests: summary count, host content preservation, missing-host fallback, cleanup; 30 tests total; client bundle 62,047 bytes.
