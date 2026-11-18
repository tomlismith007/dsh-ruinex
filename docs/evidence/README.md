# Evidence

Status: non-normative. These files reproduce or illustrate checks; they are not a second specification.

Current behavior is defined by [requirements.md](../requirements.md) and [ownership-matrix.md](../ownership-matrix.md). Historical reasoning is in [docs/archive/](../archive/).

## Fixtures

| File | Used by | What it renders |
| --- | --- | --- |
| `fixtures/visual-fixture.html` | `README.md` | Theme tokens, type scale, and surfaces at host scale. |
| `fixtures/transcript-fixture.html` | release notes | Transcript, code card, table, blockquote, running line. |
| `fixtures/hero-fixture.html` | release notes | Blank-session hero, seat, workspace row, workbench fill. |
| `fixtures/right-panel-fixture.html` | archived right-panel analysis; release notes | Dock/float geometry and pane/card modes. |
| `fixtures/right-panel-resize.html` | [ADR 0036](../adr/0036-right-panel-resize-follows-the-host.md); [ADR 0027](../adr/0027-preview-tree-leading-edge.md) amendment | The host's `computeColumns` column math, the 1024 px left-sidebar collapse, the 768 px auto-fullscreen and the zero-room track, with one recorded snapshot per width step (`?mode=host\|theme`, `?tabs=files`, `?left=forceopen`, `?widths=…`). |
| `fixtures/work-steps-fixture.html` | release notes | A settled turn's process group closed with the counted sentence, the same group opened by the reader (`#open`), a running turn (`#running`), the folded form under the host's own presentation (`#off`) and the dark palette (`#dark`). |
| `fixtures/thinking-row-fixture.html` | ADR 0020 | A running thinking row opens, settled rows close, `#off` restores the host card, `#dark` swaps the palette, and `#debug` prints computed border, radius, fill, indent, cap and overflow. |

The fixtures load the built bundle from `lib/` and the real host `data-*` hooks. They do not mock the theme internals. A fixture is rendered from a copy in `docs/evidence/` (one level above `fixtures/`) so its `../../lib/client.js` reaches the repo's built bundle.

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
- `screenshots/usage-reveal.png`
- `screenshots/work-steps-closed.png`, `work-steps-open.png`, `work-steps-running.png`, `work-steps-dark.png`, `work-steps-off.png`
- `screenshots/tool-groups.png`, `tool-commands.png`

Screenshots were captured from Chromium against the local fixtures. They record appearance at the stated width; they do not prove behavior. `usage-reveal.png` is a paused fixture render at the 240 ms point of the card's first-snapshot reveal (`animation-play-state: paused` with negative delays), so it records the appearance at that point rather than live timing. That fixture is static markup, so its readings are settled; the reading count-up is covered by `tests/usage-reveal.test.ts` and is not proven by this image.

## Scripts

- `scripts/bench/bench-warm.mjs` — cold vs warm `/api/dsc-usage` timing and cache size.
- `scripts/bench/bench-real-warm.mjs` — read the real seeded cache and print the snapshot summary.
- `scripts/bench/bench-persistence.mjs` — cold `list()` / `open()` / `read()` cost against the real session store.
- `scripts/visual/preview-usage.tsx` — render the 770px light/dark card previews and the 320–770px width sweep to `artifacts/visual/usage-*.html`.

Run benchmark scripts with the Electron binary in Node mode, for example:

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'
& 'D:\dsh\DeepSeek Harness.exe' scripts\bench\bench-persistence.mjs
```

The preview generator writes into `artifacts/visual/` by design; the generated HTML is disposable and is not part of the package or the acceptance gate.

## Rules

- Do not edit a screenshot to change its conclusion; replace it and update the referencing document.
- Do not add evidence that no current document cites.
- Do not link `.scratch/` from current docs; if a fixture is worth citing, move it here first.
