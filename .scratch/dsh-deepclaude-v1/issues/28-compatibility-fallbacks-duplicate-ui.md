# 28: Compatibility matrix, unknown-build fallback, and duplicate-UI checks

**What to build:** The compatibility hardening slice: supported-build table/probe, unknown-build token-only fallback, supported/best-effort/unsupported plugin matrix, and duplicate-UI checks. Prove that the theme coexists with the supported matrix and fails safely when a host service/plugin/build is absent. No new user-facing features.

**Blocked by:** 27 (Settings zh/en, persistence, live apply, and integration auto-detect)

**Status:** ready-for-agent

- [ ] The supported-build table identifies Windows rc.5; unknown builds degrade to token-only + slots with a diagnostic.
- [ ] Windows rc.5 is Supported; macOS rc.5 is documented as Best-effort/unverified; Web is out of scope.
- [ ] The supported matrix passes the compatibility smoke: better-sidebar 0.28.2, dsh-context 0.79.0, dshmarket 1.66.44, billion-context 0.1.202, the `@linxin666` UIs, `@michengai` skills manager, `@local/dsh-coding-preset`.
- [ ] Absent better-sidebar, absent host `sidebarRight`/`sidebarRightTabs`, and absent browser-kind paths render their documented fallbacks.
- [ ] No duplicate Files/Browser/Terminal/Context/fee UI exists.
- [ ] No `sidebarRightTabs`, tab, file-viewer, or `urlTarget` registration exists.
- [ ] Unknown-build/fallback behavior is covered by the activation seam.

**Not in this ticket:**
- No new feature surfaces or component redesigns.
- No performance/bundle/visual QA (ticket 29) or final docs/release sign-off (ticket 30).
- No macOS support claim without an `app.asar` check.
- No cost/balance/peak UI or `dsh-cost-meter` dependency.

**Constraints:**
- Hard rule: no tab/viewer/`urlTarget` registration.
- Missing optional services are probed, not injected at the top level.
