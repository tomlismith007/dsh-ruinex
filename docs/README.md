# Documentation map

Status: current. This is the entry point for the repository's documents. It separates the behavior contract, historical records, and local evidence so that no current document depends on local scratch output.

## Authority order

1. [requirements.md](requirements.md) and [ownership-matrix.md](ownership-matrix.md) — behavior, ownership, fallbacks, and acceptance.
2. [docs/adr/](adr/) — accepted trade-offs that constrain the implementation.
3. [release-notes.md](release-notes.md) — shipped surfaces, evidence, limits, and sign-off.
4. [README.md](../README.md) — onboarding and the short capability summary.
5. [GLOSSARY.md](../GLOSSARY.md) — shared project language.

When documents disagree, the higher item wins. A release note does not override a requirement; an ADR records why a requirement changed.

## Layers

| Layer | Location | Status | Use |
| --- | --- | --- | --- |
| Current | `README.md`, `docs/*.md`, `docs/adr/`, `GLOSSARY.md` | maintained | normative |
| Historical | [docs/archive/](archive/) | frozen | provenance and rationale only |
| Evidence | [docs/evidence/](evidence/) | snapshots and reproduction | never normative |
| Local output | `artifacts/` | ignored, disposable | never linked from current docs |

## Current documents

- [requirements.md](requirements.md) — implemented surface, functional requirements, quality gates, verification limits.
- [ownership-matrix.md](ownership-matrix.md) — per-surface owner, data source, fallback, and acceptance.
- [release-notes.md](release-notes.md) — v1 release record, evidence, known limits.
- [adr/0001-react-first-hybrid.md](adr/0001-react-first-hybrid.md) — React-first hybrid architecture.
- [adr/0002-host-plugin-boundary.md](adr/0002-host-plugin-boundary.md) — host and third-party plugin boundary.
- [adr/0003-host-build-compatibility.md](adr/0003-host-build-compatibility.md) — host build compatibility.
- [adr/0004-scope-and-fallback-policy.md](adr/0004-scope-and-fallback-policy.md) — scope and fallback policy.
- [adr/0005-deepseek-token-contract.md](adr/0005-deepseek-token-contract.md) — token and root-marker contract.
- [adr/0006-right-panel-geometry-layer.md](adr/0006-right-panel-geometry-layer.md) — right-panel geometry over host float/dock.
- [adr/0007-token-heatmap-host-fold.md](adr/0007-token-heatmap-host-fold.md) — usage card host fold and cache.
- [adr/0008-files-tree-collapse-at-seam.md](adr/0008-files-tree-collapse-at-seam.md) — the Files tree collapses past its own floor.
- [adr/0009-files-tree-takeover-motion.md](adr/0009-files-tree-takeover-motion.md) — the takeover is drawn, not switched.
- [adr/0010-pane-pass-per-frame.md](adr/0010-pane-pass-per-frame.md) — one pane pass per frame, and a pass is bounded.
- [adr/0011-panel-edge-hit-area.md](adr/0011-panel-edge-hit-area.md) — the panel's edge is hit where it is drawn, and a column drag costs the transcript once.
- [adr/0012-work-steps-expand-by-default.md](adr/0012-work-steps-expand-by-default.md) — work steps open by default, through the host's own disclosures (superseded by ADR 0019).
- [adr/0013-tool-call-groups.md](adr/0013-tool-call-groups.md) — one row per run, and the call itself laid out to read.
- [adr/0014-summary-shape-and-row-preview.md](adr/0014-summary-shape-and-row-preview.md) — a collapsed run counts its edits, and a work-step row keeps its preview.
- [adr/0015-one-running-line.md](adr/0015-one-running-line.md) — one running line names what the fish is doing.
- [adr/0016-files-tree-row-affordances.md](adr/0016-files-tree-row-affordances.md) — tree rows say where they point, and act on it.
- [adr/0017-mascot-clips-from-gifs.md](adr/0017-mascot-clips-from-gifs.md) — the composer mascot plays build-time WebP clips, not the source GIFs.
- [adr/0018-composer-draft-memory.md](adr/0018-composer-draft-memory.md) — the New Session draft memory replays the composer's own input, not host session state.
- [adr/0019-work-steps-fold-by-default.md](adr/0019-work-steps-fold-by-default.md) — a settled turn folds its work, and the closed line counts it.
- [adr/0020-thinking-rows-follow-the-model.md](adr/0020-thinking-rows-follow-the-model.md) — a thinking row opens while the model reasons, closes when it settles, and draws its detail as prose.
- [adr/0021-reply-surface-follows-claude-style.md](adr/0021-reply-surface-follows-claude-style.md) — the reply surface follows the Claude-style reference, and the transcript retires its port.
- [adr/0022-running-thought-window.md](adr/0022-running-thought-window.md) — a running thought caps its body at the reference window, follows its end, and hands the body back when it settles.
- [adr/0023-tool-rows-return-to-host.md](adr/0023-tool-rows-return-to-host.md) — tool rows are the host's own again, and the running line rides the host's row.
- [adr/0024-every-work-header-counts.md](adr/0024-every-work-header-counts.md) — every work-step header carries the counted sentence, including the run the host leaves unfolded.
- [adr/0025-actions-visible-at-rest.md](adr/0025-actions-visible-at-rest.md) — the turn's clock and action strip are painted at rest, not on hover.
- [adr/0026-files-navigator-owns-coexistence.md](adr/0026-files-navigator-owns-coexistence.md) — on 0.2.2+, the host's preview navigator owns the Files tree/content split.
- [adr/0027-preview-tree-leading-edge.md](adr/0027-preview-tree-leading-edge.md) — the preview tree paints on the leading edge, the Files mark is its switch, and the host keeps its state.
- [adr/0028-windows-header-band.md](adr/0028-windows-header-band.md) — the Windows conversation header rises into the native caption row without reparenting its host nodes.
- [adr/0029-preview-tree-collapse-at-floor.md](adr/0029-preview-tree-collapse-at-floor.md) — a pull past the host preview tree's floor closes it through the native toggle.
- [gifs/README.md](gifs/README.md) — the mascot's source GIFs, state map, and asset rebuild.

## Historical documents

[docs/archive/](archive/) holds completed planning, ticket series, and UI analyses. They are frozen: do not edit their conclusions, and do not cite them as current behavior. Only link fixes and a status banner are allowed.

Completed cleanup record: [archive/scratch-cleanup-2026-11-04.md](archive/scratch-cleanup-2026-11-04.md).

## Evidence

[docs/evidence/](evidence/) holds the small set of fixtures, screenshots, and scripts that current release notes cite. Screenshots are local snapshots, not a supported interface; the scripts are the reproducible part.

## Rules

- Do not link `.scratch/` or `artifacts/` from `README.md`, `docs/*.md`, `docs/adr/`, or `GLOSSARY.md`.
- New behavior goes into `requirements.md` and `ownership-matrix.md`; a hard trade-off gets an ADR.
- Completed analysis goes to `docs/archive/`, not `docs/`.
- Evidence is referenced by path under `docs/evidence/` or `scripts/`; it never becomes a second spec.
- `npm run check` does not depend on the archive or on local output.
