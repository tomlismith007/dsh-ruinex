# 12: Release hardening — compatibility, fallbacks, quality gates

**What to build:** The final integration slice that makes v1 shippable: supported-build table and host probe, unknown-build token-only fallback, compatibility tiers/smoke for the supported plugin matrix, forbidden-registration checks, bundle/performance budgets, agent-browser visual checklist, and documentation/notices. This ticket adds no new user-facing features; it proves the existing slices hold together and fail safely.

**Blocked by:** 11 (Settings and appearance completion)

**Status:** ready-for-agent

- [ ] The supported-build table identifies Windows rc.5 and degrades unknown builds to token-only + slots with a diagnostic.
- [ ] Windows rc.5 is Supported; macOS rc.5 is documented as Best-effort/unverified; DSH Web is out of scope.
- [ ] The supported plugin matrix (`dsh-better-sidebar` 0.28.2, `dsh-context` 0.79.0, `dshmarket` 1.66.44, `billion-context` 0.1.202, the `@linxin666` UIs, `@michengai` skills manager, `@local/dsh-coding-preset`) passes the compatibility smoke.
- [ ] Absent better-sidebar, absent host `sidebarRight`/`sidebarRightTabs`, and absent browser-kind paths render their documented fallbacks.
- [ ] No `sidebarRightTabs`, tab, file-viewer, or `urlTarget` registration exists.
- [ ] No duplicate Files/Browser/Terminal/Context/fee UI exists.
- [ ] Client bundle is < 1.5 MB; model-menu/Effort open meets the performance target or records a documented exception.
- [ ] Agent-browser visual checklist passes; keyboard/ARIA checks pass for theme-owned controls.
- [ ] `THIRD_PARTY_NOTICES.md` and license notices are current; no Sodium, Anthropic fonts, Clawd art, or `dsh-cost-meter` dependency.
- [ ] Architecture-package docs (requirements, ownership, ADRs, spec) are consistent with the implemented behavior.

**Not in this ticket:**
- No new feature surfaces or component redesigns.
- No macOS support claim without an `app.asar` check.
- No cost/balance/peak UI or `dsh-cost-meter` dependency.
- No Playwright fixtures; use the agent browser.

**Constraints:**
- Hard gates first: typecheck, architecture boundaries, no forbidden registrations, bundle, agent-browser compatibility smoke.
- Record performance measurements; do not hide environment exceptions.
- Keep the v1 scope from the spec; do not expand into home/statistics/pets/brand switching/custom renderers.
