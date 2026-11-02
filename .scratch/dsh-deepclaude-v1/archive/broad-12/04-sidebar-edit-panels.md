# 04: Left sidebar edit panels and generic panel list

**What to build:** An edit-sidebar dialog that lets the user choose which sidebar panels appear, persists the choice, and renders plugin/panel entries generically in host order. The dialog must show a copy of each panel's existing icon/label, support keyboard and Escape, and keep the host's panel actions intact. Hiding a panel must be reversible; the theme must not hardcode `dshmarket`, `dsh-context`, task, skill, or settings entries.

**Blocked by:** 03 (Left sidebar status groups, pinned rows, empty groups, and workspace grouping)

**Status:** ready-for-agent

- [ ] The sidebar "edit panels" entry opens a theme-owned dialog listing host and plugin panels.
- [ ] Each row shows the panel's existing icon/label and a checked state; toggling updates the sidebar immediately.
- [ ] Changes persist across reload and can be reversed.
- [ ] Plugin entries appear in host order and survive plugin install/remove.
- [ ] Tab/Shift-Tab/Enter/Space/Esc work; focus is trapped and restored; the dialog has an accessible name.
- [ ] Hiding/showing a panel does not break the host's own panel navigation or account/footer actions.
- [ ] The dialog cleans up its listeners and injected nodes on close/unmount.

**Not in this ticket:**
- No search palette (ticket 02) or status grouping (ticket 03).
- No brand takeover, account/footer redesign, balance, cost, or peak UI.
- No custom settings center.

**Constraints:**
- Use the host sidebar panel registry; do not replace `sidebar.settings` or `sidebar.workspaces`.
- Preserve host order and host row behavior.
- No tab/viewer/`urlTarget` registration.
