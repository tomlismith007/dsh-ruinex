# 19: Composer context ring and missing-projection fallback

**What to build:** A DeepSeek-styled context ring in the composer that reads the host context-pressure projection, updates when the projection changes, and hides when no projection exists. This is the only theme-owned context UI in v1; no breakdown panel or Context page is built.

**Blocked by:** 15 (Composer model picker core and host fallback)

**Status:** ready-for-agent

- [ ] The context ring shows the host's context reading and updates with the projection.
- [ ] When no context projection exists, the ring hides and the composer layout remains stable.
- [ ] The ring has an accessible name/value and does not duplicate the host reading.
- [ ] No theme-owned context breakdown panel, Context page, cost, balance, or peak UI is rendered.
- [ ] Cleanup removes projection subscriptions/listeners.

**Not in this ticket:**
- No context breakdown panel or Context page.
- No Effort/permission/attachment/question-card work.
- No cost/balance/peak UI.

**Constraints:**
- Read the host `contextPressure` projection; never recompute context.
- Do not duplicate `dsh-context`.
