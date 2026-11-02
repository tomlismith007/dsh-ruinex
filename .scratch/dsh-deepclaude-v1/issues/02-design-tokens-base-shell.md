# 02: Design tokens and base shell styling

**What to build:** The `--dsc-*` token layer and the base shell styling. The workbench background, typography, borders, density primitives, and focus treatment use the DeepSeek design system; light/dark follows the host. The token sheet is the only source of theme colors and shared visual values.

**Blocked by:** 01 (Theme activation and root markers)

**Status:** done

- [x] The `--dsc-*` token sheet mounts only while the theme is active.
- [x] Shell background, text, borders, focus rings, and base typography use tokens and read correctly in host light/dark.
- [x] DeepSeek accent and surface treatment are visible without changing host light/dark semantics.
- [x] No literal color values leak into feature styles outside the token source.
- [x] Root markers gate the styling; teardown removes the token sheet and leaves the stock UI.
- [x] The token layer is inspectable in the primary activation seam.

## Implementation log

- 2026-11-02: Implemented the `--dsc-*` token sheet and base shell styling.
- Tokens: DeepSeek accent, canvas, sidebar, surface, text, muted, border, focus, UI/code font stacks, radius; light/dark host selectors.
- Architecture gate: literal colors are rejected outside the token source.
- Tests: `theme tokens mount under the root markers and are removed on teardown`; full suite 7 passing.
- Gates: `npm run check` passes; client bundle 5,734 bytes.

**Not in this ticket:**
- No host-build probe (ticket 03), settings UI (ticket 04), or feature components.
- No brand skin switch, Claude fonts, cost/balance/peak UI.

**Constraints:**
- Preserve `data-ds-dark-theme` / `color-scheme`.
- Keep the public token set small; feature-private tokens stay private.
- No host node moves.
