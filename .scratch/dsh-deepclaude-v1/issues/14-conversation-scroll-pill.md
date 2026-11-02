# 14: Conversation scroll pill and reduced-motion behavior

**What to build:** A shared scroll pill for eligible conversation scroll surfaces. The pill appears while scrolling, fades when idle, reflects position without creating a second scroll owner, and respects reduced motion. The host's follow/auto-scroll behavior remains authoritative.

**Blocked by:** 11 (Conversation header utilities and title actions)

**Status:** done

- [x] The scroll pill appears on the conversation scroll surface while scrolling and fades when idle.
- [x] The pill reflects position/size without changing the host scroll position.
- [x] The host's follow/auto-scroll still works; no second scroll owner is introduced.
- [x] Reduced motion removes/limits fades and travel.
- [x] The pill is hidden when the surface is too short or not scrollable.
- [x] One observer per scope; cleanup removes the pill/listeners.

**Not in this ticket:**
- No right-workbench scroll treatment (ticket 21); the shared implementation may be reused there.
- No custom scroll container or follow algorithm.
- No process/tool/notice chrome (tickets 12–13).

**Constraints:**
- Do not replace the host scroller or move its nodes.
- No document-wide observer per component.

## Implementation log

- 2026-11-02: Implemented the conversation scroll pill.
- `ConversationScrollSurfacePort` exposes host scrollers; the feature binds passive scroll listeners and shows a fixed progress pill, hiding after 800 ms.
- Progress is derived from `scrollTop / (scrollHeight - clientHeight)`; reduced motion disables the fade; the host remains the scroll owner.
- Tests: scroll progress, visibility, cleanup; 32 tests total; client bundle 68,029 bytes.
