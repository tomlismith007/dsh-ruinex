# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual strings used in this repo's tracker.

| Canonical role   | String used here   | Meaning                                  |
| ---------------- | ------------------ | ---------------------------------------- |
| `needs-triage`   | `needs-triage`     | Maintainer needs to evaluate this issue  |
| `needs-info`     | `needs-info`       | Waiting on reporter for more information |
| `ready-for-agent`| `ready-for-agent`  | Fully specified, ready for an AFK agent  |
| `ready-for-human`| `ready-for-human`  | Requires human implementation            |
| `wontfix`        | `wontfix`          | Will not be actioned                     |

The tracker is local markdown, so the string goes on the `Status:` line at the top of the file rather than on a label in a web UI.

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding string from the middle column.

Edit the middle column to match whatever vocabulary the repo ends up using.
