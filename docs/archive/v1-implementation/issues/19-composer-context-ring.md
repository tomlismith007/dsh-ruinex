# 19: Composer context ring and missing-projection fallback

**What to build:** A DeepSeek-styled context ring in the composer that reads the host context-pressure projection, updates when the projection changes, and hides when no projection exists. This is the only theme-owned context UI in v1; no breakdown panel or Context page is built.

**Blocked by:** 15 (Composer model picker core and host fallback)

**Status:** done

- [x] The context ring shows the host's context reading and updates with the projection.
- [x] When no context projection exists, the ring hides and the composer layout remains stable.
- [x] The ring has an accessible name/value and does not duplicate the host reading.
- [x] No theme-owned context breakdown panel, Context page, cost, balance, or peak UI is rendered.
- [x] Cleanup removes projection subscriptions/listeners.

**Not in this ticket:**
- No context breakdown panel or Context page.
- No Effort/permission/attachment/question-card work.
- No cost/balance/peak UI.

**Constraints:**
- Read the host `contextPressure` projection; never recompute context.
- Do not duplicate `dsh-context`.

## Implementation log

- 2026-11-02: Implemented the composer context ring.
- UI: SVG ring with track/value strokes, accent progress, `role="img"` and `aria-label="Context N%"`.
- Data: `ComposerContextPort` reads the host `contextPressure` projection for the current session; no context arithmetic beyond `used/window`.
- Host adapter hides/restores the native context seat; a missing projection means the feature does not mount and the native seat remains.
- No context breakdown panel, Context page, cost, balance, or peak UI is created.
- Tests: ring label, native seat restore, missing projection; 42 tests total; client bundle 95,331 bytes.
