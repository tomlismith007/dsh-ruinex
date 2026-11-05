# Evidence

Status: non-normative. These files reproduce or illustrate checks; they are not a second specification.

Current behavior is defined by [requirements.md](../requirements.md) and [ownership-matrix.md](../ownership-matrix.md). Historical reasoning is in [docs/archive/](../archive/).

## Fixtures

| File | Used by | What it renders |
| --- | --- | --- |
| `fixtures/visual-fixture.html` | `README.md` | Theme tokens, type scale, and surfaces at host scale. |
| `fixtures/transcript-fixture.html` | release notes | Transcript, code card, table, blockquote, running line. |
| `fixtures/hero-fixture.html` | release notes | Blank-session hero, seat, workspace row, workbench fill. |
| `fixtures/right-panel-fixture.html` | archived right-panel analysis | Dock/float geometry and pane/card modes. |

The fixtures load the built bundle from `lib/` and the real host `data-*` hooks. They do not mock the theme internals.

## Screenshots

- `screenshots/visual-fixture.png`
- `screenshots/transcript-light.png`, `transcript-dark.png`
- `screenshots/hero-light.png`, `hero-dark.png`
- `screenshots/header-utility.png`
- `screenshots/pane-mode.png`, `card-mode.png`
- `screenshots/workbench-fill.png`
- `screenshots/usage-light.png`, `usage-dark.png`
- `screenshots/usage-w720.png`, `usage-w600.png`, `usage-w320.png`
- `screenshots/usage-w770-hover.png`

Screenshots were captured from Chromium against the local fixtures. They record appearance at the stated width; they do not prove behavior.

## Scripts

- `scripts/bench/bench-warm.mjs` — cold vs warm `/api/dsc-usage` timing and cache size.
- `scripts/bench/bench-real-warm.mjs` — read the real seeded cache and print the snapshot summary.
- `scripts/bench/bench-persistence.mjs` — cold `list()` / `open()` / `read()` cost against the real session store.
- `scripts/visual/preview-usage.tsx` — render the 770px light/dark card previews to `artifacts/visual/usage-*.html`.
- `scripts/visual/preview-usage-widths.tsx` — render the 320–770px width sweep to `artifacts/visual/usage-w*.html`.

Run benchmark scripts with the Electron binary in Node mode, for example:

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'
& 'D:\dsh\DeepSeek Harness.exe' scripts\bench\bench-persistence.mjs
```

The preview generators write into `artifacts/visual/` by design; the generated HTML is disposable and is not part of the package or the acceptance gate.

## Rules

- Do not edit a screenshot to change its conclusion; replace it and update the referencing document.
- Do not add evidence that no current document cites.
- Do not link `.scratch/` from current docs; if a fixture is worth citing, move it here first.
