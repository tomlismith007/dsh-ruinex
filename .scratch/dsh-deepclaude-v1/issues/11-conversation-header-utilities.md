# 11: Conversation header utilities and title actions

**What to build:** The conversation header chrome: append theme-owned utilities/title actions in the host header slots while preserving the native title, menus, view tabs, and actions. This slice establishes the conversation-chrome feature shell used by tickets 12–14. It must not take the header corner or hide native actions.

**Blocked by:** 04 (Compact settings shell and minimal UI kit)

**Status:** ready-for-agent

- [ ] Theme header utilities/title actions appear in the intended host slots.
- [ ] Native title, menus, view tabs, and header actions remain visible and functional.
- [ ] No corner takeover; no host node moves.
- [ ] Header additions have accessible names/states and keyboard behavior.
- [ ] Narrow-width behavior does not overlap native actions; labels truncate appropriately.
- [ ] Teardown removes header additions/listeners.

**Not in this ticket:**
- No process/tool chrome (tickets 12–13), no scroll pill (ticket 14).
- No custom message/Markdown renderer or session-info cards.
- No conversation width control.

**Constraints:**
- Append to host header slots; do not replace `conversation.header` or `conversation.session.header`.
- Preserve host view tabs and header ordering.
