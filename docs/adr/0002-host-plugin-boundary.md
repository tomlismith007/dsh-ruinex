---
status: accepted
---

# Host and third-party plugin boundary

The right sidebar belongs to the host's DockKit, not to `dsh-better-sidebar`; better-sidebar owns only the bottom workbench. We theme the host DockKit and the plugin-owned bottom panel through stable hooks/tokens, keep `dsh-better-sidebar` and `dsh-context` as optional peers, and never register tabs, file viewers, or `urlTarget`.

Consequences: the theme cannot promise identical UI for arbitrary plugins; it needs capability detection and defined fallbacks. In exchange, it avoids duplicate Files/Browser/Terminal surfaces and preserves plugin behavior.

Considered options: registering tabs/viewers to own the workbench (rejected: duplicate UI and host conflicts), and a hard dependency on better-sidebar (rejected: install friction and fallback loss).
