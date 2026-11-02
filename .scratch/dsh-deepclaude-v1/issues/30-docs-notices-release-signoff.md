# 30: Docs, notices, and release sign-off

**What to build:** The final release slice: keep requirements, ownership matrix, ADRs, spec, README, and third-party notices consistent with the implemented behavior; verify license/attribution; document supported platforms, fallbacks, and known limits; sign off the v1 release. No new user-facing features.

**Blocked by:** 28 (Compatibility matrix, unknown-build fallback, and duplicate-UI checks), 29 (Performance, bundle, forbidden-registration, and agent-browser quality gates)

**Status:** ready-for-agent

- [ ] README/usage docs describe activation, settings, supported platforms, plugin compatibility tiers, and fallbacks.
- [ ] Ownership matrix/requirements/ADRs/spec agree with the implemented behavior; no contradictory decisions.
- [ ] `THIRD_PARTY_NOTICES.md` and license notices are current; no Sodium, Anthropic fonts, Clawd art, or `dsh-cost-meter` dependency.
- [ ] Known limits (macOS best-effort, browser/context/plugin absence) are documented.
- [ ] The release notes list v1 surfaces and explicit non-goals.
- [ ] Final hard gates from ticket 29 pass; the release is signed off.

**Not in this ticket:**
- No new features or fixes beyond documentation/consistency.
- No macOS support claim without an `app.asar` check.
- No cost/balance/peak UI.

**Constraints:**
- Documentation must use the project glossary terms.
- Do not claim support beyond the verified matrix/platform.
