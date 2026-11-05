# Archive

Status: frozen. These documents record how the project got here; they are not the current behavior contract.

Read [docs/README.md](../README.md) first. Current behavior lives in [requirements.md](../requirements.md) and [ownership-matrix.md](../ownership-matrix.md); decisions live in [docs/adr/](../adr/).

## Mapping

| Old location | Archived location |
| --- | --- |
| `.scratch/deepseek-workbench/` | `docs/archive/architecture-package/` |
| `.scratch/dsh-deepclaude-v1/` | `docs/archive/v1-implementation/` |
| `docs/ui/ui-component-inventory.md` | `docs/archive/ui-analysis/ui-component-inventory.md` |
| `docs/ui/right-panel-port-analysis.md` | `docs/archive/ui-analysis/right-panel-port-analysis.md` |
| `docs/ui/conversation-and-file-preview-analysis.md` | `docs/archive/ui-analysis/conversation-and-file-preview-analysis.md` |

## What is here

- **architecture-package** — the completed Wayfinder deliverable: map, spec, decision tickets, and two research reports.
- **v1-implementation** — the v1 ticket series, archived broad tickets, implementation log, and spec pointer.
- **ui-analysis** — the reference inventory and the two completed port analyses (right panel and conversation/file preview).

## Reading rules

- A statement here describes the state at the time it was written, not today's behavior.
- Ticket status is historical. A "done" ticket does not by itself prove the current build.
- Links were rewritten for the new location; content and conclusions were not rewritten.
- If a historical claim is still needed as current, restate it in `requirements.md`, an ADR, or the release notes.

## Why keep it

The archive preserves the reasoning that is not obvious from the final code: the reference baseline, the rejected options, the host-contract measurements, and the ticket-level acceptance history. It is deliberately out of the package (`package.json.files` does not include `docs/`).
