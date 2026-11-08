#!/usr/bin/env node
/**
 * Verifies that the right-panel port is still the reference implementation.
 *
 *   node scripts/check-right-panel-port.mjs
 *
 * `port-right-panel.mjs` copies the reference files and rewrites their
 * namespace. This script re-applies that rewrite in memory and compares the
 * result with what is committed, so any edit to a ported file shows up as
 * drift instead of silently diverging from `dsh-claude-desktop-theme`.
 *
 * A handful of edits are intentional and are modelled below, not tolerated:
 * each one is a named substitution that must still apply, so the check fails
 * both when a ported file drifts and when a reference upgrade invalidates a
 * deviation.
 *
 * The reference clone is gitignored, so a checkout without it passes with a
 * note: CI never sees the clone and must not fail on its absence.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = resolve(root, 'dsh-claude-desktop-theme/src/client')
const target = resolve(root, 'src/client')

const FILES = [
  'features/right-panel/frame.css',
  'features/right-panel/right-panel.css',
  'compat/right-panes.ts',
  'compat/pane-tiles.ts',
  'compat/pane-chrome.ts',
  'compat/pane-icons.ts',
  'compat/pane-labels.ts',
  'compat/files-pane.ts',
  'compat/relative-file-path.ts',
  'compat/mutation-scope.ts',
  'compat/browser-menu.ts',
]

const RENAMES = [
  ['html[data-dsh-ccd-style="true"]', 'body[data-dsh-deepclaude]'],
  ["html[data-dsh-ccd-style='true']", 'body[data-dsh-deepclaude]'],
  ['data-ccd-', 'data-dsc-'],
  ['--ccd-', '--dsc-rp-'],
  ["'../contracts/ports.ts'", "'../contracts/right-panel.ts'"],
  ['"../contracts/ports.ts"', '"../contracts/right-panel.ts"'],
]

/**
 * Intentional deviations, keyed by ported path. Every entry must still match
 * the reference text (after renaming), so a reference upgrade that changes one
 * of these lines fails the check instead of dropping the deviation silently.
 */
