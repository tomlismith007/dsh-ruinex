# 09: Sidebar empty groups, workspace/project grouping, and active/archived views

**What to build:** The edge cases around grouping: empty groups behave predictably, workspace/project grouping and active/archived views preserve host order, and plugin/session rows stay reachable. No group should hide sessions unexpectedly, and disabling grouping should restore the host view.

**Blocked by:** 08 (Sidebar status groups and pinned rows)

**Status:** ready-for-agent

- [ ] Empty status groups are hidden or shown according to host view state; no blank dead section.
- [ ] Workspace/project grouping preserves host order and workspace actions.
- [ ] Active/archived view switching keeps the current session reachable.
- [ ] Pinned group remains a valid target when other groups are empty.
- [ ] Disabling grouping/restoring the host view leaves no orphaned headers or hidden rows.
- [ ] Keyboard/accessibility behavior remains correct for all group headers.

**Not in this ticket:**
- No new grouping model beyond the host data.
- No edit-panels/generic panel list.
- No search, conversation, composer, or right-workbench work.

**Constraints:**
- Read host workspace/view stores; do not write session/workspace state.
- Do not hardcode workspace or project names.
