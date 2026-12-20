# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

Layout: **single-context**.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root: it fixes this project's vocabulary (宿主, 主题插件, 组件, 功能模块, 所有权层级, 右侧栏, 底部工作台, 双工作台).
- **`docs/adr/`**: read the ADRs that touch the area you are about to work in. The series runs `0001`–`0020`; the ones cited most often are the React-first hybrid, the host/plugin boundary, the host build compatibility table, the scope and fallback policy, and the DeepSeek token contract.
- **`docs/requirements.md`** and **`docs/ownership-matrix.md`** carry the scope layers and the per-surface owner; check them before proposing work on a surface you have not touched.

If a file is missing, proceed silently. `/domain-modeling` creates these lazily when terms or decisions actually get resolved.

## Reference clones are not contexts

`docs/references/dsh-claude-style/` and `docs/references/dsh-claude-desktop-theme/` sit inside the working tree, are listed in `.gitignore`, and are not tracked by this repo. Read them as reference sources: they have their own `AGENTS.md`, own ADRs under their own `docs/adr/`, and own conventions. Do not apply this repo's rules to them, and do not write into them unless the task names one as the target.

The Claude-branded theme is also the source of the conversation implementation that the port script copies into this repo. When a change belongs to that implementation, it lands in the reference clone first and is carried here by the port, not hand-edited in both places. The port checks compare against that clone's working tree, so keep it at the commit the port was verified against while running `npm run check`; the current baseline is `53cf7f3`.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary or the ownership matrix avoids.

If a concept you need isn't in the glossary yet, that's a signal: either you are inventing language the project doesn't use (reconsider), or there is a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0004 (scope and fallback policy), but worth reopening because…_
