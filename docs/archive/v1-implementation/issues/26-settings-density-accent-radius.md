# 26: Settings density, accent, radius, and optional font

**What to build:** The appearance portion of the compact theme settings: density, accent, radius, and an optional font. Values flow through `--dsc-*` tokens, apply across the v1 surfaces, persist, and preserve host light/dark behavior. No brand skin switch.

**Blocked by:** 25 (Settings feature toggles)

**Status:** done

- [x] Density, accent, and radius controls apply through `--dsc-*` tokens across v1 surfaces.
- [x] The optional font control applies to theme-owned UI where supported; host text remains host-owned.
- [x] Values persist and can be restored to defaults.
- [x] Light/dark follows the host; the accents/contrast remain readable.
- [x] Controls have accessible names/states and follow host settings patterns.
- [x] No full appearance panel or brand skin switch is introduced.

**Not in this ticket:**
- No feature toggles (ticket 25).
- No zh/en completion, persistence/live-apply hardening, or auto-detect integrations (ticket 27).
- No brand switch, cost/balance/peak UI.

**Constraints:**
- Use the public `--dsc-*` token set; feature-private tokens stay private.
- Preserve host light/dark semantics.

## Implementation log

- 2026-11-02: Added accent/radius/font appearance controls to the compact settings.
- Accent (`#rrggbb`), radius (0–16), and optional UI font write through the settings port; the component applies `--dsc-accent`, `--dsc-radius`, and `--dsc-font-ui` live and removes the inline overrides on cleanup.
- Defaults live beside the token source; host light/dark remains untouched; no brand switch or full appearance panel.
- Tests: appearance writes/token application; 53 tests total; client bundle 109,414 bytes.
