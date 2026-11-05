# Lock the DeepSeek design system and token contract

Type: grilling
Status: open
Blocked by: 02, 03
Label: wayfinder:grilling

## Question

Decide the DeepSeek design system and the `--dsc-*` token contract for v1, using the host API audit and plugin audit as evidence.

Lock:

- **Palette**: DeepSeek blue accent, canvas, sidebar, surfaces, borders, text/ink, semantic states, light and dark values. No Claude coral or brand card switching.
- **Typography**: Geist Variable + system CJK fallback; sizes, weights, line heights, prose vs UI vs code; no Anthropic fonts.
- **Geometry**: spacing scale, radii (composer, popover, row, chip), borders, shadows, density. Reference Claude Code Desktop's density where it survives DeepSeek branding.
- **Motion**: duration/easing tokens, reduced-motion behavior, which animations are required vs decorative.
- **Icons**: stroke system, sizes, `currentColor`, model icon strategy, fallback.
- **Token naming and scope**: confirm root markers `data-dsh-deepclaude` + `data-dsc-theme`, token prefix `--dsc-*`, host semantic-token overrides, which tokens are public vs feature-private. The `data-dsh-*` marker is required so ecosystem plugins that detect `data-dsh-*` do not misclassify the page as stock light; preserve `data-ds-dark-theme` and `color-scheme`. Include the scoped third-party seam `--lc-*` under `.lc-root` for `dsh-context`; no cost-meter seam (uninstalled).
- **Settings surface**: v1 exposes feature toggles + density + accent + radius; font is optional. Third-party integrations are auto-detected and do not get manual toggles. No full appearance panel; decide which token choices are fixed.
- **Dark-mode derivation**: how dark values are authored; do not derive them automatically from light if that risks contrast.

Deliverable: an agreed token table and the draft content for `docs/design-system.md`, including a list of host semantic tokens the theme overrides. Text only; no visual prototype.

HITL: the human must confirm palette, typography, density, and exposed settings before this ticket resolves.
