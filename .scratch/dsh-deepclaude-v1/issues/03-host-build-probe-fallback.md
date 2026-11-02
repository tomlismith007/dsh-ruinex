# 03: Host-build probe and unknown-build fallback

**What to build:** A host-build probe and supported-build state for DSH Desktop. Windows rc.5 is recognized as Supported; an unknown frame/build is reported as Unknown and degrades to token-only + slot UI with a visible diagnostic. macOS is reported as Best-effort/unverified, not silently claimed.

**Blocked by:** 01 (Theme activation and root markers), 02 (Design tokens and base shell styling)

**Status:** ready-for-agent

- [ ] The probe reports Windows rc.5 as Supported using the host frame/platform markers.
- [ ] An unrecognized build reports Unknown and keeps token-only + slot UI instead of applying hash-dependent layout.
- [ ] The diagnostic is visible but non-blocking and disappears when the theme is removed.
- [ ] macOS is reported as Best-effort/unverified; Web is out of scope.
- [ ] The probe does not throw during startup and cleans up any observers.
- [ ] The supported-build state is inspectable in the activation seam.

**Not in this ticket:**
- No new feature UI; no settings; no sidebar/conversation/composer/right-workbench behavior.
- No macOS support claim without an `app.asar` check.
- No cost/balance/peak UI.

**Constraints:**
- Never apply hash-dependent CSS on an unknown build.
- Do not move host nodes or register tabs/viewers/`urlTarget`.
- Keep the probe read-only.
