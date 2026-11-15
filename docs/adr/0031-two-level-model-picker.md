---
status: accepted
---

# The model picker is a two-level projection of the host directory

The host's `modelDirectories` service owns one session's model catalog, selection and
loading state. The theme draws two levels over that one source: the first level carries the
official or account route, the chosen quick providers and the current model; the second
level carries the remaining catalog or the whole catalog while searching. The theme keeps
only the last snapshot that could name the current model, so the host's selection
round-trip can clear `groups` and `current` without blanking the seat.

The model and Effort controls share that projection. A session switch clears the held
snapshot before the next directory resolves. The primary composer's model slot, excluding
`[data-sidebar-chat]`, is the only seat the theme takes over. A third-party slot registration
with a non-zero priority wins the seat and makes the theme hand the native control back.
The same component can be mounted externally against a caller-provided directory.

Consequences: the host remains the only selection authority; the theme adds no second
selected model or catalog. The menu's search, provider folds and Agent Teams option are
presentation and command surfaces over host data. A host without `modelDirectories` keeps
its native picker.

Revisit when the host publishes a complete composer model menu API that includes catalog
loading, selection errors, external mounts and the Agent Teams option.
