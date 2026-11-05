---
status: accepted
---

# Files tree rows say where they point, and act on it

A tree row shows a basename, clipped by whatever width the pane has, and nothing else. Two files that share a name in different folders read identically, and a row three levels down loses its head behind the indent. The host's Files package mounts no tooltip and no context menu on a row at all: the row carries no `title`, and of the seventy-six client bundles in the shipped `app.asar` only `dsh-client-ui-trajectory` and `dsh-experimental-session-inspector` mention `ContextMenu` — the Files tree is not one of them. A right click on a row therefore gets the browser's own page menu. The reference theme draws neither affordance either, so this is an extension of this repository, not a port.

The row does carry the whole path: `li[data-files-entry][data-files-path="<absolute path>"]`, joined by the host with `/` on every platform, so a Windows row can read `D:\repo/docs/a.ts`. The workspace root is on `[data-files-root]`. Everything below reads those two attributes and adds nothing to the host's nodes.

## Decision

**One delegated listener set, not a per-row decoration.** `compat/files-row.ts` resolves a row from an event target — `closest('[data-files-entry]')` inside `[data-files-body]`, skipping a row the filter has hidden — and both modules listen on `document`, reading the row's own path when they need it. No `MutationObserver`, no attribute written onto a row, so a host re-render cannot lose the affordance and no host node is rewritten (FR1).

**The tooltip is a body-level float.** After a 400 ms rest it shows the whole name and the directory above it, made relative to `[data-files-root]` (the workspace's own name when the row sits at the root), because the pane clips its own overflow and a tooltip drawn inside the tree would be cut off on the last visible row. It is `pointer-events: none`: it sits under the pointer that is reading the row, and a pointer-taking surface there would eat the row's hover and flicker on and off. It is placed once per show — fixed under the row, clamped into the viewport, flipped above it when the room below runs out — and any scroll, press, right click, Escape or resize retires it rather than chasing the row.

**The menu is the row's missing verbs.** A right click (or Shift+F10, which carries no pointer position and anchors on the row) opens `复制 ▸ 绝对路径 / 相对路径 / 文件名`, then `在文件资源管理器中显示` and `打开` — the last one only on a file row. The copy is Chinese on a zh host and English otherwise, read per open from `<html lang>` like the pane chrome's own copy. Arrow keys and Home/End walk it, →/Enter opens the submenu, Escape leaves the submenu and then the menu, and focus goes back to the row's button on the way out.

**The host verbs come through a port.** `FileActionsPort` (`available`, `open`, `reveal`) joins `HostServices`; `compat/host-services.ts` resolves `remote.session` lazily (`get('remote.session')`, else `remote.session`) and calls the same `openWorkspacePath({ path })` and `openWorkspacePath({ path, action: 'reveal' })` the host's own open-in-app button calls, probing `canOpenWorkspacePath()` once for `available()`. `remote.session` is deliberately not added to `inject`: a host build that does not publish it would fail activation for the whole theme, so a missing port costs the two host items and keeps the copies.

**The row path is passed, not the display path.** Host calls receive `data-files-path` verbatim — it is the value the tree itself opens. Only the copies re-derive a form: the absolute copy restores `\` on a drive or UNC path so it pastes into Explorer, the relative copy goes through the existing `relativeFilePath()` against the root, and the name is the last segment of either separator.

**One clipboard writer.** `compat/clipboard.ts` takes the async-then-`execCommand` fallback out of `compat/tool-call-details.ts`, which keeps its export as an alias so its own callers and tests are untouched. Two copies of that fallback would drift the first time a renderer denied the async API differently. This is the release's only port deviation, and it is two entries: the added import and the replaced function.

**"Attach as context" is not offered.** The host exposes no way to attach a file to a composer draft: `ctx.provide` publishes eight services (locale, chatFileMentions, feedbackUi, theme, cordisInspect, dynamicCordisRunner, inspector, sessionLogDownload); `chatFileMentions` renders mentions in a closing message, it does not add one; `dsh-client-ui-input-trigger` exports classes and provides nothing; and the composer is a ProseMirror editor, so a synthetic text insertion is not a supported path. A menu row that silently did nothing would be worse than its absence, so the menu offers the verbs the host actually has.

## Evidence

- `tests/files-menu.test.ts` (14 tests) mounts the modules over the host's tree shape in jsdom: the tooltip appears after exactly 400 ms and never before, carries the whole name and the relative directory, names the workspace on a root-level row, and leaves on a pointer out, Escape and a scroll; a right click on a file offers the three copy forms plus reveal and open, a directory row has no open item, an English host reads `Copy / Show in File Explorer / Open`; each copy item writes its own form (`D:\repo\src\app.ts`, `src/app.ts`, `app.ts`); the host receives the row path exactly as the tree carries it; a failed copy says `复制失败，请重试` instead of pretending; without a port the menu keeps only the copies; the keyboard walks the menu, the submenu and back to the row's button; an outside press closes it; the feature mounts the sheet and both affordances, and unmounting takes the menu and its listeners with it.
- `tests/file-paths.test.ts` (4 tests) pins the three path forms and the separator rule.
- `node scripts/check-conversation-port.mjs` → `17/17 files match the reference (10 documented deviation(s))`; `node scripts/check-right-panel-port.mjs` → `right panel port matches the reference` with no new deviation.
- `npm run check` passes: typecheck, architecture boundaries, both port checks, build, 189 tests, and the 1.5 MB bundle gate (`Client bundle is 659803 bytes (budget 1572864)`).

## Rejected

- **A `title` attribute on each row.** The native tooltip is one unstyled line, browser-timed, cannot show a muted second line, cannot be positioned or themed, and never appears for a keyboard or touch reader.
- **Anchoring the float inside the pane.** The tree scrolls and clips its overflow, so a tooltip or menu drawn there is cut off on the last visible row — the case where the path matters most.
- **Reusing the pane tile menu's `popup()`.** That controller owns the pane chrome's anchors and layout, has no submenu, and lives in a ported file; the row menu needs a pointer anchor and a second level.
- **A theme-owned row component.** The host owns the row (FR1); a clone would lose the host's disclosure state, selection and drag targets.
- **Opening the file on double click as a second verb.** The host's own click already opens it; a menu that repeats the row's click adds nothing.
- **The reference's "Attach as context".** No host API exists (above).

## Cost

Two compat modules, one style sheet, one port deviation pair and one optional host port. The two host verbs appear only while `remote.session` answers; the tooltip is measured once per show rather than tracking the row, so a scroll retires it instead of moving it. The menu's copy forms re-derive from the row's own path, so a host that ever stops joining with `/` would show a wrong absolute copy — the reveal and open calls are unaffected because they pass the value through.
