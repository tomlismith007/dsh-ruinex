# 12: Conversation process fold and summary chrome

**What to build:** Theme chrome for process and reasoning groups: summary rows, fold/unfold affordances, and visual treatment that matches the DeepSeek design system. Host content/folding behavior remains authoritative; the theme does not rewrite message structure or process data.

**Blocked by:** 11 (Conversation header utilities and title actions)

**Status:** ready-for-agent

- [ ] Process and reasoning groups show theme summary/fold chrome.
- [ ] Expanding/collapsing uses host behavior and does not duplicate or lose process content.
- [ ] Nested process rows remain scannable; long groups do not force the whole card to grow unbounded.
- [ ] Reduced motion is respected for theme-added transitions.
- [ ] Keyboard/assistive behavior of host disclosures remains correct.
- [ ] Teardown removes injected chrome/listeners.

**Not in this ticket:**
- No tool-call chrome or plan/task notices (ticket 13).
- No custom process data model or message renderer.
- No scroll pill (ticket 14).

**Constraints:**
- Append chrome to host process rows; do not move host nodes.
- Host folding/state remains authoritative.
