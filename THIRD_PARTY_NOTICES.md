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
- Use in `dsh-deepclaude`: the model-picker design and interaction as a React/port adaptation, the model-description rule document, the vendored brand-lockup registry, and adapted peak-rate catalog/matcher/schedule logic. No Sodium code, no Anthropic font files, no Clawd art, and no third-party plugin runtime is copied. The MIT permission notice below covers the copied material.

```
MIT License

Copyright (c) 2026 Nwflower

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Lobe Icons

- Source: https://github.com/lobehub/lobe-icons
- License: MIT (Copyright (c) 2023 LobeHub)
- Use: the vendor lockups under `src/client/features/composer-model/assets/combine/`; brand names and logos remain trademarks of their respective owners.

```
MIT License

Copyright (c) 2023 LobeHub

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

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

## Bundled Open Webfonts (SIL OFL 1.1)

This repository ships four subsetted variable WOFF2 font files under `src/host/fonts/data/` (`InterVariable.woff2`, `NotoSerifVariable.woff2`, `JetBrainsMonoVariable.woff2`, `JetBrainsMonoItalicVariable.woff2`) alongside their `OFL.txt` license, served exclusively through the host route so the client bundle stays below 1.5 MB. Proprietary Anthropic fonts, Geist Variable, and Clawd art remain excluded, and the settings page continues to omit any user-supplied font selector.

## Dependency boundary

`dsh-deepclaude` does not depend on `dsh-cost-meter`, the Sodium rendering engine, Anthropic fonts, or Clawd art. No cost, balance, or session billing UI is included. The composer model menu's peak-rate badge is the sole peak-UI exception and reads a catalog served by this plugin's host half.
