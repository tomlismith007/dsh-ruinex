# 03: Host-build probe and unknown-build fallback

**What to build:** A host-build probe and supported-build state for DSH Desktop. Windows rc.5 is recognized as Supported; an unknown frame/build is reported as Unknown and degrades to token-only + slot UI with a visible diagnostic. macOS is reported as Best-effort/unverified, not silently claimed.

**Blocked by:** 01 (Theme activation and root markers), 02 (Design tokens and base shell styling)

**Status:** done

- [x] The probe reports Windows rc.5 as Supported using the host frame/platform markers.
- [x] An unrecognized build reports Unknown and keeps token-only + slot UI instead of applying hash-dependent layout.
- [x] The diagnostic is visible but non-blocking and disappears when the theme is removed.
- [x] macOS is reported as Best-effort/unverified; Web is out of scope.
- [x] The probe does not throw during startup and cleans up any observers.
- [x] The supported-build state is inspectable in the activation seam.

## Implementation log

- 2026-11-02: Implemented host-build detection and fallback.
- Detection: Windows rc.5 `mP3x-q_frame` → Supported; macOS rc.3 `PIRFFq_frame` → Best-effort; other frames → Unknown; missing frame → Pending with a single observer until the frame appears.
- Fallback: Unknown keeps tokens mounted and adds a visible, non-blocking `data-dsc-host-diagnostic`; state is exposed on `data-dsc-host-build` / `data-dsc-host-support`.
- Tests: 11 passing, including macOS best-effort, Windows supported, unknown diagnostic, pending re-probe, teardown.
- Gates: `npm run check` passes; client bundle 9,412 bytes.

**Not in this ticket:**
- No new feature UI; no settings; no sidebar/conversation/composer/right-workbench behavior.
- No macOS support claim without an `app.asar` check.
- No cost/balance/peak UI.

**Constraints:**
- Never apply hash-dependent CSS on an unknown build.
- Do not move host nodes or register tabs/viewers/`urlTarget`.
- Keep the probe read-only.
