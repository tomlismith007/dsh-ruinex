# 02: Design tokens and base shell styling

**What to build:** The `--dsc-*` token layer and the base shell styling. The workbench background, typography, borders, density primitives, and focus treatment use the DeepSeek design system; light/dark follows the host. The token sheet is the only source of theme colors and shared visual values.

**Blocked by:** 01 (Theme activation and root markers)

**Status:** ready-for-agent

- [ ] The `--dsc-*` token sheet mounts only while the theme is active.
- [ ] Shell background, text, borders, focus rings, and base typography use tokens and read correctly in host light/dark.
- [ ] DeepSeek accent and surface treatment are visible without changing host light/dark semantics.
- [ ] No literal color values leak into feature styles outside the token source.
- [ ] Root markers gate the styling; teardown removes the token sheet and leaves the stock UI.
- [ ] The token layer is inspectable in the primary activation seam.

**Not in this ticket:**
- No host-build probe (ticket 03), settings UI (ticket 04), or feature components.
- No brand skin switch, Claude fonts, cost/balance/peak UI.

**Constraints:**
- Preserve `data-ds-dark-theme` / `color-scheme`.
- Keep the public token set small; feature-private tokens stay private.
- No host node moves.
