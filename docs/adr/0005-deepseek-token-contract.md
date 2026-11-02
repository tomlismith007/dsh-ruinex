---
status: accepted
---

# DeepSeek token and root-marker contract

The theme is DeepSeek-only and does not switch brand skins, but it still follows the host's light/dark mode. We use package `dsh-deepclaude`, token prefix `--dsc-*`, root markers `data-dsh-deepclaude` + `data-dsc-theme`, and preserve `data-ds-dark-theme` / `color-scheme` so ecosystem plugins that detect `data-dsh-*` classify the page correctly.

Consequences: all theme styling and settings use the `--dsc-*` namespace; Claude/Anthropic fonts, Clawd art, Sodium, and brand switching are excluded. The `data-dsh-deepclaude` marker is a compatibility requirement, not an optional alias.

Considered options: a single `data-dsc-theme` marker (rejected: ecosystem misclassification), and retaining a Claude brand skin (rejected by the user).
