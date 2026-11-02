# 05: Conversation chrome — header, process/tool chrome, notices, scroll pill

**What to build:** A DeepSeek-styled conversation chrome layer on top of the host-rendered conversation. It appends header utilities/title actions, adds process-summary/fold chrome, styles the outer chrome of tool calls, styles plan/task notices, and adds a shared scroll pill where it does not fight the host's follow behavior. The host remains the owner of message structure, Markdown, code, tables, streaming, auto-scroll, and tool-call data.

**Blocked by:** 01 (Walking skeleton — activation, root markers, tokens, host probe, settings shell)

**Status:** ready-for-agent

- [ ] Header utilities/title actions render in the host slots without taking the corner or hiding native actions.
- [ ] Process and reasoning groups show theme chrome while host folding/content behavior remains authoritative.
- [ ] Tool-call outer chrome is styled without owning tool data or replacing the tool view.
- [ ] Plan/task notices are styled without a custom notice data model.
- [ ] The scroll pill appears on eligible scroll surfaces, does not create a second scroll owner, and hides/cleans up correctly.
- [ ] Reduced motion is respected for theme-added transitions.
- [ ] Markdown, code, table, streaming, follow, and message structure remain host-rendered.
- [ ] Cleanup removes observers, injected nodes, and styles on unmount/session change.

**Not in this ticket:**
- No custom Markdown/message renderer.
- No tool-call data ownership, session-info cards, or conversation-width control.
- No header corner takeover, no plan/task data model.
- No right-workbench theming (ticket 09).

**Constraints:**
- Append to host header/process/tool slots; do not replace `main.conversation`, `conversation.header`, or `conversation.session.header`.
- Preserve host scroll/follow behavior; one observer per scope.
- No tab/viewer/`urlTarget` registration; no `dsh-cost-meter` dependency.
