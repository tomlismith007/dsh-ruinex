# 11: Conversation header utilities and title actions

**What to build:** The conversation header chrome: append theme-owned utilities/title actions in the host header slots while preserving the native title, menus, view tabs, and actions. This slice establishes the conversation-chrome feature shell used by tickets 12–14. It must not take the header corner or hide native actions.

**Blocked by:** 04 (Compact settings shell and minimal UI kit)

**Status:** done

- [x] Theme header utilities/title actions appear in the intended host slots.
- [x] Native title, menus, view tabs, and header actions remain visible and functional.
- [x] No corner takeover; no host node moves.
- [x] Header additions have accessible names/states and keyboard behavior.
- [x] Narrow-width behavior does not overlap native actions; labels truncate appropriately.
- [x] Teardown removes header additions/listeners.

**Not in this ticket:**
- No process/tool chrome (tickets 12–13), no scroll pill (ticket 14).
- No custom message/Markdown renderer or session-info cards.
- No conversation width control.

**Constraints:**
- Append to host header slots; do not replace `conversation.header` or `conversation.session.header`.
- Preserve host view tabs and header ordering.

## Implementation log

- 2026-11-02: Implemented a theme header utility in the host utilities seat.
- UI: a compact "DeepSeek" button with a status popover (build/support/platform), `aria-expanded`, Escape close and focus restoration.
- Host safety: the native title, menus, view tabs and actions stay in place; no corner takeover.
- Host adapter: reads `data-dsc-host-build` / `data-dsc-host-support` and mounts into `conversation.session.header.utilities` or `conversation.header`.
- Tests: status popover, native action preservation, missing-host fallback, cleanup; 28 tests total; client bundle 58,829 bytes.
