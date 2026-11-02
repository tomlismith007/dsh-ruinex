# 24: Browser entry conditional and system-browser fallback

**What to build:** Make the Browser entry conditional on the host's browser kind. When the host exposes `browser`, the entry opens/themes the host browser pane; when it does not, the entry is hidden and external links use the system browser. The theme does not ship a webview, browser engine, or tab registration.

**Blocked by:** 21 (Right sidebar DockKit shell and tab styling)

**Status:** ready-for-agent

- [ ] When the host has a browser kind, the Browser entry is visible and opens the host browser pane.
- [ ] The browser pane receives theme surface/token styling where host hooks allow.
- [ ] When the host has no browser kind, the entry is hidden and external links open in the system browser.
- [ ] No custom webview, browser engine, or tab registration is added.
- [ ] No dead button or duplicate Browser tab remains.
- [ ] Cleanup removes listeners/observers on unmount.

**Not in this ticket:**
- No bottom workbench (ticket 23) or DockKit shell styling (ticket 21).
- No custom browser/webview implementation.
- No cost/balance/peak UI.

**Constraints:**
- Check the host browser kind before rendering the entry.
- Preserve host external-link policy.
