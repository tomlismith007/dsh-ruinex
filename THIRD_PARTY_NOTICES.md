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

## zanwei/claude-model-selector

- Source: https://github.com/zanwei/claude-model-selector
- License: MIT (Copyright (c) 2026 Zanwei Guo)
- Use: the reasoning-effort pixel field animation, adapted for the composer effort slider in `src/client/features/composer-effort/pixels.ts`. The original MIT permission notice is retained by the source repositories above.

## dsh-better-sidebar

- Source: https://github.com/omdsh-dev/DSH-better-sidebar
- License: MIT
- Use: the right file-workbench feature styles that plugin's real editor DOM through its semantic CSS-module suffixes (`editorHeader`, `explorerRow`, …) and the host's stable data hooks. No code or assets are copied; the editor keeps its own open/edit/save/split behavior.

## DSH Desktop host

DSH Desktop and its `@deepseek-ai/*` packages are provided by the host runtime. This repository does not bundle the host application. Any host code or assets reused in tests or fixtures retain their original licenses.

## Fonts

This repository bundles no font files. The theme uses the host font stack; it does not accept a user-supplied UI font name, and it does not copy Anthropic fonts or the Geist Variable font.

## Dependency boundary

`dsh-deepclaude` does not depend on `dsh-cost-meter`, the Sodium rendering engine, Anthropic fonts, or Clawd art. No cost, balance, or peak UI is included.
