# 24: Browser entry conditional and system-browser fallback

**What to build:** Make the Browser entry conditional on the host's browser kind. When the host exposes `browser`, the entry opens/themes the host browser pane; when it does not, the entry is hidden and external links use the system browser. The theme does not ship a webview, browser engine, or tab registration.

**Blocked by:** 21 (Right sidebar DockKit shell and tab styling)

**Status:** done

- [x] When the host has a browser kind, the Browser entry is visible and opens the host browser pane.
- [x] The browser pane receives theme surface/token styling where host hooks allow.
- [x] When the host has no browser kind, the entry is hidden and external links open in the system browser.
- [x] No custom webview, browser engine, or tab registration is added.
- [x] No dead button or duplicate Browser tab remains.
- [x] Cleanup removes listeners/observers on unmount.

**Not in this ticket:**
- No bottom workbench (ticket 23) or DockKit shell styling (ticket 21).
- No custom browser/webview implementation.
- No cost/balance/peak UI.

**Constraints:**
- Check the host browser kind before rendering the entry.
- Preserve host external-link policy.

## Implementation log

- 2026-11-02: Implemented the conditional Browser entry.
- `BrowserEntryPort` is available only when the host exposes a `browser` tab kind and `sidebarRight.openTab`; the entry calls that host API.
- No webview, browser engine, or tab registration is added. Without the browser kind, no entry is rendered and host native actions remain.
- Styling uses `--dsc-*` tokens; cleanup removes the entry and style.
- Tests: available entry/open, absent fallback, native preservation; 51 tests total; client bundle 104,295 bytes.
