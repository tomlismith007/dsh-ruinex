---
status: accepted
---

# Host build compatibility and graceful degradation

DSH Desktop rc.5 Windows reuses the rc.3 CSS-module prefix table 24/24, but macOS rc.5 is unverified and future builds may rehash classes. We pin `0.2.1-rc.5`, maintain a supported-build table plus a runtime probe, treat Windows rc.5 as Supported, macOS rc.5 as Best-effort, and degrade unknown builds to token-only + slot UI with a diagnostic.

Consequences: macOS and future builds may lose hash-dependent layout styling; the maintainer must refresh the prefix table from a new `app.asar` when the host changes.

Considered options: assuming cross-build class-name stability (rejected: hashes are build-specific), and requiring an exact build with no fallback (rejected: too brittle for users).

## Extension note (2026-11-05)

The manifest declares `engines.dsh` as `>=0.2.1-rc.5 <0.3.0-0` instead of one pinned release. The host decides whether to load with its own gate — `engines.dsh` alone, prereleases included — and the runtime probe decides styling, so a pinned release denied the whole plugin on every host patch even though `0.2.2-rc.1` kept the Windows frame class `mP3x-q_frame` and all 24 prefix values. The supported-build table still names what was verified, and an unverified frame or a rehashed table still degrades to token-only plus the diagnostic. A host minor needs a new declaration and a refreshed table.
