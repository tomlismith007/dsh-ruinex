# Scratch cleanup manifest

> **Archived (2026-11-09).** This record is frozen for provenance; current documentation no longer depends on it.

Status: phases 1–2 and phase 4 complete (2026-11-04). The archive/evidence moves, link repair, and deletion are done. `git ls-files .scratch` is empty, and neither `.scratch/` nor `asar-probe/` remains. `node scripts/check-doc-links.mjs` reports `Documentation links OK (79 files)`; `npm run check` and `npm pack --dry-run` pass after deletion.

`.scratch` is local working storage. It is mostly gitignored, but it also held tracked planning documents that are now archived. The goal is a small, reproducible evidence set under `docs/evidence/` and no tracked or current-document dependency on `.scratch`.

## Delete candidates (phase 4)

| Candidate | Size / count | Why it can go | Check before deleting |
| --- | --- | --- | --- |
| `.scratch/edge-dsh-inspect`, `.scratch/cdp-profile`, `.scratch/edge-profile-*`, `.scratch/chrome-profile*` | ~1.6 GB, thousands of files | Disposable Chromium profiles; recreated by any visual run | No Chrome/Edge process is using them; screenshots already copied to `docs/evidence/screenshots/` |
| `.scratch/*.html` previews (`usage-light.html`, `usage-w*.html`, `usage-debug.html`, `ref-dom.html`, etc.) | ~1.1 MB total | Generated from source + sample snapshot; regenerable | The cited screenshots are already in `docs/evidence/screenshots/`; no current doc links the HTML |
| `.scratch/*.png` not under `docs/evidence/` | small | Duplicates of moved evidence or intermediate shots | `docs/evidence/README.md` lists the retained set |
| `.scratch/bench-*.mjs`, one-off probe `.mjs` / `.ts` | small | Benchmark scripts are moved to `scripts/bench/`; preview generators are moved to `scripts/visual/`; probes are spent | `scripts/bench/` and `scripts/visual/` contain the reproducible scripts; no current doc links the probes |
| `.scratch/*.html` tracked fixtures not cited (`assistant-step.html`, `composer-fixture*.html`, `conversation-fixture.html`, `sidebar-fixture.html`) | ~65 KB | Superseded by `docs/evidence/fixtures/`; not cited by current docs | `git ls-files .scratch` is empty |
| `.scratch/deepseek-workbench/`, `.scratch/dsh-deepclaude-v1/` | moved | Historical docs now under `docs/archive/` | Old paths no longer exist; archive links resolve |
| `.scratch/host-packages`, `.scratch/host-*` | ~15.8 MB | Extracted host packages used for inspection only | No current doc or test reads them |
| `asar-probe/` | 3.7 MB, 69 files | Temporary asar extraction; reproducible from `D:\dsh\resources\app.asar` | Not referenced by docs, tests, or scripts |

All candidates above were removed on 2026-11-04. The table is retained as a record of what was disposable and why.

## Keep

- `docs/evidence/fixtures/` and `docs/evidence/screenshots/` — the cited evidence set.
- `scripts/bench/` — the three benchmark scripts cited by the release notes.
- `dsh-claude-desktop-theme/` and `dsh-claude-style/` — gitignored reference clones used by `check:port`; do not delete.
- `.mimosa/` — local tool state, not a project artifact; leave it alone and do not add it to the package.
- `C:\Users\tom\.dsh\cache\dsh-deepclaude\usage-v2.json` — runtime cache outside the repository; the host owns it.

## Verification after deletion

Run all of these to confirm the cleanup:

```powershell
# 1. Tracked scratch files are gone.
git ls-files .scratch

# 2. No current document links into scratch.
Select-String -Path README.md,GLOSSARY.md,docs\*.md,docs\adr\*.md -Pattern '\]\(\.scratch/'

# 3. Every relative Markdown link resolves.
node scripts/check-doc-links.mjs

# 4. The product gate is unchanged.
npm run check

# 5. The package contents are unchanged.
npm pack --dry-run
```

Do not run `git clean -fd` or `git clean -fdx`; the worktree contains pre-existing implementation work that must not be reset.

## Deletion record

- 25 tracked `.scratch` files were removed with `git rm -r .scratch`; the remaining untracked contents and `asar-probe/` were deleted explicitly.
- `.mimosa/`, `dsh-claude-desktop-theme/`, and `dsh-claude-style/` were kept: local tool state and the gitignored reference clones used by `check:port`.
- The preview generators now write to `artifacts/visual/`, which is gitignored; no current document links into `.scratch/`.
- The runtime cache at `C:\Users\tom\.dsh\cache\dsh-deepclaude\usage-v2.json` is outside the repository and was left untouched.
