---
status: accepted
---

# Right panel: a ported geometry layer over host float/dock

**Amendment (2026-11-11):** on DSH 0.2.2+, the host owns the Files tree/content split through `[data-files-navigator]`; the theme stands down for the Files tab set. See [ADR 0026](0026-files-navigator-owns-coexistence.md). The geometry below still applies to older hosts and non-Files pane groups.

The right panel is a first-party port of `dsh-claude-desktop-theme`'s `right-panel` feature: one CSS pair (card frame + chrome) and one imperative layer that reads the host's DockKit panes and tiles them. The layer never opens, closes, or moves a tab itself — it calls `sidebarRight.float(tabId, rect)` and `sidebarRight.dock(paneId)` through the adapter, and the host keeps owning every tab, its content, and its lifecycle. Files, terminal, browser, and previews stay host surfaces; the theme supplies the card, the strip, the tab chrome, the Files filter, the split rectangles, maximize, and the pane menus.

Consequences: right-panel geometry is theme-owned, which supersedes "theme does not own geometry" for the right panel only (requirements §5.4, ownership-matrix §4). FR2 still holds — no `sidebarRightTabs` registration, no tab, no file viewer, no `urlTarget`; the only new host surface used is the port's optional `float`/`dock`, which is capability-detected, and a host without it keeps the card and gets no pane layer. The port carries a cost: the ported modules are hash-agnostic copies, `scripts/port-right-panel.mjs` re-runs the mechanical rename when the reference moves, and every host build change must be re-verified against `data-dockkit-*` hooks rather than class names.

Considered options: a CSS-only restyle of the DockKit card (rejected: cannot reproduce tiled panes, maximize, or pane chrome, and leaves the reference's UI half-ported); forking the reference as a separate plugin (rejected: two plugins would fight over the same host columns and the theme would stop being one package); the ported layer with a port contract (chosen: one package, host-owned tabs, reference-faithful UI).
