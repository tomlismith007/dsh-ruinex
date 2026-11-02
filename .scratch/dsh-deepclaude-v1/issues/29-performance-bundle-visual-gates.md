# 29: Performance, bundle, forbidden-registration, and agent-browser quality gates

**What to build:** The measurable quality gates: client bundle budget, model-menu/Effort long-task target, one-observer-per-scope checks, forbidden-registration checks, keyboard/ARIA checks, and the agent-browser visual checklist. This slice produces evidence that the v1 implementation meets the spec's hard gates and targets.

**Blocked by:** 28 (Compatibility matrix, unknown-build fallback, and duplicate-UI checks)

**Status:** ready-for-agent

- [ ] Client bundle is under 1.5 MB.
- [ ] Model-menu and Effort open meet the performance target or record a documented environment exception.
- [ ] One MutationObserver per scope; no per-component document-wide observers.
- [ ] No forbidden tab/file-viewer/`urlTarget` registrations pass the check.
- [ ] Keyboard/ARIA checks pass for theme-owned controls.
- [ ] Agent-browser visual checklist passes for sidebar, conversation, composer, right workbench, and settings.
- [ ] No Playwright fixture dependency is introduced.

**Not in this ticket:**
- No new features or redesigns.
- No compatibility/fallback matrix work (ticket 28) or final docs/sign-off (ticket 30).
- No pixel-level visual regression suite.

**Constraints:**
- Use the agent browser for real-host verification.
- Record measurements; do not hide environment exceptions.
