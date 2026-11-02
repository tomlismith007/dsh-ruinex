# 13: Conversation tool-call chrome and plan/task notices

**What to build:** Theme the outer chrome of tool calls and the plan/task notices without owning tool data or notice state. Tool-call summaries/details remain host-rendered; plan/task notices remain host/plugin-owned, with DeepSeek surface, border, spacing, and typography.

**Blocked by:** 11 (Conversation header utilities and title actions)

**Status:** ready-for-agent

- [ ] Tool-call outer chrome (headers, groups, detail surfaces) uses theme tokens.
- [ ] Tool data, status, and expand/collapse behavior remain host-owned.
- [ ] Plan/task notices receive theme styling without a custom notice data model.
- [ ] No duplicate plan/task UI or tool-call card is created.
- [ ] Keyboard/ARIA behavior of host tool/notice controls remains correct.
- [ ] Teardown removes injected chrome/listeners.

**Not in this ticket:**
- No process fold/summary (ticket 12).
- No custom tool-call data or plan/task state.
- No scroll pill (ticket 14), no session-info cards.

**Constraints:**
- Style host tool/notice DOM; do not replace `tool.call.toolview`.
- Preserve host plan/task actions.
