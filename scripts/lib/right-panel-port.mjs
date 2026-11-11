/**
 * The single model of the right-panel port.
 *
 * `port-right-panel.mjs` writes what this module describes and
 * `check-right-panel-port.mjs` verifies that the tree still matches it. The
 * file list, the namespace rewrites and the documented deviations live here so
 * the two scripts cannot disagree: when they were separate, the port script
 * overwrote deviations the check still expected, and the 0.2.2 upgrade shipped
 * a half-ported right panel.
 *
 * A deviation is a named substitution applied to the reference text after the
 * renames. Each one must still apply; when a reference upgrade moves the line,
 * the port aborts before writing instead of dropping the local edit, and the
 * check reports which deviation stopped matching.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

export const FILES = [
  ['features/right-panel/frame.css', 'features/right-panel/frame.css'],
  ['features/right-panel/right-panel.css', 'features/right-panel/right-panel.css'],
  ['compat/right-panes.ts', 'features/right-panel/right-panes.ts'],
  ['compat/pane-tiles.ts', 'features/right-panel/pane-tiles.ts'],
  ['compat/pane-chrome.ts', 'features/right-panel/pane-chrome.ts'],
  ['compat/pane-icons.ts', 'features/right-panel/pane-icons.ts'],
  ['compat/pane-labels.ts', 'features/right-panel/pane-labels.ts'],
  ['compat/files-pane.ts', 'features/right-panel/files-pane.ts'],
  ['compat/relative-file-path.ts', 'features/right-panel/relative-file-path.ts'],
  ['compat/mutation-scope.ts', 'compat/mutation-scope.ts'],
  ['compat/browser-menu.ts', 'features/right-panel/browser-menu.ts'],
]

export const RENAMES = [
  ['html[data-dsh-ccd-style="true"]', 'body[data-dsh-deepclaude]'],
  ["html[data-dsh-ccd-style='true']", 'body[data-dsh-deepclaude]'],
  ['data-ccd-', 'data-dsc-'],
  ['--ccd-', '--dsc-rp-'],
  ["'../contracts/ports.ts'", "'../contracts/right-panel.ts'"],
  ['"../contracts/ports.ts"', '"../contracts/right-panel.ts"'],
]

export const DEVIATIONS = {
  'features/right-panel/frame.css': [
    {
      why: 'the host handle is widened to the card border so its hover and drag bands reach the line readers aim at',
      from: [
        'body[data-dsh-deepclaude] [data-sidebar-right-panel] {',
        '  box-sizing: border-box;',
        '  padding: var(--dsc-rp-right-panel-inset);',
        '}',
        '',
      ],
      to: [
        'body[data-dsh-deepclaude] [data-sidebar-right-panel] {',
        '  box-sizing: border-box;',
        '  padding: var(--dsc-rp-right-panel-inset);',
        '}',
        '',
        '/*',
        " * The host draws its drag handle as an 8px band centred on the column edge,",
        " * but the card's leading border is one inset inside that edge. Extend the",
        " * handle's hit band to the line a reader sees and lift it over the card, so",
        ' * both the resize cursor and a native press belong to the drawn border rather',
        ' * than to the canvas immediately to its left. The host still owns the drag.',
        ' */',
        'body[data-dsh-deepclaude] [data-side="rightbar"] {',
        '  width: calc(4px + var(--dsc-rp-right-panel-inset, 8px) + 1px);',
        '  margin-left: -4px;',
        '  z-index: calc(var(--dsh-dockkit-float-layer, 60) + 2);',
        '  cursor: col-resize;',
        '}',
        '',
      ],
    },
  ],
  'features/right-panel/pane-tiles.ts': [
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
  'features/right-panel/pane-labels.ts': [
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
  'features/right-panel/right-panel.css': [
    {
      why: 'this repo keeps the host file-tree artwork instead of redrawing it with masks',
      from: [
        '/* A directory is its name and a disclosure mark: the host\'s folder glyph is',
        '   replaced by the shared chevron (the same geometry the sidebar\'s rows draw),',
        '   turned a quarter when the directory is open — the host\'s `aria-expanded` on',
        '   the row is the state, so the mark needs no observer. */',
        'body[data-dsh-deepclaude] :is([data-sidebar-right-panel], [data-files-page]) :is([data-files-entry="directory"] > button, [data-files-entry="directory"] > div > button) > svg {',
        '  display: none;',
        '}',
        '',
        'body[data-dsh-deepclaude] :is([data-sidebar-right-panel], [data-files-page]) :is([data-files-entry="directory"] > button, [data-files-entry="directory"] > div > button)::before {',
        '  content: "";',
        '  flex: none;',
        '  width: var(--dsc-rp-files-glyph-size);',
        '  height: var(--dsc-rp-files-glyph-size);',
        '  color: var(--dsc-rp-text-muted);',
        '  background-color: currentColor;',
        '  mask: var(--dsc-rp-icon-chevron-right) center / var(--dsc-rp-files-glyph-size) var(--dsc-rp-files-glyph-size) no-repeat;',
        '  transition: transform 0.15s var(--ds-ease-in-out, ease-in-out);',
        '}',
        '',
        'body[data-dsh-deepclaude] :is([data-sidebar-right-panel], [data-files-page]) :is([data-files-entry="directory"] > button, [data-files-entry="directory"] > div > button)[aria-expanded="true"]::before {',
        '  transform: rotate(90deg);',
        '}',
        '',
        '@media (prefers-reduced-motion: reduce) {',
        '  body[data-dsh-deepclaude] :is([data-sidebar-right-panel], [data-files-page]) :is([data-files-entry="directory"] > button, [data-files-entry="directory"] > div > button)::before {',
        '    transition: none;',
        '  }',
        '}',
        '',
        '/* A file keeps neither the host\'s category artwork nor its colours. The',
        '   reference draws one of two marks in the muted ink — a page for prose and',
        '   configuration-free files, an angle-bracket pair for code — and both are drawn',
        '   8–9px wide in the 16px seat the host\'s glyphs occupied, so the name after them',
        '   keeps its measured position. */',
        'body[data-dsh-deepclaude] :is([data-sidebar-right-panel], [data-files-page]) :is([data-files-entry="file"] > button, [data-files-entry="file"] > div > button) > svg {',
        '  display: none;',
        '}',
        '',
        'body[data-dsh-deepclaude] :is([data-sidebar-right-panel], [data-files-page]) :is([data-files-entry="file"] > button, [data-files-entry="file"] > div > button)::before {',
        '  content: "";',
        '  flex: none;',
        '  width: var(--dsc-rp-files-glyph-size);',
        '  height: var(--dsc-rp-files-glyph-size);',
        '  color: var(--dsc-rp-text-muted);',
        '  background-color: currentColor;',
        '  mask: var(--dsc-rp-icon-file) center / var(--dsc-rp-files-glyph-size) var(--dsc-rp-files-glyph-size) no-repeat;',
        '}',
        '',
        '/* Which files are code is the reference\'s own split, read off its tree: prose',
        '   and licence files keep the page, everything with a programming or',
        '   configuration extension takes the brackets. The host\'s classifier is a',
        '   different set (it reads `.gitignore` as git, `LICENSE` as plain text), so the',
        '   list is stated here rather than inherited from the icon the host would draw. */',
        'body[data-dsh-deepclaude] :is([data-sidebar-right-panel], [data-files-page]) [data-files-entry="file"]:is(',
        '  [data-files-path$=".c"], [data-files-path$=".cc"], [data-files-path$=".clj"],',
        '  [data-files-path$=".cpp"], [data-files-path$=".cs"], [data-files-path$=".css"],',
        '  [data-files-path$=".dart"], [data-files-path$=".ex"], [data-files-path$=".exs"],',
        '  [data-files-path$=".go"], [data-files-path$=".gradle"], [data-files-path$=".graphql"],',
        '  [data-files-path$=".h"], [data-files-path$=".hpp"], [data-files-path$=".hs"],',
        '  [data-files-path$=".html"], [data-files-path$=".ini"], [data-files-path$=".java"],',
        '  [data-files-path$=".js"], [data-files-path$=".json"], [data-files-path$=".json5"],',
        '  [data-files-path$=".jsonc"], [data-files-path$=".jsx"], [data-files-path$=".kt"],',
        '  [data-files-path$=".kts"], [data-files-path$=".less"], [data-files-path$=".lua"],',
        '  [data-files-path$=".mjs"], [data-files-path$=".ml"], [data-files-path$=".php"],',
        '  [data-files-path$=".pl"], [data-files-path$=".proto"], [data-files-path$=".ps1"],',
        '  [data-files-path$=".py"], [data-files-path$=".r"], [data-files-path$=".rb"],',
        '  [data-files-path$=".rs"], [data-files-path$=".sass"], [data-files-path$=".scala"],',
        '  [data-files-path$=".scss"], [data-files-path$=".sh"], [data-files-path$=".sql"],',
        '  [data-files-path$=".svelte"], [data-files-path$=".swift"], [data-files-path$=".tf"],',
        '  [data-files-path$=".toml"], [data-files-path$=".ts"], [data-files-path$=".tsx"],',
        '  [data-files-path$=".vue"], [data-files-path$=".wasm"], [data-files-path$=".xml"],',
        '  [data-files-path$=".yaml"], [data-files-path$=".yml"], [data-files-path$=".zig"],',
        '  [data-files-path$=".cjs"], [data-files-path$=".mts"], [data-files-path$=".cts"],',
        '  [data-files-path$="/Dockerfile"], [data-files-path$="/Makefile"]',
        ') :is([data-files-entry] > button, [data-files-entry] > div > button)::before {',
        '  mask-image: var(--dsc-rp-icon-file-code);',
        '}',
        '',
        '',
      ],
      to: [],
    },
  ],
  'features/right-panel/right-panes.ts': [
    {
      why: 'this repo has no cordis fiber: the caller passes the port it already resolved',
      from: [
        "import type { Context } from '@deepseek-ai/cordis';",
        "import type { Disposer, SidebarRightPort, SidebarTabRecord } from '../contracts/right-panel.ts';",
      ],
      to: [
        "import { supportsPanes, type Disposer, type SidebarRightPort, type SidebarTabRecord } from '../contracts/right-panel.ts';",
        "import { themeLanguageOf } from '../core/locale.ts';",
        "import { frameScheduler } from '../compat/frame.ts';",
      ],
    },
    {
      why: 'the host DOM probe lives in compat, and a moved file imports it one level deeper',
      from: "import { hostSelectors } from './host-dom.ts';",
      to: [
        "import { hostSelectors } from '../compat/host-dom.ts';",
        "import { detectHostBuild } from '../compat/host-build.ts';",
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
      why: 'all Files records share one card, so a second tree record cannot become a preview-covering pane',
      from: [
        "    const tree = records.find(record => record.kind === 'files');",
        "    const previews = records.filter(isFile).map(record => record.tabId);",
      ],
      to: [
        "    const trees = records.filter(record => record.kind === 'files');",
        "    const tree = trees.find(record => record.tabId === active) ?? trees[0];",
        "    const previews = [...new Set(records.filter(isFile).map(record => record.tabId))];",
      ],
    },
    {
      why: 'every Files record and every preview belongs to the one Files card',
      from: [
        "      } else if ((tree !== undefined && record.tabId === tree.tabId) || isFile(record)) {",
        '        if (!filesAdded) {',
        '          groups.push({ id: FILE_GROUP, tabs: [...(tree === undefined ? [] : [tree.tabId]), ...previews],',
      ],
      to: [
        "      } else if (record.kind === 'files' || isFile(record)) {",
        '        if (!filesAdded) {',
        '          groups.push({ id: FILE_GROUP, tabs: [...trees.map(record => record.tabId), ...previews],',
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
      why: 'only the cards that carry a files root are asked for one, not every tab on every pass',
      from: "        const filesRoot = node.querySelector<HTMLElement>('[data-files-root]');",
      to: [
        "        /* The tree card holds the Files root, and in 0.2.2 the preview's",
        '           host-drawn navigator is one too; asking every other card was a',
        '           query per tab on every pass. */',
        "        const filesRoot = tabId === group.tree ? treeRoot : embedded && tabId === group.preview ? node.querySelector<HTMLElement>('[data-files-navigator]') : null;",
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
    {
      why: 'the panel reports whether the host or the theme owns the Files navigator',
      from: [
        "const CLOSING = 'data-dsc-panes-closing';",
      ],
      to: [
        "const CLOSING = 'data-dsc-panes-closing';",
        "export const NAVIGATOR_MODE_ATTRIBUTE = 'data-dsc-files-navigator';",
        "type NavigatorMode = 'host' | 'theme' | 'absent';",
      ],
    },
    {
      why: '0.2.2 host mode is judged from the build table, with a live navigator as the runtime fallback',
      from: [
        '  let queued = false;',
        "  const zh = () => themeLanguageOf(document) === 'zh';",
        '',
      ],
      to: [
        '  let queued = false;',
        "  const zh = () => themeLanguageOf(document) === 'zh';",
        '',
        '  /**',
        '   * 0.2.2 owns the Files tree inside a preview. The build table says so before',
        '   * the first preview exists; a live navigator is the fallback for an unknown',
        '   * build. In host mode this layer must not float Files at all: a floating pane',
        '   * holds one tab, so opening a file there replaces its own tree.',
        '   */',
        '  const navigatorMode = (panel: HTMLElement | null, records: readonly SidebarTabRecord[]): NavigatorMode => {',
        "    if (panel === null) return 'absent';",
        "    const hasFiles = records.some(record => record.kind === 'files' || isFile(record));",
        "    if (panel.querySelector(host.filesNavigator) !== null) return 'host';",
        "    if (!hasFiles) return 'absent';",
        "    return detectHostBuild(document).filesNavigator ? 'host' : 'theme';",
        '  };',
        '',
        '  /** Dock only the tabs this layer floated, exactly once per mode switch. */',
        '  const dockThemeFloats = (session: string, panel: HTMLElement) => {',
        '    const sessionFloats = floated.get(session);',
        '    if (sessionFloats === undefined) return;',
        '    for (const tab of [...sessionFloats]) {',
        '      sessionFloats.delete(tab);',
        '      const node = [...panel.querySelectorAll<HTMLElement>(host.dockFloat)]',
        "        .find(candidate => candidate.getAttribute('data-dockkit-content') === tab);",
        "      const paneId = node?.getAttribute('data-dockkit-float');",
        '      if (!paneId) continue;',
        '      try { sidebar.dock?.(paneId); } catch (error) { report(error); }',
        '    }',
        '  };',
        '',
      ],
    },
    {
      why: 'the panel carries a readable mode before the first Files tab is read',
      from: [
        '    const records = (sidebar.openTabs?.getSnapshot?.() ?? []).filter(record => record.sessionId === session);',
        '    /* Built once per pass, not once per pane: the chrome\'s signature compares it',
      ],
      to: [
        '    const records = (sidebar.openTabs?.getSnapshot?.() ?? []).filter(record => record.sessionId === session);',
        '    const mode = navigatorMode(panel, records);',
        '    if (panel !== null) setAttribute(panel, NAVIGATOR_MODE_ATTRIBUTE, mode);',
        '    /* Built once per pass, not once per pane: the chrome\'s signature compares it',
      ],
    },
    {
      why: 'entering host mode docks only the floats this layer created, once',
      from: [
        '    const state = stateOf(session);',
        "    const active = root.querySelector<HTMLElement>('[data-dockkit-float-active]')?.getAttribute('data-dockkit-content') ?? null;",
      ],
      to: [
        '    const state = stateOf(session);',
        "    if (mode === 'host') {",
        '      dockThemeFloats(session, panel);',
        '      clear();',
        '      panel.removeAttribute(CLOSING);',
        '      state.layout = EMPTY_LAYOUT;',
        '      state.maximized = null;',
        '      state.hadViews = false;',
        '      state.requestedFiles = false;',
        '      return;',
        '    }',
        "    const active = root.querySelector<HTMLElement>('[data-dockkit-float-active]')?.getAttribute('data-dockkit-content') ?? null;",
      ],
    },
    {
      why: 'release removes the panel mode marker with the rest of the layer',
      from: [
        "    for (const node of document.querySelectorAll(`[${CLOSING}]`)) node.removeAttribute(CLOSING);",
        "    // dock() addresses the on-screen session. Never send another session's ids.",
      ],
      to: [
        "    for (const node of document.querySelectorAll(`[${CLOSING}]`)) node.removeAttribute(CLOSING);",
        '    for (const panel of document.querySelectorAll(host.rightbarPanel)) panel.removeAttribute(NAVIGATOR_MODE_ATTRIBUTE);',
        "    // dock() addresses the on-screen session. Never send another session's ids.",
      ],
    },
  ],
  'features/right-panel/pane-chrome.ts': [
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
        "    const nativeToggle = node.querySelector<HTMLButtonElement>('[data-files-navigator-toggle]');",
        '    if (files || nativeToggle) {',
        "      item((nativeToggle ? nativeToggle.getAttribute('aria-expanded') !== 'true' : files?.hasAttribute('data-dsc-files-tree')) ? labels.files.show : labels.files.hide, () => (nativeToggle ?? files?.querySelector<HTMLButtonElement>('[data-dsc-files-toggle]'))?.click());",
        "      item(labels.chrome.refresh, () => files?.querySelector<HTMLButtonElement>('[data-files-reload]')?.click());",
        "      const open = files?.querySelector<HTMLButtonElement>('[data-slot=\"sidebar.right.tab.files.actions\"] button');",
      ],
      to: [
        '    const files = options.filesRoot;',
        "    const nativeToggle = node.querySelector<HTMLButtonElement>('[data-files-navigator-toggle]');",
        '    if (files || nativeToggle) {',
        "      item((nativeToggle ? nativeToggle.getAttribute('aria-expanded') !== 'true' : files?.hasAttribute('data-dsc-files-tree')) ? labels.files.show : labels.files.hide, () => (nativeToggle ?? filesQuery<HTMLButtonElement>(files, '[data-dsc-files-toggle]'))?.click());",
        "      item(labels.chrome.refresh, () => filesQuery<HTMLButtonElement>(files, '[data-files-reload]')?.click());",
        "      const open = filesQuery<HTMLButtonElement>(files, '[data-slot=\"sidebar.right.tab.files.actions\"] button');",
      ],
    },
    {
      why: 'the preview pane caption clicks the toggle in the Files page header',
      from: "        const toggle = button(caption, hidden ? labels.files.show : labels.files.hide, 'data-dsc-files-switch', 'Files', () => (nativeToggle ?? next.filesRoot?.querySelector<HTMLButtonElement>('[data-dsc-files-toggle]'))?.click());",
      to: "        const toggle = button(caption, hidden ? labels.files.show : labels.files.hide, 'data-dsc-files-switch', 'Files', () => (nativeToggle ?? filesQuery<HTMLButtonElement>(next.filesRoot, '[data-dsc-files-toggle]'))?.click());",
    },
    {
      why: 'the search control clicks and focuses controls in the Files page header',
      from: [
        "      else if (next.filesRoot || next.kind === 'text') button(controls, labels.chrome.search, 'data-dsc-pane-search', 'Search', () => {",
        '        searchObserver?.disconnect();',
        '        const focus = () => {',
        "          const input = node.querySelector<HTMLInputElement>('[data-dsc-files-filter] input')",
        "            ?? (nativeToggle ? null : next.filesRoot?.querySelector<HTMLInputElement>('[data-dsc-files-filter] input'));",
        '          if (!input) return;',
        '          input.focus(); searchObserver?.disconnect(); searchObserver = undefined;',
        '        };',
        '        if (nativeToggle && hidden) {',
        '          // Opening mounts a new React navigator. Wait for its owned filter,',
        '          // rather than holding the root from the previous, now unmounted tree.',
        '          searchObserver = new MutationObserver(focus);',
        '          searchObserver.observe(node, {childList: true, subtree: true});',
        '          nativeToggle.click();',
        "        } else if (hidden) next.filesRoot?.querySelector<HTMLButtonElement>('[data-dsc-files-toggle]')?.click();",
        '        focus();',
        '      });',
      ],
      to: [
        "      else if (next.filesRoot || next.kind === 'text') button(controls, labels.chrome.search, 'data-dsc-pane-search', 'Search', () => {",
        '        searchObserver?.disconnect();',
        '        const focus = () => {',
        "          const input = node.querySelector<HTMLInputElement>('[data-dsc-files-filter] input')",
        "            ?? (nativeToggle ? null : filesQuery<HTMLInputElement>(next.filesRoot, '[data-dsc-files-filter] input'));",
        '          if (!input) return;',
        '          input.focus(); searchObserver?.disconnect(); searchObserver = undefined;',
        '        };',
        '        if (nativeToggle && hidden) {',
        '          // Opening mounts a new React navigator. Wait for its owned filter,',
        '          // rather than holding the root from the previous, now unmounted tree.',
        '          searchObserver = new MutationObserver(focus);',
        '          searchObserver.observe(node, {childList: true, subtree: true});',
        '          nativeToggle.click();',
        "        } else if (hidden) filesQuery<HTMLButtonElement>(next.filesRoot, '[data-dsc-files-toggle]')?.click();",
        '        focus();',
        '      });',
      ],
    },
    {
      why: 'the host strip is hidden while panes are tiled, so every pane keeps the sidebar collapse control reachable',
      from: [
        "    const more = button(controls, labels.chrome.more, 'data-dsc-pane-more', 'DotsVertical', next.kind === 'browser' ? browserMenus.more : openMenu);",
        "    more.setAttribute('aria-haspopup', 'menu'); more.setAttribute('aria-expanded', 'false');",
        "    button(controls, next.zoomed ? labels.chrome.restore : labels.chrome.expand, 'data-dsc-pane-zoom', next.zoomed ? 'Collapse' : 'Expand', next.onZoom);",
      ],
      to: [
        "    const collapse = options.panel.querySelector<HTMLButtonElement>('[data-sidebar-right-toggle]');",
        "    if (collapse) button(controls, labels.chrome.hideSidebar, 'data-dsc-pane-collapse', 'SidebarClose', () => collapse.click());",
        "    const more = button(controls, labels.chrome.more, 'data-dsc-pane-more', 'DotsVertical', next.kind === 'browser' ? browserMenus.more : openMenu);",
        "    more.setAttribute('aria-haspopup', 'menu'); more.setAttribute('aria-expanded', 'false');",
        "    button(controls, next.zoomed ? labels.chrome.restore : labels.chrome.expand, 'data-dsc-pane-zoom', next.zoomed ? 'Collapse' : 'Expand', next.onZoom);",
      ],
    },
  ],
  'features/right-panel/files-pane.ts': [
    {
      why: 'the host DOM probe and the mutation scope live in compat, one level deeper',
      from: "import { hostSelectors } from './host-dom.ts';",
      to: "import { hostSelectors } from '../compat/host-dom.ts';",
    },
    {
      why: 'the mutation scope lives in compat, one level deeper',
      from: "import { recordsIntroduce, recordsTouch } from './mutation-scope.ts';",
      to: "import { recordsIntroduce, recordsTouch } from '../compat/mutation-scope.ts';",
    },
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
        "    if (child.hasAttribute('data-dsc-files-header')) return child as HTMLElement;",
        "    // FilesBody rc21: only its path row is a header. rc22's aside has a",
        '    // resize separator instead; that React-owned node must remain untouched.',
        "    if (root.tagName !== 'ASIDE' && child.querySelector(':scope > [data-files-path]')) return child as HTMLElement;",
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
        "    if (child.hasAttribute('data-dsc-files-header')) return child as HTMLElement;",
        "    // FilesBody rc21: only its path row is a header. rc22's aside has a",
        '    // resize separator instead; that React-owned node must remain untouched.',
        "    if (root.tagName !== 'ASIDE' && child.querySelector(':scope > [data-files-path]')) return child as HTMLElement;",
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
      why: 'the marker uses the exported constant so consumers read one name',
      from: [
        '    const existing = headerOf(root);',
        "    const header = existing ?? document.createElement('div');",
        '    const ownsHeader = existing === null;',
        "    header.setAttribute('data-dsc-files-header', '');",
        '    if (ownsHeader) root.prepend(header);',
      ],
      to: [
        '    const existing = headerOf(root);',
        "    const header = existing ?? document.createElement('div');",
        '    const ownsHeader = existing === null;',
        "    header.setAttribute(HEADER_ATTRIBUTE, '');",
        '    if (ownsHeader) root.prepend(header);',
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
    {
      why: 'the preview navigator is never adopted as the Files page',
      from: [
        '    for (const root of document.querySelectorAll<HTMLElement>(host.filesRoot)) {',
        '      const body = root.querySelector<HTMLElement>(host.filesBody);',
        '      if (body === null) continue;',
        '      if (!panes.has(root)) adopt(root, body);',
        '      adoptTab(root);',
        '    }',
      ],
      to: [
        '    for (const root of document.querySelectorAll<HTMLElement>(host.filesRoot)) {',
        '      /* 0.2.2 draws its own navigator inside a preview. It carries',
        '         `[data-files-root]`, but it is not the Files page: adopting it puts a',
        "         second filter, toggle and landing state inside the host's tree. */",
        '      if (root.closest(host.filesNavigator) !== null) continue;',
        '      const body = root.querySelector<HTMLElement>(host.filesBody);',
        '      if (body === null) continue;',
        '      if (!panes.has(root)) adopt(root, body);',
        '      adoptTab(root);',
        '    }',
      ],
    },
  ],
}

/** Rewrites the reference namespace into this repo's. */
export function transform(text) {
  let next = text
  for (const [from, to] of RENAMES) next = next.split(from).join(to)
  return next
}

/* Line endings are a checkout detail, not port drift: compare and model the
   deviations on LF text so a CRLF clone still verifies. */
export function normalize(text) {
  return text.replace(/\r\n/g, '\n')
}

/** A moved file imports its siblings one level deeper than the reference did. */
export function joinDeepened(text) {
  return text.replace(/(['"])\.\.\/(?!\.\.\/)/g, '$1../../')
}

/** Applies one modelled deviation; returns null when it no longer matches. */
export function applyDeviation(text, deviation, deepen) {
  const shape = value => {
    const joined = Array.isArray(value) ? value.join('\n') : value
    return deepen ? joinDeepened(joined) : joined
  }
  const from = shape(deviation.from)
  if (!text.includes(from)) return null
  return text.replace(from, shape(deviation.to))
}

/**
 * Builds the text a ported file must have from the current reference source.
 *
 * Returns the rebuilt text, the deviations whose anchor no longer matches, and
 * the number of deviations the file documents. Callers must treat a non-empty
 * `unmatched` as a hard stop: the reference moved under a local edit.
 */
export function buildExpected(referenceText, [from, to]) {
  const deepen = from !== to
  let text = normalize(transform(referenceText))
  if (deepen) text = joinDeepened(text)
  const documented = DEVIATIONS[to] ?? []
  const unmatched = []
  for (const deviation of documented) {
    const next = applyDeviation(text, deviation, deepen)
    if (next === null) unmatched.push(deviation.why)
    else text = next
  }
  return { text, unmatched, deviations: documented.length }
}

/**
 * Compares the reference clone with the tree, one ported file at a time.
 *
 * `missing: true` means the clone does not carry that file: callers must treat
 * a fully missing clone as "cannot verify", never as drift. Shared by the check
 * script and the build gate so both agree on what "in sync" means.
 */
export async function inspectPort(sourceDir, targetDir) {
  const results = []
  for (const entry of FILES) {
    const [from, to] = entry
    let reference
    try {
      reference = await readFile(resolve(sourceDir, from), 'utf8')
    } catch {
      results.push({ to, missing: true })
      continue
    }
    const { text: expected, unmatched, deviations } = buildExpected(reference, entry)
    const actual = normalize(await readFile(resolve(targetDir, to), 'utf8'))
    results.push({
      to,
      missing: false,
      expected,
      actual,
      unmatched,
      deviations,
      drifted: expected !== actual || unmatched.length > 0,
    })
  }
  return results
}
