# 01: Walking skeleton — activation, root markers, tokens, host probe, settings shell

**What to build:** A installable `dsh-deepclaude` theme plugin that activates and deactivates in DSH Desktop without replacing host nodes. It publishes the `data-dsh-deepclaude` and `data-dsc-theme` root markers, mounts the `--dsc-*` token sheet, provides a compact theme settings section with enable and density, and exposes a host-build probe with Supported / Best-effort / Unknown states. The slice establishes the feature registry, typed feature environment, cleanup scope, minimal UI kit needed by settings, and the primary activation test seam. Enabling the theme visibly changes the shell surface; disabling it returns the stock UI with no residue.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Enabling the theme mounts tokens and root markers; disabling removes both and returns the stock UI.
- [ ] The compact settings section shows enable and density, persists the choice, and applies without a restart where the host supports live settings.
- [ ] The host-build probe reports Windows rc.5 as Supported and an unrecognized build as Unknown; Unknown degrades to token-only + slot UI with a visible diagnostic.
- [ ] A failing feature is reported and torn down without preventing other features from mounting.
- [ ] Typecheck, architecture-boundary checks, cleanup checks, and the no-forbidden-registration check pass.
- [ ] The activation seam can mount, assert visible DOM/tokens/settings, and unmount cleanly in a host-faithful harness.

**Not in this ticket:**
- No sidebar search, status grouping, edit-sidebar, conversation chrome, composer controls, or right-workbench theming.
- No full shared UI kit; only primitives required by the settings shell.
- No brand skin switch, custom brand takeover, cost/balance/peak UI, or `dsh-cost-meter` dependency.
- No tab, file-viewer, or `urlTarget` registration.
- No Playwright setup.

**Constraints:**
- Windows DSH `0.2.1-rc.5` is Supported; macOS rc.5 is Best-effort/unverified; DSH Web is out of scope.
- Preserve `data-ds-dark-theme` and `color-scheme`; light/dark follows the host.
- Use host slots/services/ports first; do not move or replace host React nodes.
- Keep the top-level service injection minimal (`slots`, `theme`, `locale`); optional services are probed, not injected.
