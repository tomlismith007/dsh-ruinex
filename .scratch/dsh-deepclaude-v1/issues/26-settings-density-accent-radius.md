# 26: Settings density, accent, radius, and optional font

**What to build:** The appearance portion of the compact theme settings: density, accent, radius, and an optional font. Values flow through `--dsc-*` tokens, apply across the v1 surfaces, persist, and preserve host light/dark behavior. No brand skin switch.

**Blocked by:** 25 (Settings feature toggles)

**Status:** ready-for-agent

- [ ] Density, accent, and radius controls apply through `--dsc-*` tokens across v1 surfaces.
- [ ] The optional font control applies to theme-owned UI where supported; host text remains host-owned.
- [ ] Values persist and can be restored to defaults.
- [ ] Light/dark follows the host; the accents/contrast remain readable.
- [ ] Controls have accessible names/states and follow host settings patterns.
- [ ] No full appearance panel or brand skin switch is introduced.

**Not in this ticket:**
- No feature toggles (ticket 25).
- No zh/en completion, persistence/live-apply hardening, or auto-detect integrations (ticket 27).
- No brand switch, cost/balance/peak UI.

**Constraints:**
- Use the public `--dsc-*` token set; feature-private tokens stay private.
- Preserve host light/dark semantics.
