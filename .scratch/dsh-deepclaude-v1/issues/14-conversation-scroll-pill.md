# 14: Conversation scroll pill and reduced-motion behavior

**What to build:** A shared scroll pill for eligible conversation scroll surfaces. The pill appears while scrolling, fades when idle, reflects position without creating a second scroll owner, and respects reduced motion. The host's follow/auto-scroll behavior remains authoritative.

**Blocked by:** 11 (Conversation header utilities and title actions)

**Status:** ready-for-agent

- [ ] The scroll pill appears on the conversation scroll surface while scrolling and fades when idle.
- [ ] The pill reflects position/size without changing the host scroll position.
- [ ] The host's follow/auto-scroll still works; no second scroll owner is introduced.
- [ ] Reduced motion removes/limits fades and travel.
- [ ] The pill is hidden when the surface is too short or not scrollable.
- [ ] One observer per scope; cleanup removes the pill/listeners.

**Not in this ticket:**
- No right-workbench scroll treatment (ticket 21); the shared implementation may be reused there.
- No custom scroll container or follow algorithm.
- No process/tool/notice chrome (tickets 12–13).

**Constraints:**
- Do not replace the host scroller or move its nodes.
- No document-wide observer per component.
