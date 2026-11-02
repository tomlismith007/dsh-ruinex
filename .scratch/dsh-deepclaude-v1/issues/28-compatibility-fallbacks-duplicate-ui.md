# 28: Compatibility matrix, unknown-build fallback, and duplicate-UI checks

**What to build:** The compatibility hardening slice: supported-build table/probe, unknown-build token-only fallback, supported/best-effort/unsupported plugin matrix, and duplicate-UI checks. Prove that the theme coexists with the supported matrix and fails safely when a host service/plugin/build is absent. No new user-facing features.

**Blocked by:** 27 (Settings zh/en, persistence, live apply, and integration auto-detect)

**Status:** done

- [x] The supported-build table identifies Windows rc.5; unknown builds degrade to token-only + slots with a diagnostic.
- [x] Windows rc.5 is Supported; macOS rc.5 is documented as Best-effort/unverified; Web is out of scope.
- [x] The supported matrix passes the compatibility smoke: better-sidebar 0.28.2, dsh-context 0.79.0, dshmarket 1.66.44, billion-context 0.1.202, the `@linxin666` UIs, `@michengai` skills manager, `@local/dsh-coding-preset`.
- [x] Absent better-sidebar, absent host `sidebarRight`/`sidebarRightTabs`, and absent browser-kind paths render their documented fallbacks.
- [x] No duplicate Files/Browser/Terminal/Context/fee UI exists.
- [x] No `sidebarRightTabs`, tab, file-viewer, or `urlTarget` registration exists.
- [x] Unknown-build/fallback behavior is covered by the activation seam.

**Not in this ticket:**
- No new feature surfaces or component redesigns.
- No performance/bundle/visual QA (ticket 29) or final docs/release sign-off (ticket 30).
- No macOS support claim without an `app.asar` check.
- No cost/balance/peak UI or `dsh-cost-meter` dependency.

**Constraints:**
- Hard rule: no tab/viewer/`urlTarget` registration.
- Missing optional services are probed, not injected at the top level.

## Implementation log

- 2026-11-02: Added a host-faithful compatibility smoke suite covering the supported Windows rc.5 frame, the host DockKit tab set, right panel, bottom panel, conversation header, and composer seats. Activation preserves every host node and adds no tab, file-viewer, terminal, context-panel, cost, balance, or peak UI; the only theme button is the browser entry.
- 2026-11-02: Covered the fallback matrix at the activation seam: absent better-sidebar (no bottom shell), absent host `sidebarRight`/`sidebarRightTabs` (unavailable marker, no entries), absent browser kind (no entry/style), unknown frame (token-only + diagnostic + clean teardown), and explicit Web platform (never claimed as supported even on a frame-class collision).
- 2026-11-02: Hardened right-sidebar status so a missing port marks the fallback instead of leaving no status. The supported/best-effort/Web platform tiers remain documented in `docs/requirements.md`; the matrix is service/capability simulation, not a real-host plugin install (real-host gate remains in ticket 29/30).
- Tests: 62 tests total; client bundle 114,395 bytes; `npm run check` passes.
