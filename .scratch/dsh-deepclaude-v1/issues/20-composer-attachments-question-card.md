# 20: Composer attachment rail and host question-card styling

**What to build:** Theme the host attachment rail/thumbnails and the host interactive question card without owning attachment state or replacing the question card. Answering still uses host state and plan-review actions; the theme only supplies surface, border, spacing, and typography.

**Blocked by:** 15 (Composer model picker core and host fallback)

**Status:** done

- [x] Attachment rails/thumbnails receive theme styling while host upload/paste/remove remains unchanged.
- [x] The host question card receives theme styling; answering uses host state and plan-review actions.
- [x] No second question card or custom answer state is created.
- [x] Keyboard/ARIA behavior of the host question card and attachments is preserved.
- [x] No attachment state is owned or persisted by the theme.
- [x] Cleanup removes injected styles/listeners on unmount.

**Not in this ticket:**
- No custom interactive question card or context breakdown.
- No Effort/permission/context-ring work.
- No cost/balance/peak UI.

**Constraints:**
- Use host attachment state and host question-card surfaces.
- Do not replace `conversation.composer.bar` or move attachment nodes.

## Implementation log

- 2026-11-02: Implemented host-surface annotations for attachments and question cards.
- `ComposerHostSurfacesPort` exposes the host attachment rail and `[data-question-key]` cards; the feature marks them with `data-dsc-attachment` / `data-dsc-question-card`.
- Host upload/paste/remove and question answering (including plan-review actions) remain authoritative; the theme owns no attachment/answer state.
- Tests: annotations, host content preservation, missing-host fallback, cleanup; 44 tests total; client bundle 97,807 bytes.
