# 01: Theme activation and root markers

**What to build:** The installable `dsh-deepclaude` theme plugin activates and deactivates in DSH Desktop without replacing host nodes. It publishes `data-dsh-deepclaude` and `data-dsc-theme`, owns a cleanup scope, and exposes the primary activation test seam. This is the first walking-skeleton slice: enabling the theme is visible; disabling it returns the stock UI with no residue.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Enabling the theme mounts it; disabling removes all theme-owned nodes/listeners and returns the stock UI.
- [x] `data-dsh-deepclaude` and `data-dsc-theme` are present while active and absent after teardown.
- [x] Host session/actions/view remain functional; no host React nodes are moved or replaced.
- [x] A feature failure is reported and cleaned up without preventing the rest of the theme from loading.
- [x] The activation seam can mount, assert markers/lifecycle, and unmount cleanly in a host-faithful harness.
- [x] No tab, file-viewer, or `urlTarget` registration exists; typecheck and architecture-boundary checks pass.

**Not in this ticket:**
- No `--dsc-*` token sheet or base shell styling (ticket 02).
- No settings UI, sidebar, conversation, composer, or right-workbench features.
- No brand switch, cost/balance/peak UI, or `dsh-cost-meter` dependency.

**Constraints:**
- Preserve `data-ds-dark-theme` / `color-scheme`.
- Use host slots/services/ports first; do not move host nodes.
- Windows rc.5 is Supported; macOS rc.5 is Best-effort/unverified; Web is out of scope.

## Implementation log

- 2026-11-02: Implemented at the activation seam.
- Behavior: activation publishes `data-dsh-deepclaude` + `data-dsc-theme`, preserves `data-ds-dark-theme`, isolates feature failures, and tears down idempotently without moving host nodes.
- Tests: 3 passing in `tests/activation.test.ts` (markers/teardown, failure isolation, idempotent cleanup).
- Gates: `npm run check` passes (typecheck, architecture, tests, build).
- Artifacts: client and host bundles build under `lib/`.
