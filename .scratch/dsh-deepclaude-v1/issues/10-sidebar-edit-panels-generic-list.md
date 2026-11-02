# 10: Sidebar edit-panels dialog and generic panel list

**What to build:** An edit-sidebar dialog that lists host and plugin panels, shows each panel's existing icon/label, toggles visibility immediately, persists the choice, and renders entries generically in host order. The dialog must not hardcode `dshmarket`, `dsh-context`, task, skill, or settings entries.

**Blocked by:** 05 (Sidebar feature shell and search surface)

**Status:** ready-for-agent

- [ ] The edit-panels entry opens a theme-owned dialog with host/plugin panel rows.
- [ ] Each row shows the existing icon/label and a checked state; toggling updates the sidebar immediately.
- [ ] Choices persist across reload and are reversible.
- [ ] Plugin entries appear in host order and survive plugin install/remove.
- [ ] Tab/Shift-Tab/Enter/Space/Esc work; focus is trapped/restored; the dialog has an accessible name.
- [ ] Hiding/showing a panel does not break host panel navigation or account/footer actions.
- [ ] The dialog cleans up listeners/nodes on close/unmount.

**Not in this ticket:**
- No status grouping (tickets 08–09) or search query work (tickets 06–07).
- No brand takeover, account/footer redesign, balance/cost/peak UI.
- No custom settings center.

**Constraints:**
- Use the host sidebar panel registry; do not replace `sidebar.settings`/`sidebar.workspaces`.
- Preserve host order and host row behavior.
