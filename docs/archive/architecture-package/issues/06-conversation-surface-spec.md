# Specify the conversation surface and injection points

Type: grilling
Status: open
Blocked by: 02
Label: wayfinder:grilling

## Question

Decide the v1 conversation surface, using the host API audit as evidence. The default is host-rendered content plus CSS and small slot injections; do not build a custom Markdown/message renderer.

Research 02 established: semantic `data-*`, ARIA, `data-slot`, and the stable Markdown class are usable; CSS-module class names are build-hashed and need the supported-build table; `dsh-claude-style`'s alpha.1/rc.2 selectors are not rc.5 contracts. Prefer header/process/tool-call sub-slots over rewriting message structure.

Cover:

- Conversation header: title, title dropdown menu, back/forward controls, right-panel entry, utilities, and narrow-width behavior.
- View tabs (conversation / trajectory) and which host labels are preserved.
- Markdown, code blocks, inline code, tables, links, blockquotes, and prose typography; which host classes/attributes are stable enough for CSS.
- Streaming behavior: new-text fade, edge fade, follow/auto-scroll, and reduced motion.
- Process folding / reasoning folding; process-row layout; tool-call summary and detail cards; file-change cards.
- Plan/task notices and the waiting/running line.
- Scrollbar styling and the floating scroll pill; which scroll owner is host vs theme.
- Empty/loading/error states for the conversation.

For each component, decide: **host-rendered + CSS**, **small React injection**, or **compat adapter**. Define token hooks, interface/port shape, and acceptance criteria.

Deliverable: conversation section for `docs/component-roadmap.md`, plus interface notes for `src/features/conversation` and `src/compat`. Text only.

HITL: the human must confirm the host-rendered boundary and any exceptions.
