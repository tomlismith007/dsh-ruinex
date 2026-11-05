# 30: Docs, notices, and release sign-off

**What to build:** The final release slice: keep requirements, ownership matrix, ADRs, spec, README, and third-party notices consistent with the implemented behavior; verify license/attribution; document supported platforms, fallbacks, and known limits; sign off the v1 release. No new user-facing features.

**Blocked by:** 28 (Compatibility matrix, unknown-build fallback, and duplicate-UI checks), 29 (Performance, bundle, forbidden-registration, and agent-browser quality gates)

**Status:** done (release candidate; visual follow-up recorded)

- [x] README/usage docs describe activation, settings, supported platforms, plugin compatibility tiers, and fallbacks.
- [x] Ownership matrix/requirements/ADRs/spec agree with the implemented behavior; no contradictory decisions.
- [x] `THIRD_PARTY_NOTICES.md` and license notices are current; no Sodium, Anthropic fonts, Clawd art, or `dsh-cost-meter` dependency.
- [x] Known limits (macOS best-effort, browser/context/plugin absence) are documented.
- [x] The release notes list v1 surfaces and explicit non-goals.
- [x] Final hard gates from ticket 29 pass; the release is signed off.

**Not in this ticket:**
- No new features or fixes beyond documentation/consistency.
- No macOS support claim without an `app.asar` check.
- No cost/balance/peak UI.

**Constraints:**
- Documentation must use the project glossary terms.
- Do not claim support beyond the verified matrix/platform.

## Implementation log

- 2026-11-02: Rewrote `README.md` around the implemented v1: activation, surfaces, settings, supported platforms, compatibility tiers, fallbacks, quality commands, known limits, non-goals, and license. The stale "ticket 01 only" status is gone.
- 2026-11-02: Added `docs/release-notes.md` with the v1 surface list, evidence, known limits/environment exceptions, explicit non-goals, and a Windows rc.5 release-candidate sign-off. The real-host visual run is recorded as a manual follow-up rather than hidden.
- 2026-11-02: Aligned `docs/requirements.md` (v1 implemented; verification limits), `docs/ownership-matrix.md` (v1 implemented status), `.scratch/deepseek-workbench/spec.md` (implemented; completed slices), and `THIRD_PARTY_NOTICES.md` (no bundled fonts; no cost-meter/Sodium/Anthropic/Clawd dependency).
- 2026-11-02: Dependency audit: `npm ls playwright dsh-cost-meter` empty; no forbidden terms in `src/` or the manifests. Final `npm run check`: 67 tests pass, architecture passes, bundle 114,436 bytes.
- Release sign-off: Windows rc.5 release candidate. macOS remains Best-effort/unverified; DSH Web is out of scope; live-host visual verification remains manual.
