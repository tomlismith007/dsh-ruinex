# 09: Sidebar empty groups, workspace/project grouping, and active/archived views

**What to build:** The edge cases around grouping: empty groups behave predictably, workspace/project grouping and active/archived views preserve host order, and plugin/session rows stay reachable. No group should hide sessions unexpectedly, and disabling grouping should restore the host view.

**Blocked by:** 08 (Sidebar status groups and pinned rows)

**Status:** done

- [x] Empty status groups are hidden or shown according to host view state; no blank dead section.
- [x] Workspace/project grouping preserves host order and workspace actions.
- [x] Active/archived view switching keeps the current session reachable.
- [x] Pinned group remains a valid target when other groups are empty.
- [x] Disabling grouping/restoring the host view leaves no orphaned headers or hidden rows.
- [x] Keyboard/accessibility behavior remains correct for all group headers.

**Not in this ticket:**
- No new grouping model beyond the host data.
- No edit-panels/generic panel list.
- No search, conversation, composer, or right-workbench work.

**Constraints:**
- Read host workspace/view stores; do not write session/workspace state.
- Do not hardcode workspace or project names.

## Implementation log

- 2026-11-02: Extended host-row grouping with workspace mode and empty group sections.
- Port snapshot supports `mode: 'status' | 'workspace'`, `workspaces`, `showEmpty`, and per-session `workspaceId`; the real adapter maps sessions to workspaces and keeps status mode as the default.
- Empty workspace/status sections render only when `showEmpty` is true; the pinned section remains conditional.
- Host rows stay in place; active/archived filtering remains host-owned and simply changes which rows exist.
- Tests: workspace group headers, empty sections, current-session visibility, cleanup; 24 tests total; client bundle 40,494 bytes.
