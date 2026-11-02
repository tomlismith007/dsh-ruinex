---
status: accepted
---

# React-first hybrid architecture

`dsh-claude-desktop-theme` demonstrates that React components in host slots can add substantial UI while preserving host behavior, whereas `dsh-claude-style`'s DOM-takeover engine is powerful but expensive to maintain. We use React 18 + TypeScript + esbuild for all new UI, host slots and ports for integration, compat adapters only where the host exposes no service, and no custom scheduler/manifest engine in v1.

Consequences: the theme needs a small shared UI kit and strict compat boundaries; it gives up some pixel-level control over host-rendered content in exchange for upgradeability and plugin coexistence.

Considered options: a style-style DOM engine (rejected for complexity and host coupling), and replacing host UI wholesale (rejected as contrary to the host-preserving constraint).
