---
status: accepted
---

# Host build compatibility and graceful degradation

DSH Desktop rc.5 Windows reuses the rc.3 CSS-module prefix table 24/24, but macOS rc.5 is unverified and future builds may rehash classes. We pin `0.2.1-rc.5`, maintain a supported-build table plus a runtime probe, treat Windows rc.5 as Supported, macOS rc.5 as Best-effort, and degrade unknown builds to token-only + slot UI with a diagnostic.

Consequences: macOS and future builds may lose hash-dependent layout styling; the maintainer must refresh the prefix table from a new `app.asar` when the host changes.

Considered options: assuming cross-build class-name stability (rejected: hashes are build-specific), and requiring an exact build with no fallback (rejected: too brittle for users).
