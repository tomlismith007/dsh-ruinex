# Third-Party Notices

This repository is MIT licensed. The following third-party works inform or are reused by `dsh-deepclaude`; their notices travel with any copied code or assets.

## dsh-claude-desktop-theme

- Source: https://github.com/zkforge/dsh-claude-desktop-theme
- License: MIT (Copyright (c) 2026 zkforge)
- Use: structural reference and selectively reused MIT code for React feature mounting, host ports, cleanup scopes, and host-build detection. Retain the original copyright and license notice on copied files.

## dsh-claude-style

- Source: https://github.com/Nwflower/dsh-claude-style
- License: MIT for the repository, with exceptions:
  - The Sodium rendering engine (`packages/client/src/features/sodium/` and `packages/engine/src/sheet-rewrite.ts`) is PolyForm Shield 1.0.0, not MIT.
  - Anthropic font files are proprietary and included in that repository for personal use only.
  - Clawd character frames are not covered by MIT.
- Use in `dsh-deepclaude`: design patterns and interaction ideas only. No Sodium code, no Anthropic font files, and no Clawd art are copied.

## DSH Desktop host

DSH Desktop and its `@deepseek-ai/*` packages are provided by the host runtime. This repository does not bundle the host application. Any host code or assets reused in tests or fixtures retain their original licenses.

## Planned font: Geist

If the Geist Variable font from `dsh-claude-desktop-theme` is copied into this repository, keep its OFL license file beside the font and record it here. Do not copy Anthropic fonts.
