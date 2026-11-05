# 15: Composer model picker core and host fallback

**What to build:** The first composer feature slice: a DeepSeek-styled model picker that opens from the host composer model seat, shows provider grouping and the current selection, writes selection through the host model service, and leaves the host picker usable when the model directory service is unavailable. This slice establishes the composer feature shell used by tickets 16–20.

**Blocked by:** 04 (Compact settings shell and minimal UI kit)

**Status:** done

- [x] The picker opens from the host model seat and shows provider/model rows and the current selection.
- [x] Selecting a model writes through the host service and updates the host selection.
- [x] When the model directory service is absent, no custom picker is rendered and the host picker remains usable.
- [x] No duplicate model selection state is kept.
- [x] Keyboard/ARIA basics work; focus is restored on close.
- [x] The picker cleans up popover/listeners on close/unmount.

**Not in this ticket:**
- No search/submenu or model icons (ticket 16).
- No Effort, permissions, context ring, attachments, or question-card work (tickets 17–20).
- No cost/balance/peak UI or custom model catalog.

**Constraints:**
- Use host composer sub-slots and model directory port; DOM is fallback only.
- Do not replace `conversation.composer.bar`.

## Implementation log

- 2026-11-02: Implemented the composer model picker core.
- UI: trigger with current selection, provider-grouped model rows, `aria-expanded`/`aria-pressed`, Escape close and focus restoration.
- Data: `ComposerModelPort` reads the host model directory store and writes selection through `directory.select`; no duplicate selection state.
- Host adapter: uses `ctx.modelDirectories.directoryFor(currentSessionId)`; hides the native model seat while mounted and restores it on cleanup. Missing service leaves the native picker visible.
- Tests: provider rows, selection write, native seat restore, missing-host fallback; 34 tests total; client bundle 75,198 bytes.