const DEVIATIONS = {
  'compat/pane-tiles.ts': [
    {
      why: 'the shared clamp lives in core/numbers.ts',
      from: [
        '/** Stateful two-column tiling. Closing a view keeps its neighbours in place;',
        ' * each column has its own row sizes, as in the Claude sidebar recording. */',
      ],
      to: [
        "import { clamp } from '../core/numbers.ts'",
        '',
        '/** Stateful two-column tiling. Closing a view keeps its neighbours in place;',
        ' * each column has its own row sizes, as in the Claude sidebar recording. */',
      ],
    },
    {
      why: 'the local clamp moved to core/numbers.ts',
      from: [
        'function clamp(value: number, minimum: number, maximum: number): number {',
        '  return Math.min(Math.max(value, minimum), Math.max(minimum, maximum));',
        '}',
        '',
        '',
      ],
      to: [],
    },
  ],
  'compat/pane-labels.ts': [
    {
      why: 'the shared language detector lives in core/locale.ts',
      from: [
        '/**',
        " * The words the right panel's panes add (DESIGN.md §6.9).",
      ],
      to: [
        "import { themeLanguageOf } from '../core/locale.ts';",
        '',
        '/**',
        " * The words the right panel's panes add (DESIGN.md §6.9).",
      ],
    },
    {
      why: 'the shared language detector lives in core/locale.ts',
      from: [
        'export function paneLanguage(document: Document): PaneLanguage {',
        "  const language = (document.documentElement.lang || globalThis.navigator?.language || '').toLowerCase();",
        "  return language.startsWith('zh') ? 'zh' : 'en';",
        '}',
      ],
      to: [
        'export function paneLanguage(document: Document): PaneLanguage {',
        '  return themeLanguageOf(document);',
        '}',
      ],
    },
  ],
  'compat/right-panes.ts': [
    {
      why: 'this repo has no cordis fiber: the caller passes the port it already resolved',
      from: [
        "import type { Context } from '@deepseek-ai/cordis';",
        "import type { Disposer, SidebarRightPort, SidebarTabRecord } from '../contracts/right-panel.ts';",
      ],
      to: [
        "import { supportsPanes, type Disposer, type SidebarRightPort, type SidebarTabRecord } from '../contracts/right-panel.ts';",
        "import { themeLanguageOf } from '../core/locale.ts';",
        "import { frameScheduler } from './frame.ts';",
      ],
    },
    {
      why: 'the shared language detector lives in core/locale.ts',
      from: [
        "  const zh = () => (document.documentElement.lang || globalThis.navigator?.language || '').toLowerCase().startsWith('zh');",
      ],
      to: [
        "  const zh = () => themeLanguageOf(document) === 'zh';",
      ],
    },
    {
      why: 'the mount is gated by the port capability, not by a fiber injection',
      from: [
        'export function mountRightPanes(ctx: Context, document: Document, report: (error: unknown) => void): Disposer {',
        "  const registration = ctx.inject(['sidebarRight'], scope => {",
        '    const sidebar = (scope as Context & { sidebarRight?: SidebarRightPort }).sidebarRight;',
        "    if (typeof sidebar?.float !== 'function' || typeof sidebar.dock !== 'function') return () => {};",
        '    return createRightPanes(document, sidebar, report);',
        '  });',
        '  return () => { void registration.dispose(); };',
        '}',
      ],
      to: [
        '/**',
        " * Lay the right panel out as floating panes over the host's DockKit.",
        ' *',
        " * `sidebar` is the host's right-sidebar controller, resolved by the caller from",
        " * the plugin's port surface. A host that cannot float a tab keeps the CSS-only",
        ' * card and nothing here installs.',
        ' */',
        'export function mountRightPanes(sidebar: SidebarRightPort | undefined, document: Document, report: (error: unknown) => void): Disposer {',
        '  if (!supportsPanes(sidebar)) return () => {};',
        '  return createRightPanes(document, sidebar, report);',
        '}',
      ],
    },
    {
      why: 'the tree seam collapses the tree past the end of its travel: a detent constant',
      from: [
        'const GAP = 12;',
        'const HEADER = 32;',
      ],
      to: [
        'const GAP = 12;',
        'const HEADER = 32;',
        "/** Pixels of pull past the tree's narrowest width before it collapses. The",
        ' * tree has no width below the minimum the model already enforces, so the drag',
        ' * ends where its travel used to end and then hides instead of stopping. */',
        'const COLLAPSE_PULL = 8;',
        '/** Held for one transition — the sheet\'s 200 ms plus a frame — so the takeover',
        ' *  a collapse draws runs while the geometry under it holds still. */',
        "const MOTION_ATTRIBUTE = 'data-dsc-pane-motion';",
        'const MOTION_MS = 240;',
      ],
    },
    {
      why: 'the files boundary carries the tree pane, so the collapse is a click on the tree control',
      from: [
        'interface Boundary {',
        '  readonly key: string;',
        '  readonly seam: PaneSeam;',
        '  readonly extent: number;',
        '  readonly minimum: number;',
        '  readonly files: boolean;',
        '  readonly value: number;',
        '}',
      ],
      to: [
        'interface Boundary {',
        '  readonly key: string;',
        '  readonly seam: PaneSeam;',
        '  readonly extent: number;',
        '  readonly minimum: number;',
        '  readonly files: boolean;',
        '  readonly value: number;',
        '  /** The Files tree pane this seam resizes. The tree\'s own control owns the',
        '   * hidden state, so the collapse is a click on it, not a second flag. */',
        '  readonly tree?: HTMLElement;',
        '}',
      ],
    },
    {
      why: 'the tree seam hides the tree past its narrowest width instead of going dead there',
      from: [
        '  const moveBoundary = (state: SessionState, boundary: Boundary, fraction: number, layout: PaneLayout, fileShare: number) => {',
        '    if (boundary.files) state.fileShare = Math.min(1 - boundary.minimum, Math.max(boundary.minimum, fileShare + fraction));',
        '    else state.layout = resizePanes(layout, boundary.seam, fraction, boundary.minimum);',
        '    schedule();',
        '  };',
      ],
      to: [
        '  const moveBoundary = (state: SessionState, boundary: Boundary, fraction: number, layout: PaneLayout, fileShare: number) => {',
        '    if (boundary.files) {',
        '      /* The tree is drawn where the width model puts it, which is not always',
        '         where the last share points: a narrower card raises the floor and leaves',
        '         the share under it. Measuring the pull from that floor keeps the drag',
        '         on the edge the reader can see, so a rightward pull grows the tree',
        '         instead of ending the drag it never left. */',
        '      const drawn = Math.min(1 - boundary.minimum, Math.max(boundary.minimum, fileShare));',
        '      const next = drawn + fraction;',
        '      /* The tree stops at its narrowest usable width, so the seam used to go',
        '         dead there. Past that wall the same drag now ends: pull further than',
        '         the detent and the tree hides, exactly where the travel ran out. */',
        '      if (next < boundary.minimum && (boundary.minimum - next) * boundary.extent >= COLLAPSE_PULL) {',
        '        endDrag();',
        '        boundary.tree?.querySelector<HTMLButtonElement>(\'[data-dsc-files-toggle]\')?.click();',
        '        return;',
        '      }',
        '      state.fileShare = Math.min(1 - boundary.minimum, Math.max(boundary.minimum, next));',
        '    } else state.layout = resizePanes(layout, boundary.seam, fraction, boundary.minimum);',
        '    schedule();',
        '  };',
      ],
    },
    {
      why: 'the files seam keeps a handle on its tree pane for the collapse',
      from: '          extent: rect.width, minimum: Math.min(0.4, 140 / rect.width), files: true, value: width / rect.width });',
      to: '          extent: rect.width, minimum: Math.min(0.4, 140 / rect.width), files: true, tree, value: width / rect.width });',
    },
    {
      why: 'the layer holds the motion mark itself, because it is the only place that sees the flip',
      from: [
        '  const setProperty = (node: HTMLElement, name: string, value: string) => {',
        '    if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);',
        '  };',
      ],
      to: [
        '  const setProperty = (node: HTMLElement, name: string, value: string) => {',
        '    if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);',
        '  };',
        '  /* The tree\'s half of the card opens and closes through a control of its own,',
        '     so this layer never sees that click — only the flip of the hidden state it',
        "     reads on every pass. Marking the surface for the length of the sheet's",
        '     transition is what lets the sheet draw that flip; the mark is never on',
        '     during a seam drag or a host resize, so the geometry still tracks the',
        '     pointer frame for frame. */',
        '  const collapsed = new Map<string, boolean>();',
        '  let motionRoot: HTMLElement | null = null;',
        '  let motionTimer = 0;',
        '  const holdMotion = (root: HTMLElement) => {',
        '    motionRoot = root;',
        '    setAttribute(root, MOTION_ATTRIBUTE, \'\');',
        '    window.clearTimeout(motionTimer);',
        '    motionTimer = window.setTimeout(() => {',
        '      motionRoot?.removeAttribute(MOTION_ATTRIBUTE);',
        '      motionRoot = null;',
        '      schedule();',
        '    }, MOTION_MS);',
        '  };',
        '  /* A pass runs many times per frame while the seam is dragged or the host',
        '     resizes. The geometry has to follow every frame; the chrome only changes',
        '     when the tabs, the selection or the language do, and drawing it costs a',
        '     query per tab. These signatures are the cheap list of what the chrome',
        '     reads, so a pass that changes none of them skips the queries entirely. */',
        '  const chromeSignatures = new Map<HTMLElement, string>();',
        '  const paintedChips = new Set<HTMLElement>();',
        "  let chipSignature = '';",
      ],
    },
    {
      why: 'the hidden flip is read before the boxes move, so the mark and the widths land in one frame',
      from: "      const treeHidden = tree?.querySelector('[data-files-root]')?.getAttribute('data-dsc-files-tree') === 'hidden';",
      to: [
        "      const treeRoot = tree?.querySelector<HTMLElement>('[data-files-root]') ?? null;",
        "      const treeHidden = treeRoot?.getAttribute('data-dsc-files-tree') === 'hidden';",
        '      /* Read the flip before the boxes move: the mark and the new widths have to',
        '         land in one frame, or the sheet sees a finished change with no motion. */',
        '      const wasHidden = collapsed.get(group.id);',
        '      collapsed.set(group.id, treeHidden);',
        '      if (wasHidden !== undefined && wasHidden !== treeHidden) holdMotion(root);',
      ],
    },
    {
      why: 'release clears the motion mark and its timer with the rest of the layer',
      from: [
        '    const session = panel === null ? null : sessionOf(panel);',
        '    clear();',
      ],
      to: [
        '    const session = panel === null ? null : sessionOf(panel);',
        '    window.clearTimeout(motionTimer);',
        '    motionRoot?.removeAttribute(MOTION_ATTRIBUTE);',
        '    motionRoot = null;',
        '    collapsed.clear();',
        '    chromeSignatures.clear();',
        '    paintedChips.clear();',
        "    chipSignature = '';",
        '    clear();',
      ],
    },
    {
      why: 'a pass that skips the chrome has to forget the signature it skipped',
      from: [
        '    controls.delete(node);',
        '    owned.delete(node);',
      ],
      to: [
        '    controls.delete(node);',
        '    chromeSignatures.delete(node);',
        '    owned.delete(node);',
      ],
    },
    {
      why: 'the header chips are repainted only when what they read changes, not on every pass',
      from: [
        "    for (const button of document.querySelectorAll<HTMLElement>('[data-dsc-header-view]')) {",
        "      const kind = button.getAttribute('data-dsc-header-view');",
        "      const headerSession = button.closest(host.conversationRoot)?.querySelector('[data-conversation-session]')?.getAttribute('data-conversation-session');",
        "      const shown = panel?.hasAttribute('data-sidebar-right-open') === true",
        "        && panel.closest('[data-rightbar-collapsed]') === null",
        '        && headerSession === session',
        '        && records.some(record => record.kind === kind);',
        "      setAttribute(button, 'aria-pressed', String(shown));",
        '    }',
      ],
      to: [
        "    /* The header's view chips follow the tab set and the column's open state,",
        '       neither of which a drag or a resize touches; the chip is repainted when',
        '       one of them changes or when a chip the layer never painted appears. */',
        "    const chips = document.querySelectorAll<HTMLElement>('[data-dsc-header-view]');",
        "    const chipsSignature = `${panel?.hasAttribute('data-sidebar-right-open') === true}|${panel?.closest('[data-rightbar-collapsed]') === null}|${session}|${records.map(record => record.kind).join(',')}`;",
        '    if (chipsSignature !== chipSignature || [...chips].some(button => !paintedChips.has(button))) {',
        '      chipSignature = chipsSignature;',
        '      for (const button of chips) {',
        '        paintedChips.add(button);',
        "        const kind = button.getAttribute('data-dsc-header-view');",
        "        const headerSession = button.closest(host.conversationRoot)?.querySelector('[data-conversation-session]')?.getAttribute('data-conversation-session');",
        "        const shown = panel?.hasAttribute('data-sidebar-right-open') === true",
        "          && panel.closest('[data-rightbar-collapsed]') === null",
        '          && headerSession === session',
        '          && records.some(record => record.kind === kind);',
        "        setAttribute(button, 'aria-pressed', String(shown));",
        '      }',
        '    }',
      ],
    },
    {
      why: 'only the tree card is asked for a files root, not every tab on every pass',
      from: "        const filesRoot = node.querySelector<HTMLElement>('[data-files-root]');",
      to: [
        "        /* Only the tree's card holds a files root: asking every preview card for",
        '           one was a query per tab on every pass. */',
        '        const filesRoot = tabId === group.tree ? treeRoot : null;',
      ],
    },
    {
      why: 'the pane chrome is rebuilt only when something it reads changed',
      from: [
        "           single group; the node that becomes active mounts its own instead. */",
        '        if (!treeNode && !inactive) decorate(node, group, root, state, records);',
        '        else { controls.get(node)?.release(); controls.delete(node); }',
      ],
      to: [
        "           single group; the node that becomes active mounts its own instead.",
        '           The list is rebuilt only when something it reads changed: the records,',
        "           the group's selection, the language or the tab's native title. */",
        '        if (!treeNode && !inactive) {',
        "          const signature = `${recordByTab.get(tabId)?.kind ?? ''}|${group.id}|${group.preview}|${group.terminal}|${group.browser}|${state.maximized === group.id}|${paneLanguage(document)}|${treeHidden}|${treeRoot?.getAttribute('data-files-root') ?? ''}|${node.querySelector('[data-dockkit-tab-title]')?.textContent ?? ''}|${recordsSignature}|${groupSignature}`;",
        '          if (!controls.has(node) || chromeSignatures.get(node) !== signature) {',
        '            chromeSignatures.set(node, signature);',
        '            decorate(node, group, root, state, records);',
        '          }',
        '        } else {',
        '          controls.get(node)?.release();',
        '          controls.delete(node);',
        '          chromeSignatures.delete(node);',
        '        }',
      ],
    },
    {
      why: 'a drag and a host resize are coalesced into one pass per frame',
      from: [
        '  /** A service commit can notify synchronously from float(). Drain that work',
        '   * after the current pass, and ignore our own marker/style mutations. */',
        '  const schedule = () => {',
        '    if (disposed) return;',
        '    if (syncing) {',
        '      if (!queued) {',
        '        queued = true;',
        '        queueMicrotask(() => { queued = false; schedule(); });',
        '      }',
        '      return;',
        '    }',
        '    syncing = true;',
        '    try { sync(); } catch (error) { report(error); } finally { syncing = false; }',
        '  };',
      ],
      to: [
        '  /** A service commit can notify synchronously from float(). Drain that work',
        '   * after the current pass, and ignore our own marker/style mutations. */',
        '  const run = () => {',
        '    if (disposed) return;',
        '    if (syncing) {',
        '      if (!queued) {',
        '        queued = true;',
        '        queueMicrotask(() => { queued = false; schedule(); });',
        '      }',
        '      return;',
        '    }',
        '    syncing = true;',
        '    try { sync(); } catch (error) { report(error); } finally { syncing = false; }',
        '  };',
        '  /* A seam drag and a host resize deliver many events between two paints, and',
        '     every pass reads layout right after the previous one wrote it. A drag can',
        '     only be drawn once per frame anyway, so it runs there; discrete work (a',
        '     record change, a click, the first mount) still runs inside its event, so',
        '     nothing reads a stale layout after asking for one. */',
        '  const frames = frameScheduler(run);',
        '  const schedule = () => {',
        '    if (disposed) return;',
        '    if (dragging !== null) { frames.schedule(); return; }',
        '    run();',
        '  };',
        '  const scheduleFrame = () => { if (disposed) return; frames.schedule(); };',
      ],
    },
    {
      why: 'a cancelled frame leaves with the listener that could have queued it',
      from: "    window.removeEventListener('resize', schedule);",
      to: [
        "    window.removeEventListener('resize', scheduleFrame);",
        '    frames.cancel();',
      ],
    },
    {
      why: 'the chrome signature is built once per pass and once per group, not once per pane',
      from: '    const records = (sidebar.openTabs?.getSnapshot?.() ?? []).filter(record => record.sessionId === session);',
      to: [
        '    const records = (sidebar.openTabs?.getSnapshot?.() ?? []).filter(record => record.sessionId === session);',
        '    /* Built once per pass, not once per pane: the chrome\'s signature compares it',
        "       on every tab of every group, and the list is the same for all of them. */",
        "    const recordsSignature = records.map(record => `${record.tabId}:${record.kind}:${record.contentId ?? ''}`).join(',');",
        '    const recordByTab = new Map(records.map(record => [record.tabId, record]));',
      ],
    },
    {
      why: 'the group signature is built once, outside the loop over its tabs',
      from: '      for (const tabId of group.tabs) {',
      to: [
        "      const groupSignature = group.tabs.join(',');",
        '      for (const tabId of group.tabs) {',
      ],
    },
    {
      why: 'a host resize is coalesced into the same frame as a drag',
      from: "    window.addEventListener('resize', schedule);",
      to: "    window.addEventListener('resize', scheduleFrame);",
    },
  ],
  'compat/pane-chrome.ts': [
    {
      why: 'host 0.2.2 keeps the Files header beside the navigator, not inside the root the pane holds',
      from: [
        'export function mountPaneChrome(node: HTMLElement): PaneChrome | null {',
        '  const document = node.ownerDocument;',
        "  const grip = node.querySelector<HTMLElement>('[data-dockkit-float-grip]');",
      ],
      to: [
        'export function mountPaneChrome(node: HTMLElement): PaneChrome | null {',
        '  const document = node.ownerDocument;',
        '  /**',
        "   * One Files control. Host 0.2.2 draws the Files page's header beside the",
        '   * navigator rather than inside the `[data-files-root]` the pane holds, so a',
        '   * root query alone misses the path, reload, open action, filter and toggle.',
        '   * The closest page is the same one the root belongs to, which also keeps two',
        '   * Files pages apart.',
        '   */',
        '  const filesQuery = <T extends HTMLElement>(root: HTMLElement | null, selector: string): T | null => {',
        '    if (root === null) return null;',
        "    return root.closest('[data-files-page]')?.querySelector<T>(selector) ?? root.querySelector<T>(selector);",
        '  };',
        "  const grip = node.querySelector<HTMLElement>('[data-dockkit-float-grip]');",
      ],
    },
    {
      why: 'the Files menu controls may live in the page header outside the root',
      from: [
        '    const files = options.filesRoot;',
        '    if (files) {',
        "      item(files.hasAttribute('data-dsc-files-tree') ? labels.files.show : labels.files.hide, () => files.querySelector<HTMLButtonElement>('[data-dsc-files-toggle]')?.click());",
        "      item(labels.chrome.refresh, () => files.querySelector<HTMLButtonElement>('[data-files-reload]')?.click());",
        "      const open = files.querySelector<HTMLButtonElement>('[data-slot=\"sidebar.right.tab.files.actions\"] button');",
      ],
      to: [
        '    const files = options.filesRoot;',
        '    if (files) {',
        "      item(files.hasAttribute('data-dsc-files-tree') ? labels.files.show : labels.files.hide, () => filesQuery<HTMLButtonElement>(files, '[data-dsc-files-toggle]')?.click());",
        "      item(labels.chrome.refresh, () => filesQuery<HTMLButtonElement>(files, '[data-files-reload]')?.click());",
        "      const open = filesQuery<HTMLButtonElement>(files, '[data-slot=\"sidebar.right.tab.files.actions\"] button');",
      ],
    },
    {
      why: 'the preview pane caption clicks the toggle in the Files page header',
      from: "        const toggle = button(caption, hidden ? labels.files.show : labels.files.hide, 'data-dsc-files-switch', 'Files', () => next.filesRoot?.querySelector<HTMLButtonElement>('[data-dsc-files-toggle]')?.click());",
      to: "        const toggle = button(caption, hidden ? labels.files.show : labels.files.hide, 'data-dsc-files-switch', 'Files', () => filesQuery<HTMLButtonElement>(next.filesRoot, '[data-dsc-files-toggle]')?.click());",
    },
    {
      why: 'the search control clicks and focuses controls in the Files page header',
      from: [
        "      else if (next.filesRoot || next.kind === 'text') button(controls, labels.chrome.search, 'data-dsc-pane-search', 'Search', () => {",
        "        const toggle = next.filesRoot?.querySelector<HTMLButtonElement>('[data-dsc-files-toggle]');",
        '        if (hidden) toggle?.click();',
        "        next.filesRoot?.querySelector<HTMLInputElement>('[data-dsc-files-filter] input')?.focus();",
        '      });',
      ],
      to: [
        "      else if (next.filesRoot || next.kind === 'text') button(controls, labels.chrome.search, 'data-dsc-pane-search', 'Search', () => {",
        "        const toggle = filesQuery<HTMLButtonElement>(next.filesRoot, '[data-dsc-files-toggle]');",
        '        if (hidden) toggle?.click();',
        "        filesQuery<HTMLInputElement>(next.filesRoot, '[data-dsc-files-filter] input')?.focus();",
        '      });',
      ],
    },
  ],
  'compat/files-pane.ts': [
    {
      why: 'host 0.2.2 moved the Files header out of the root into the enclosing Files page',
      from: [
        '/**',
        " * The header line of one Files pane: the host's own row, which is the root's",
        ' * only child that is not the scrolling body.',
        ' * @param root - the `[data-files-root]` element.',
        ' * @returns the header, or null while the host has not drawn one yet.',
        ' */',
        'function headerOf(root: HTMLElement): HTMLElement | null {',
        '  for (const child of root.children) {',
        "    if (!child.hasAttribute('data-files-body')) return child as HTMLElement;",
        '  }',
        '  return null;',
        '}',
      ],
      to: [
        '/**',
        ' * The header line of one Files pane. Host 0.2.2 draws it above the navigator,',
        " * inside `[data-files-page]`, and leaves the navigator's root with nothing but",
        " * the scrolling body; older builds keep the header as the root's only child",
        ' * that is not that body. The page shape is recognised first so the two are',
        ' * never told apart by height or order.',
        ' * @param root - the `[data-files-root]` element.',
        ' * @returns the header, or null while the host has not drawn one yet.',
        ' */',
        'function headerOf(root: HTMLElement): HTMLElement | null {',
        "  const page = root.closest('[data-files-page]');",
        '  if (page !== null) {',
        '    for (const child of page.children) {',
        "      if (child.hasAttribute('data-files-content')) continue;",
        "      if (child.querySelector('[data-files-path]') !== null) return child as HTMLElement;",
        '    }',
        '  }',
        '  for (const child of root.children) {',
        "    if (!child.hasAttribute('data-files-body')) return child as HTMLElement;",
        '  }',
        '  return null;',
        '}',
      ],
    },
    {
      why: 'the adopted header carries a marker so the page-header sheet can reach it',
      from: [
        "export const TOGGLE_ATTRIBUTE = 'data-dsc-files-toggle';",
        "export const EXPAND_ATTRIBUTE = 'data-dsc-files-expand';",
      ],
      to: [
        "export const TOGGLE_ATTRIBUTE = 'data-dsc-files-toggle';",
        "export const EXPAND_ATTRIBUTE = 'data-dsc-files-expand';",
        '',
        '/** Marks the line this module put its controls in, wherever the host drew it. */',
        "export const HEADER_ATTRIBUTE = 'data-dsc-files-header';",
      ],
    },
    {
      why: 'the adopted header is marked before the controls are placed in it',
      from: [
        '    const header = headerOf(root);',
        '    if (header === null) return;',
        '    const toggle = iconButton(document, TOGGLE_ATTRIBUTE);',
      ],
      to: [
        '    const header = headerOf(root);',
        '    if (header === null) return;',
        "    header.setAttribute(HEADER_ATTRIBUTE, '');",
        '    const toggle = iconButton(document, TOGGLE_ATTRIBUTE);',
      ],
    },
    {
      why: 'the header marker is taken back with the controls',
      from: [
        '  const release = (pane: Pane) => {',
        '    pane.toggle.remove();',
      ],
      to: [
        '  const release = (pane: Pane) => {',
        "    pane.field.parentElement?.removeAttribute(HEADER_ATTRIBUTE);",
        '    pane.toggle.remove();',
      ],
    },
    {
      why: 'a React-rendered page header can drop the field before the header node itself changes',
      from: [
        '      if (!pane.root.isConnected || pane.body !== pane.root.querySelector(host.filesBody)',
        '        || pane.field.parentElement !== headerOf(pane.root)) release(pane);',
      ],
      to: [
        '      if (!pane.root.isConnected || pane.body !== pane.root.querySelector(host.filesBody)',
        '        || !pane.field.isConnected || pane.field.parentElement !== headerOf(pane.root)) release(pane);',
      ],
    },
    {
      why: 'jsdom has no window global: dispatch the resize on the document view',
      from: "    window.dispatchEvent(new Event('resize'));",
      to: [
        '    const view = document.defaultView;',
        '    if (view !== null) view.dispatchEvent(new view.Event(\'resize\'));',
      ],
    },
    {
      why: 'jsdom has no window global: take the observer from the document realm',
      from: '    observer = new MutationObserver(records => {',
      to: [
        '    /* The observer comes from the document\'s own realm: this module also runs',
        '       under a test harness, where the renderer\'s globals are not installed. */',
        '    const Observer = document.defaultView?.MutationObserver;',
        "    if (Observer === undefined) throw new Error('files pane: MutationObserver unavailable');",
        '    observer = new Observer(records => {',
      ],
    },
  ],
}

