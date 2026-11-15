---
status: accepted
---

# v1 scope and fallback policy

The architecture package is separate from the v1 implementation. V1 covers the left sidebar, conversation, composer core, and right dual workbench; it owns only the host-projection-driven context ring as a context fallback, and provides no custom context breakdown, cost, balance, or peak UI. Compatibility is tiered as Supported (verified installed matrix), Best-effort (public slots/ports), and Unsupported (custom renderers, other themes, DOM replacers).

Consequences: v1 is narrower and more testable; users without `dsh-context` keep the host context surface, and there is no fee UI unless a plugin owns it. `dsh-cost-meter` is uninstalled and removed from the supported matrix.

Considered options: duplicating Context and fee panels (rejected: duplicate UI and inconsistent data), and promising arbitrary plugin compatibility (rejected: untestable).

## Extension note (2026-11-04)

The blank-session usage card is an accepted v1 surface and does not reopen the fee/context-panel exclusion. It is theme-owned, adds a host-half fold and cache, and serves one `GET /api/dsc-usage` snapshot; it shows token usage (workspace, input/output, daily history) and no cost, balance, peak, or context breakdown. The host-half data source and cache are specified in [ADR 0007](0007-token-heatmap-host-fold.md).

## Extension note (2026-11-15)

The composer model picker now shows a peak-rate badge on model rows. This is a narrow
exception to the peak-UI exclusion, limited to choosing a model; the usage card and the
rest of the theme still show no cost, balance, billing ledger or context breakdown. The
source, cache and failure policy are in [ADR 0032](0032-composer-rate-badges.md).
