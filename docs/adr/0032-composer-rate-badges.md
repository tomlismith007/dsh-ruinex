---
status: accepted
---

# Composer model rows may show a peak-rate badge

The model picker shows the provider's current billing multiplier and the time to its next
switch. This is a model-choice aid, not a balance or cost panel: the theme still does not
show an account balance, a session cost, a billing ledger or a context breakdown.

The catalog is a versioned JSON document shipped beside the host half. The host serves it
on `/api/dsh-deepclaude/peakrate`, keeps the last valid copy in
`$DSH_HOME/cache/dsh-deepclaude/peakrate-v1.json`, and refreshes it from the public
`dsh-deepclaude` repository. A fetch, parse or validation failure keeps the shipped or
cached copy; a model with no matching clock carries no badge. The browser never contacts
the source directly.

This exception is limited to the composer model menu. It replaces the blanket peak-UI
exclusion for this one surface and leaves the no-cost/no-balance policy intact.

Revisit if the host publishes an authoritative billing-clock service or if the source
catalog stops carrying a stable schema.