function transform(text) {
  let next = text
  for (const [from, to] of RENAMES) next = next.split(from).join(to)
  return next
}

/* Line endings are a checkout detail, not port drift: compare and model the
   deviations on LF text so a CRLF clone still verifies. */
function normalize(text) {
  return text.replace(/\r\n/g, '\n')
}

/** Applies one modelled deviation; returns null when it no longer matches. */
function applyDeviation(text, deviation) {
  if (Array.isArray(deviation.from)) {
    const from = deviation.from.join('\n')
    if (!text.includes(from)) return null
    return text.replace(from, deviation.to.join('\n'))
  }
  if (!text.includes(deviation.from)) return null
  return text.replace(deviation.from, Array.isArray(deviation.to) ? deviation.to.join('\n') : deviation.to)
}

function firstDifference(expected, actual) {
  const left = expected.split('\n')
  const right = actual.split('\n')
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    if (left[index] !== right[index]) {
      return {
        line: index + 1,
        expected: left[index] ?? '(end of file)',
        actual: right[index] ?? '(end of file)',
      }
    }
  }
  return null
}

let failures = 0
let missing = 0

for (const path of FILES) {
  let reference
  try {
    reference = normalize(await readFile(resolve(source, path), 'utf8'))
  } catch {
    missing += 1
    continue
  }
  const expected = transform(reference)
  const actual = normalize(await readFile(resolve(target, path), 'utf8'))
  if (expected === actual) {
    console.log(`identical  ${path}`)
    continue
  }
  /* Rebuild the reference side with the modelled deviations, then compare
     again: a file that only differs by those edits is the port, not drift. */
  let rebuilt = expected
  const unmatched = []
  for (const deviation of DEVIATIONS[path] ?? []) {
    const next = applyDeviation(rebuilt, deviation)
    if (next === null) unmatched.push(deviation.why)
    else rebuilt = next
  }
  if (rebuilt === actual && unmatched.length === 0) {
    console.log(`ported     ${path} (${(DEVIATIONS[path] ?? []).length} documented deviation(s))`)
    continue
  }
  failures += 1
  console.error(`DRIFT      ${path}`)
  for (const why of unmatched) console.error(`           deviation no longer applies: ${why}`)
  const difference = firstDifference(rebuilt, actual)
  if (difference !== null) {
    console.error(`           first difference at line ${difference.line}`)
    console.error(`           reference: ${difference.expected.trim()}`)
    console.error(`           local:     ${difference.actual.trim()}`)
  }
}

if (missing === FILES.length) {
  console.log('skipped    reference clone not present (dsh-claude-desktop-theme)')
  process.exit(0)
}
if (failures > 0) {
  console.error(`\n${failures} ported file(s) drifted from the reference; re-run scripts/port-right-panel.mjs or document the deviation.`)
  process.exit(1)
}
console.log('\nright panel port matches the reference')
