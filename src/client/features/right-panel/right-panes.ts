import { supportsPanes, type Disposer, type SidebarRightPort, type SidebarTabRecord } from '../../contracts/right-panel.ts';
import { themeLanguageOf } from '../../core/locale.ts';
import { frameScheduler } from '../../compat/frame.ts';
import { CleanupScope } from '../../core/cleanup.ts';
import { createSurfaceObserver } from '../../compat/surface-observer.ts';
import { mountPaneChrome, type PaneChrome } from './pane-chrome.ts';
import { relativeFilePath } from './relative-file-path.ts';
import { paneLabels, paneLanguage } from './pane-labels.ts';
import { hostSelectors } from '../../compat/host-dom.ts';
import { detectHostBuild } from '../../compat/host-build.ts';
import { EMPTY_LAYOUT, reconcilePanes, resizePanes, tilePanes, type PaneLayout, type PaneRect, type PaneSeam } from './pane-tiles.ts';
import {
  PANE_STATE_ATTRIBUTE,
  reducePaneState,
  type PaneEvent,
  type PaneState,
  type Surface,
} from './pane-state.ts';

/** DockLayout can only render two horizontal dock panes. Its floating leaves
 * have no such limit: retain those host-rendered bodies and controls, and give
 * them session-owned column geometry. No React-owned node is reparented. */
export const PANES_ATTRIBUTE = 'data-dsc-panes';
export const PANE_ATTRIBUTE = 'data-dsc-pane';
export const SEAM_ATTRIBUTE = 'data-dsc-pane-seam';
export const SEAM_AXIS_ATTRIBUTE = 'data-dsc-pane-axis';
export const SEAM_INDEX_ATTRIBUTE = 'data-dsc-pane-seam-index';
export const DRAGGING_ATTRIBUTE = 'data-dsc-pane-dragging';
export const PANE_LEFT_PROPERTY = '--dsc-rp-pane-left';
export const PANE_TOP_PROPERTY = '--dsc-rp-pane-top';
export const PANE_WIDTH_PROPERTY = '--dsc-rp-pane-width';
export const PANE_HEIGHT_PROPERTY = '--dsc-rp-pane-height';
const GAP = 12;
const HEADER = 32;
/** Pixels of pull past the tree's narrowest width before it collapses. The
 * tree has no width below the minimum the model already enforces, so the drag
 * ends where its travel used to end and then hides instead of stopping. */
const COLLAPSE_PULL = 8;
/** Held for one transition — the sheet's 200 ms plus a frame — so the takeover
 *  a collapse draws runs while the geometry under it holds still. */
const MOTION_ATTRIBUTE = 'data-dsc-pane-motion';
const MOTION_MS = 240;
const INACTIVE = 'data-dsc-pane-inactive';
const TREE = 'data-dsc-pane-tree';
const PREVIEW = 'data-dsc-pane-preview';
const JOINED = 'data-dsc-files-combined';
const LEADING = 'data-dsc-pane-leading';
const COMPACT = 'data-dsc-files-compact';
const TREE_WIDTH = '--dsc-rp-files-tree-width';
const FILE_GROUP = 'files';
const TERMINAL_GROUP = 'terminals';
const BROWSER_GROUP = 'browsers';
const EXPANDED = 'data-dsc-pane-expanded';
const CLOSING = 'data-dsc-panes-closing';
/** The host left the panel open but its column has no room for it. */
const EMPTY = 'data-dsc-panes-empty';
const PANEL_SURFACE = '\u0000panel';
const OPENING_RETRY_MS = 1000;
export const NAVIGATOR_MODE_ATTRIBUTE = 'data-dsc-files-navigator';
const RELEVANT_ATTRIBUTES = new Set([
  'lang', 'aria-expanded', 'hidden', 'data-conversation-session', 'data-rightbar-collapsed',
  'data-sidebar-right-open', 'data-sidebar-right-panel', 'data-sidebar-right-session',
  'data-dockkit-content', 'data-dockkit-float', 'data-dockkit-float-active',
  'data-dockkit-pane', 'data-dockkit-host', 'data-dsc-files-tree',
]);
type NavigatorMode = 'host' | 'theme' | 'absent';

interface SessionState {
  layout: PaneLayout;
  preview: string | null;
  terminal: string | null;
  browser: string | null;
  browsers: Set<string>;
  terminals: Set<string>;
  previews: Set<string>;
  fileShare: number;
  maximized: string | null;
  requestedFiles: boolean;
  hadViews: boolean;
  active: string | null;
  /** Whether this Session's first tab set has been read (a restored layout is not an open). */
  seeded: boolean;
  /** Size of the tab set read last, so a reconciliation is told from an open. */
  records: number;
  /** The one float / surface / dock / close value for each theme-owned group. */
  panes: Map<Surface, PaneState>;
  /** The tab membership last seen for each group, used to recognise a newer open. */
  groupTabs: Map<Surface, readonly string[]>;
  /** Each tab's content last seen in a group, so a replacement counts as an open. */
  groupContents: Map<Surface, ReadonlyMap<string, string>>;
}
interface Group {
  readonly id: string;
  readonly tabs: readonly string[];
  readonly tree?: string;
  readonly preview?: string;
  readonly terminal?: string;
  readonly browser?: string;
}
interface Boundary {
  readonly key: string;
  readonly seam: PaneSeam;
  readonly extent: number;
  readonly minimum: number;
  readonly files: boolean;
  readonly value: number;
  /** The Files tree pane this seam resizes. The tree's own control owns the
   * hidden state, so the collapse is a click on it, not a second flag. */
  readonly tree?: HTMLElement;
}
interface Placement {
  readonly root: HTMLElement;
  readonly session: string;
  readonly boundaries: readonly Boundary[];
}
interface Drag {
  readonly boundary: Boundary;
  readonly placement: Placement;
  readonly pointer: number;
  readonly origin: number;
  readonly layout: PaneLayout;
  readonly fileShare: number;
  readonly controller: AbortController;
}
interface CloseWork {
  readonly session: string;
  readonly surface: Surface;
  readonly token: number;
  readonly ids: readonly string[];
  index: number;
}
interface OpeningTimer {
  readonly handle: number;
  readonly token: number;
}

/**
 * Lay the right panel out as floating panes over the host's DockKit.
 *
 * `sidebar` is the host's right-sidebar controller, resolved by the caller from
 * the plugin's port surface. A host that cannot float a tab keeps the CSS-only
 * card and nothing here installs.
 */
export function mountRightPanes(sidebar: SidebarRightPort | undefined, document: Document, report: (error: unknown) => void): Disposer {
  if (!supportsPanes(sidebar)) return () => {};
  return createRightPanes(document, sidebar, report);
}

function createRightPanes(document: Document, sidebar: SidebarRightPort, report: (error: unknown) => void): Disposer {
  const host = hostSelectors(document);
  const sessions = new Map<string, SessionState>();
  const owned = new Set<HTMLElement>();
  const seams = new Map<string, HTMLElement>();
  const controls = new Map<HTMLElement, PaneChrome>();
  const openingTimers = new Map<string, OpeningTimer>();
  const closeWork = new Map<string, CloseWork>();
  let placement: Placement | null = null;
  let observed: HTMLElement | null = null;
  let dragging: Drag | null = null;
  let closeTimer = 0;
  let paneTokens = 0;
  let activeSession: string | null = null;
  let resize: ResizeObserver | undefined;
  let syncing = false;
  let queued = false;
  const lifecycle = new CleanupScope(report);
  const control = new AbortController();
  lifecycle.add(() => control.abort());
  const zh = () => themeLanguageOf(document) === 'zh';

  /**
   * 0.2.2 owns the Files tree inside a preview. The build table says so before
   * the first preview exists; a live navigator is the fallback for an unknown
   * build. In host mode this layer must not float Files at all: a floating pane
   * holds one tab, so opening a file there replaces its own tree.
   */
  const navigatorMode = (panel: HTMLElement | null, records: readonly SidebarTabRecord[]): NavigatorMode => {
    if (panel === null) return 'absent';
    const hasFiles = records.some(record => record.kind === 'files' || isFile(record));
    if (panel.querySelector(host.filesNavigator) !== null) return 'host';
    if (!hasFiles) return 'absent';
    return detectHostBuild(document).filesNavigator ? 'host' : 'theme';
  };

  /** Dock only the theme floats whose content belongs to the changed surface. */
  const dockThemeFloats = (panel: HTMLElement, only: ReadonlySet<string>) => {
    for (const node of panel.querySelectorAll<HTMLElement>(host.dockFloat)) {
      const tab = node.getAttribute('data-dockkit-content');
      if (tab === null || !only.has(tab)) continue;
      const paneId = node.getAttribute('data-dockkit-float');
      if (!paneId) continue;
      try { sidebar.dock?.(paneId); } catch (error) { report(error); }
    }
  };

  const stateOf = (session: string): SessionState => {
    let state = sessions.get(session);
    if (state === undefined) {
      state = {
        layout: EMPTY_LAYOUT,
        preview: null,
        terminal: null,
        browser: null,
        browsers: new Set(),
        terminals: new Set(),
        previews: new Set(),
        fileShare: 0.4,
        maximized: null,
        requestedFiles: false,
        hadViews: false,
        active: null,
        seeded: false,
        records: -1,
        panes: new Map(),
        groupTabs: new Map(),
        groupContents: new Map(),
      };
      sessions.set(session, state);
    }
    return state;
  };
  const panelOnScreen = (): HTMLElement | null => [...document.querySelectorAll<HTMLElement>(host.rightbarPanel)]
    .find(panel => panel.closest('[hidden]') === null) ?? null;
  const sessionOf = (panel: HTMLElement): string | null => panel.closest(host.rightbarSession)?.getAttribute('data-sidebar-right-session') ?? null;
  const setAttribute = (node: HTMLElement, name: string, value: string) => {
    if (node.getAttribute(name) !== value) node.setAttribute(name, value);
  };
  const setProperty = (node: HTMLElement, name: string, value: string) => {
    if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
  };
  const paneKey = (session: string, surface: Surface) => `${session}\u0000${surface}`;
  const nextPaneToken = () => ++paneTokens;
  const paneOf = (state: SessionState, surface: Surface): PaneState => state.panes.get(surface) ?? { status: 'idle' };
  /** The only writer of the pane-state enum. */
  const renderPaneState = (node: HTMLElement, pane: PaneState) => {
    if (pane.status === 'idle') {
      if (node.hasAttribute(PANE_STATE_ATTRIBUTE)) node.removeAttribute(PANE_STATE_ATTRIBUTE);
    } else if (node.getAttribute(PANE_STATE_ATTRIBUTE) !== pane.status) {
      node.setAttribute(PANE_STATE_ATTRIBUTE, pane.status);
    }
  };
  const renderPanelClosing = (panel: HTMLElement, pane: PaneState) => {
    if (pane.status === 'closing') setAttribute(panel, CLOSING, '');
    else panel.removeAttribute(CLOSING);
  };
  const clearOpeningTimer = (key: string) => {
    const held = openingTimers.get(key);
    if (held === undefined) return;
    window.clearTimeout(held.handle);
    openingTimers.delete(key);
  };
  const applyPane = (session: string, surface: Surface, event: PaneEvent): PaneState => {
    const state = stateOf(session);
    const before = paneOf(state, surface);
    const next = reducePaneState(before, event);
    if (next.status === 'idle') state.panes.delete(surface);
    else state.panes.set(surface, next);
    const key = paneKey(session, surface);
    if (next.status !== 'opening') clearOpeningTimer(key);
    if (next.status !== 'closing') closeWork.delete(key);
    return next;
  };
  const ensureOpeningTimer = (session: string, surface: Surface, pane: PaneState) => {
    const key = paneKey(session, surface);
    if (pane.status !== 'opening') {
      clearOpeningTimer(key);
      return;
    }
    if (openingTimers.get(key)?.token === pane.token) return;
    clearOpeningTimer(key);
    const handle = window.setTimeout(() => {
      openingTimers.delete(key);
      if (control.signal.aborted) return;
      const live = paneOf(stateOf(session), surface);
      if (live.status !== 'opening' || live.token !== pane.token) return;
      applyPane(session, surface, { type: 'timerFired', token: pane.token });
      schedule();
    }, OPENING_RETRY_MS);
    openingTimers.set(key, { handle, token: pane.token });
  };
  const requestPaneClose = (session: string, surface: Surface, ids: readonly string[]) => {
    const state = stateOf(session);
    if (paneOf(state, surface).status === 'closing') return;
    const token = nextPaneToken();
    state.requestedFiles = true;
    applyPane(session, surface, { type: 'closeRequested', surface, token });
    closeWork.set(paneKey(session, surface), { session, surface, token, ids: [...ids], index: 0 });
    const panel = panelForSession(session);
    for (const id of ids) {
      const node = panel?.querySelector<HTMLElement>(`[data-dockkit-content="${id}"]`);
      if (node !== null && node !== undefined) renderPaneState(node, { status: 'closing', surface, token });
    }
    scheduleCloseWork();
    schedule();
  };
  const resetPaneSession = (session: string) => {
    const state = sessions.get(session);
    if (state === undefined) return;
    for (const surface of [...state.panes.keys()]) {
      applyPane(session, surface, { type: 'sessionChanged', sessionId: session });
    }
    state.groupTabs.clear();
    state.groupContents.clear();
    for (const panel of document.querySelectorAll<HTMLElement>(host.rightbarPanel)) {
      if (sessionOf(panel) === session) renderPanelClosing(panel, { status: 'idle' });
    }
  };
  const panelForSession = (session: string): HTMLElement | null =>
    [...document.querySelectorAll<HTMLElement>(host.rightbarPanel)]
      .find(panel => sessionOf(panel) === session && panel.closest('[hidden]') === null) ?? null;
  function scheduleCloseWork() {
    if (control.signal.aborted || closeTimer !== 0 || closeWork.size === 0) return;
    closeTimer = window.setTimeout(runCloseWork, 0);
  }
  function runCloseWork() {
    closeTimer = 0;
    if (control.signal.aborted) return;
    let more = false;
    let changed = false;
    for (const [key, work] of [...closeWork]) {
      const sessionState = sessions.get(work.session);
      const pane = sessionState?.panes.get(work.surface);
      if (sessionState === undefined || pane?.status !== 'closing' || pane.token !== work.token) {
        closeWork.delete(key);
        continue;
      }
      if (work.surface === PANEL_SURFACE) {
        const live = (sidebar.openTabs?.getSnapshot?.() ?? []).filter(record => record.sessionId === work.session);
        if (!live.some(record => record.kind !== 'guide')) {
          try { sidebar.toggleExpanded?.(); } catch (error) { report(error); }
        }
        applyPane(work.session, work.surface, { type: 'closed', token: work.token });
        closeWork.delete(key);
        changed = true;
        continue;
      }
      const id = work.ids[work.index];
      if (id === undefined) {
        applyPane(work.session, work.surface, { type: 'closed', token: work.token });
        closeWork.delete(key);
        changed = true;
        continue;
      }
      work.index += 1;
      const live = (sidebar.openTabs?.getSnapshot?.() ?? []).filter(record => record.sessionId === work.session);
      if (live.some(record => record.tabId === id)) {
        if (sidebar.close) {
          try { sidebar.close(id); } catch (error) { report(error); }
        } else {
          const panel = panelForSession(work.session);
          const close = panel?.querySelector<HTMLButtonElement>(`[data-dockkit-content="${id}"] [data-dockkit-float-close]`);
          if (close) {
            close.setAttribute('data-dsc-close-tab', '');
            close.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            close.removeAttribute('data-dsc-close-tab');
          }
        }
      }
      if (work.index < work.ids.length) more = true;
      else {
        applyPane(work.session, work.surface, { type: 'closed', token: work.token });
        closeWork.delete(key);
        changed = true;
      }
    }
    if (changed) schedule();
    if (more) scheduleCloseWork();
  }
  /* The tree's half of the card opens and closes through a control of its own,
     so this layer never sees that click — only the flip of the hidden state it
     reads on every pass. Marking the surface for the length of the sheet's
     transition is what lets the sheet draw that flip; the mark is never on
     during a seam drag or a host resize, so the geometry still tracks the
     pointer frame for frame. */
  const collapsed = new Map<string, boolean>();
  let motionRoot: HTMLElement | null = null;
  let motionTimer = 0;
  const holdMotion = (root: HTMLElement) => {
    motionRoot = root;
    setAttribute(root, MOTION_ATTRIBUTE, '');
    window.clearTimeout(motionTimer);
    motionTimer = window.setTimeout(() => {
      motionRoot?.removeAttribute(MOTION_ATTRIBUTE);
      motionRoot = null;
      schedule();
    }, MOTION_MS);
  };
  /* A pass runs many times per frame while the seam is dragged or the host
     resizes. The geometry has to follow every frame; the chrome only changes
     when the tabs, the selection or the language do, and drawing it costs a
     query per tab. These signatures are the cheap list of what the chrome
     reads, so a pass that changes none of them skips the queries entirely. */
  const chromeSignatures = new Map<HTMLElement, string>();
  const paintedChips = new Set<HTMLElement>();
  let chipSignature = '';
  const isFile = (record: SidebarTabRecord) => record.kind === 'text' && record.contentId?.startsWith('dsh-resource://file/') === true;

  /**
   * Pair a file preview the reader just opened with the Files tree.
   *
   * The tree used to be asked for whenever the tab set held previews without a
   * `files` record. That is also exactly what a *restored* layout looks like
   * while the host is still dropping the tabs it cannot revive — and the tab
   * this module opened in that window reached the panel before the seat had
   * reconciled it, which the host answers by throwing
   * `sidebarRight: tab "<id>" has no committed occurrence` out of its
   * `rightbar.session` entry. The whole right column then went dead: no
   * `openResource`/`openTab` did anything — conversation file links included —
   * and only an app restart brought the cards back. Measured in the running
   * app with `scripts/watch-sidebar.mjs`.
   *
   * So the request is bound to the reader's own action instead of to the shape
   * of the tab set: a preview id this mount has never seen, in a tab set that
   * is not shrinking (that is a reconciliation, not an open), on a column that
   * is on screen. The first pass of a Session only seeds what is already there,
   * and the write is deferred to a later task so it cannot land inside the
   * host's own commit sequence.
   */
  const pairPreviewWithTree = (
    session: string,
    panel: HTMLElement,
    state: SessionState,
    records: readonly SidebarTabRecord[],
    previews: readonly string[],
    opened: boolean,
  ): void => {
    if (previews.length === 0) state.requestedFiles = false;
    if (panel.querySelector('[data-files-navigator-toggle], [data-files-navigator]') !== null) return;
    if (!opened || state.requestedFiles || records.some(record => record.kind === 'files')) return;
    state.requestedFiles = true;
    window.setTimeout(() => {
      if (control.signal.aborted || !panel.isConnected || sessionOf(panel) !== session) return;
      /* Re-read the tab set: the host may have opened the tree by another path,
         or dropped the preview that asked for it, since this pass. */
      const live = (sidebar.openTabs?.getSnapshot?.() ?? []).filter(record => record.sessionId === session);
      if (panel.querySelector('[data-files-navigator-toggle], [data-files-navigator]') !== null) return;
      if (live.some(record => record.kind === 'files') || !live.some(isFile)) return;
      try { sidebar.openTab('files'); } catch (error) { report(error); }
    }, 0);
  };

  const groupsOf = (records: readonly SidebarTabRecord[], state: SessionState, active: string | null): Group[] => {
    const trees = records.filter(record => record.kind === 'files');
    const tree = trees.find(record => record.tabId === active) ?? trees[0];
    const previews = [...new Set(records.filter(isFile).map(record => record.tabId))];
    const newest = previews.filter(id => !state.previews.has(id)).at(-1);
    if (newest !== undefined) state.preview = newest;
    else if (active !== null && active !== state.active && previews.includes(active)) state.preview = active;
    if (state.preview === null || !previews.includes(state.preview)) state.preview = previews.at(-1) ?? null;
    state.previews = new Set(previews);
    const terminalIds = records.filter(record => record.kind === 'terminal').map(record => record.tabId);
    const addedTerminal = terminalIds.filter(id => !state.terminals.has(id)).at(-1);
    if (addedTerminal !== undefined) state.terminal = addedTerminal;
    else if (active !== null && active !== state.active && terminalIds.includes(active)) state.terminal = active;
    if (state.terminal === null || !terminalIds.includes(state.terminal)) state.terminal = terminalIds.at(-1) ?? null;
    state.terminals = new Set(terminalIds);
    const browserIds = records.filter(record => record.kind === 'browser').map(record => record.tabId);
    const addedBrowser = browserIds.filter(id => !state.browsers.has(id)).at(-1);
    if (addedBrowser !== undefined) state.browser = addedBrowser;
    else if (active !== null && active !== state.active && browserIds.includes(active)) state.browser = active;
    if (state.browser === null || !browserIds.includes(state.browser)) state.browser = browserIds.at(-1) ?? null;
    state.browsers = new Set(browserIds);
    const groups: Group[] = [];
    let browsersAdded = false;
    let terminalsAdded = false;
    let filesAdded = false;
    for (const record of records) {
      if (record.kind === 'guide') continue;
      if (record.kind === 'terminal') {
        if (!terminalsAdded) { groups.push({ id: TERMINAL_GROUP, tabs: terminalIds, ...(state.terminal === null ? {} : { terminal: state.terminal }) }); terminalsAdded = true; }
      } else if (record.kind === 'browser') {
        if (!browsersAdded) { groups.push({ id: BROWSER_GROUP, tabs: browserIds, ...(state.browser === null ? {} : { browser: state.browser }) }); browsersAdded = true; }
      } else if (record.kind === 'files' || isFile(record)) {
        if (!filesAdded) {
          groups.push({ id: FILE_GROUP, tabs: [...trees.map(record => record.tabId), ...previews],
            ...(tree === undefined ? {} : { tree: tree.tabId }),
            ...(state.preview === null ? {} : { preview: state.preview }) });
          filesAdded = true;
        }
      } else groups.push({ id: record.tabId, tabs: [record.tabId] });
    }
    return groups;
  };

  const place = (node: HTMLElement, id: string, rect: PaneRect) => {
    owned.add(node);
    setAttribute(node, PANE_ATTRIBUTE, id);
    setProperty(node, PANE_LEFT_PROPERTY, `${rect.x}px`);
    setProperty(node, PANE_TOP_PROPERTY, `${rect.y}px`);
    setProperty(node, PANE_WIDTH_PROPERTY, `${rect.width}px`);
    setProperty(node, PANE_HEIGHT_PROPERTY, `${rect.height}px`);
  };
  const clearNode = (node: HTMLElement) => {
    for (const attr of [PANE_ATTRIBUTE, INACTIVE, TREE, PREVIEW, JOINED, LEADING, COMPACT]) node.removeAttribute(attr);
    for (const property of [PANE_LEFT_PROPERTY, PANE_TOP_PROPERTY, PANE_WIDTH_PROPERTY, PANE_HEIGHT_PROPERTY, TREE_WIDTH]) node.style.removeProperty(property);
    renderPaneState(node, { status: 'idle' });
    controls.get(node)?.release();
    controls.delete(node);
    chromeSignatures.delete(node);
    owned.delete(node);
  };
  const endDrag = () => {
    if (dragging === null) return;
    dragging.controller.abort();
    dragging.placement.root.removeAttribute(DRAGGING_ATTRIBUTE);
    dragging = null;
  };
  const clear = () => {
    endDrag();
    placement = null;
    for (const node of [...owned]) clearNode(node);
    for (const node of seams.values()) node.remove();
    seams.clear();
    for (const root of document.querySelectorAll<HTMLElement>(`[${PANES_ATTRIBUTE}]`)) root.removeAttribute(PANES_ATTRIBUTE);
    for (const panel of document.querySelectorAll<HTMLElement>(`[${EMPTY}]`)) panel.removeAttribute(EMPTY);
    for (const panel of document.querySelectorAll(`[${EXPANDED}]`)) panel.removeAttribute(EXPANDED);
  };
  const clearHostFileNodes = (tabs: ReadonlySet<string>) => {
    for (const node of [...owned]) {
      const content = node.matches('[data-dockkit-content]') ? node : node.closest<HTMLElement>('[data-dockkit-content]');
      const tab = content?.getAttribute('data-dockkit-content');
      if (tab !== null && tab !== undefined && tabs.has(tab)) clearNode(node);
    }
  };

  /** Exact reference chrome; native bodies and the close control stay intact. */
  const decorate = (session: string, node: HTMLElement, group: Group, root: HTMLElement, state: SessionState, records: readonly SidebarTabRecord[]) => {
    let chrome = controls.get(node);
    if (chrome === undefined) {
      const created = mountPaneChrome(node, report);
      if (created === null) return;
      chrome = created;
      controls.set(node, chrome);
    }
    const record = records.find(record => record.tabId === node.getAttribute('data-dockkit-content'));
    const filesRoot = node.querySelector<HTMLElement>('[data-files-navigator]')
      ?? (node.querySelector('[data-files-navigator-toggle]') !== null || group.tree === undefined ? null : root.querySelector<HTMLElement>(`[data-dockkit-content="${group.tree}"] [data-files-root]`));
    const filepath = (id: string) => {
      const source = root.querySelector<HTMLElement>(`[data-dockkit-content="${id}"] [data-textpreview-path]`);
      let path = source?.title || records.find(record => record.tabId === id)?.contentId || id;
      if (path.startsWith('dsh-resource://file/session/')) path = path.replace(/^dsh-resource:\/\/file\/session\/[^/]+/u, '');
      try { path = decodeURIComponent(path); } catch { /* Retain malformed paths. */ }
      const cwd = filesRoot?.getAttribute('data-files-root');
      return cwd ? relativeFilePath(path, cwd) : path;
    };
    const filename = (id: string) => {
      let value = records.find(record => record.tabId === id)?.contentId?.split('/').at(-1) ?? id;
      try { value = decodeURIComponent(value); } catch { /* Keep malformed paths readable. */ }
      return value;
    };
    const workspace = root.querySelector('[data-files-root]')?.getAttribute('data-files-root')?.split('/').filter(Boolean).at(-1)
      ?? document.querySelector('[data-row-key^="workspace:"]')?.textContent?.trim() ?? '';
    const kind = record?.kind ?? '';
    const nativeTitle = node.querySelector('[data-dockkit-tab-title]')?.textContent?.trim() ?? '';
    const terminalName = nativeTitle && !/^(?:zsh|bash|fish|pwsh|powershell|cmd|终端|terminal)$/iu.test(nativeTitle) && nativeTitle !== record?.tabId ? nativeTitle : workspace;
    const labels = paneLabels(paneLanguage(document));
    const title = kind === 'files' ? labels.files.title : kind === 'terminal' ? `${labels.chrome.terminal}${terminalName ? ` ${terminalName}` : ''}`
      : group.preview ? filename(group.preview) : node.querySelector('[data-dockkit-tab-title]')?.textContent?.trim() ?? '';
    chrome.update({ kind, title, filesRoot, zoomed: state.maximized === group.id,
      panel: root.closest<HTMLElement>(host.rightbarPanel)!,
      onZoom: () => {
        state.maximized = state.maximized === group.id ? null : group.id;
        sidebar.focus(group.browser ?? group.terminal ?? group.preview ?? group.tree ?? group.tabs[0]!);
        endDrag(); schedule();
      },
      ...(typeof sidebar.openTab === 'function' ? { onNew: () => {
        const opened: unknown = kind === 'browser'
          ? sidebar.openTab('browser', { revealIfOpened: false })
          : sidebar.openTab('terminal');
        return opened !== null && typeof opened === 'object' && 'then' in opened
          && typeof (opened as PromiseLike<void>).then === 'function'
          ? Promise.resolve(opened as PromiseLike<void>).then(() => undefined)
          : undefined;
      } } : {}),
      onCloseGroup: () => requestPaneClose(session, group.id, group.tabs),
      onSelect: id => { if (group.id === TERMINAL_GROUP) state.terminal = id; else if (group.id === BROWSER_GROUP) state.browser = id; else state.preview = id; sidebar.focus(id); schedule(); },
      onClose: id => {
        if (state.browser === id) {
          const index = group.tabs.indexOf(id);
          state.browser = group.tabs[index + 1] ?? group.tabs[index - 1] ?? null;
          if (state.browser !== null) sidebar.focus(state.browser);
        }
        if (state.preview === id) {
          const files = group.tabs.filter(tab => records.some(record => record.tabId === tab && isFile(record)));
          const index = files.indexOf(id);
          state.preview = files[index + 1] ?? files[index - 1] ?? null;
          if (state.preview !== null) sidebar.focus(state.preview);
        }
        // The group closes one tab at a time; hold the Files tree back while
        // previews remain, or the sync between two closes reopens it.
        state.requestedFiles = true;
        const close = root.querySelector<HTMLButtonElement>(`[data-dockkit-content="${id}"] [data-dockkit-float-close]`);
        if (close) { close.setAttribute('data-dsc-close-tab', ''); close.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); close.removeAttribute('data-dsc-close-tab'); }
      },
      browsers: group.id === BROWSER_GROUP ? group.tabs.map(id => {
        const pane = root.querySelector<HTMLElement>(`[data-dockkit-content="${id}"]`);
        const title = pane?.querySelector('[data-dockkit-tab-title]')?.textContent?.trim();
        return { id, title: title && !/^(?:browser|浏览器)$/iu.test(title) && title !== id ? title : labels.browser.newTab, selected: id === group.browser };
      }) : [],
      terminals: group.id === TERMINAL_GROUP ? group.tabs.map((id, index) => ({ id, title: group.tabs.length > 1 ? `${labels.chrome.terminal} ${index + 1}${workspace ? ` ${workspace}` : ''}` : title, selected: id === group.terminal })) : [],
      files: group.tabs.filter(id => id !== group.tree && records.find(record => record.tabId === id)?.kind === 'text')
        .map(id => ({ id, title: filename(id), path: filepath(id), selected: id === group.preview })),
    });
  };

  const placeSeams = (root: HTMLElement, boundaries: readonly Boundary[]) => {
    const live = new Set<string>();
    for (const boundary of boundaries) {
      const { key, seam } = boundary;
      live.add(key);
      let node = seams.get(key);
      if (node === undefined) {
        node = document.createElement('div');
        node.setAttribute(SEAM_ATTRIBUTE, key);
        node.setAttribute('role', 'separator');
        node.tabIndex = 0;
        seams.set(key, node);
      }
      setAttribute(node, SEAM_AXIS_ATTRIBUTE, seam.axis);
      setAttribute(node, SEAM_INDEX_ATTRIBUTE, String(seam.index));
      setAttribute(node, 'aria-orientation', seam.axis === 'row' ? 'horizontal' : 'vertical');
      setAttribute(node, 'aria-label', zh() ? (boundary.files ? '调整文件树宽度' : '调整面板大小') : (boundary.files ? 'Resize file tree' : 'Resize panes'));
      setAttribute(node, 'aria-valuemin', String(Math.round(boundary.minimum * 100)));
      setAttribute(node, 'aria-valuemax', String(Math.round((1 - boundary.minimum) * 100)));
      setAttribute(node, 'aria-valuenow', String(Math.round(boundary.value * 100)));
      place(node, key, seam.rect);
      // Seams use geometry properties but are not view bodies.
      node.removeAttribute(PANE_ATTRIBUTE);
      owned.delete(node);
      if (node.parentElement !== root) root.append(node);
    }
    for (const [key, node] of seams) if (!live.has(key)) { node.remove(); seams.delete(key); }
  };

  const sync = () => {
    const panel = panelOnScreen();
    const root = panel?.querySelector<HTMLElement>(host.dockSurface) ?? null;
    const session = panel === null ? null : sessionOf(panel);
    const records = (sidebar.openTabs?.getSnapshot?.() ?? []).filter(record => record.sessionId === session);
    const mode = navigatorMode(panel, records);
    if (panel !== null) setAttribute(panel, NAVIGATOR_MODE_ATTRIBUTE, mode);
    /* Built once per pass, not once per pane: the chrome's signature compares it
       on every tab of every group, and the list is the same for all of them. */
    const recordsSignature = records.map(record => `${record.tabId}:${record.kind}:${record.contentId ?? ''}`).join(',');
    const recordByTab = new Map(records.map(record => [record.tabId, record]));
    /* The header's view chips follow the tab set and the column's open state,
       neither of which a drag or a resize touches; the chip is repainted when
       one of them changes or when a chip the layer never painted appears. */
    const chips = document.querySelectorAll<HTMLElement>('[data-dsc-header-view]');
    const chipsSignature = `${panel?.hasAttribute('data-sidebar-right-open') === true}|${panel?.closest('[data-rightbar-collapsed]') === null}|${session}|${records.map(record => record.kind).join(',')}`;
    if (chipsSignature !== chipSignature || [...chips].some(button => !paintedChips.has(button))) {
      chipSignature = chipsSignature;
      for (const button of chips) {
        paintedChips.add(button);
        const kind = button.getAttribute('data-dsc-header-view');
        const headerSession = button.closest(host.conversationRoot)?.querySelector('[data-conversation-session]')?.getAttribute('data-conversation-session');
        const shown = panel?.hasAttribute('data-sidebar-right-open') === true
          && panel.closest('[data-rightbar-collapsed]') === null
          && headerSession === session
          && records.some(record => record.kind === kind);
        setAttribute(button, 'aria-pressed', String(shown));
      }
    }
    if (root !== observed) {
      clear();
      resize?.disconnect();
      observed = root;
      if (root !== null) {
        for (const seam of root.querySelectorAll(`[${SEAM_ATTRIBUTE}]`)) seam.remove();
        resize?.observe(root);
        const frame = root.closest<HTMLElement>(host.frame);
        if (frame) resize?.observe(frame);
        const navigation = frame?.querySelector<HTMLElement>(host.sidebarColumn);
        if (navigation) resize?.observe(navigation);
      }
    }
    if (root === null || panel === null || session === null) return;
    if (!panel.hasAttribute('data-sidebar-right-open')) panel.removeAttribute(CLOSING);
    const state = stateOf(session);
    if (activeSession !== null && activeSession !== session) {
      resetPaneSession(activeSession);
      resetPaneSession(session);
    }
    activeSession = session;
    const hostFileTabs = new Set(records
      .filter(record => record.kind === 'files' || isFile(record))
      .map(record => record.tabId));
    const active = root.querySelector<HTMLElement>('[data-dockkit-float-active]')?.getAttribute('data-dockkit-content') ?? null;
    /* Read before `groupsOf` consumes it: what this pass holds that the last one
       did not is a tab the reader opened, while a smaller set is the host
       reconciling restored records. A Session's first pass counts as neither. */
    const previews = records.filter(isFile).map(record => record.tabId);
    const opened = state.seeded && records.length >= state.records && previews.some(id => !state.previews.has(id));
    state.seeded = true;
    state.records = records.length;
    const groups = groupsOf(records, state, active);
    const visibleGroups = mode === 'host' ? groups.filter(group => group.id !== FILE_GROUP) : groups;
    const nodes = new Map([...root.querySelectorAll<HTMLElement>(host.dockContent)]
      .map(node => [node.getAttribute('data-dockkit-content') ?? '', node]));
    const panelPane = paneOf(state, PANEL_SURFACE);
    if (visibleGroups.length > 0 && panelPane.status === 'closing') {
      applyPane(session, PANEL_SURFACE, { type: 'closed', token: panelPane.token });
    }
    renderPanelClosing(panel, paneOf(state, PANEL_SURFACE));

    const paneStates = new Map<Surface, PaneState>();
    const openingNow = new Set<Surface>();
    for (const group of groups) {
      const current = paneOf(state, group.id);
      const previousTabs = state.groupTabs.get(group.id) ?? [];
      const previousContents = state.groupContents.get(group.id);
      const newTabs = group.tabs.filter(tab => !previousTabs.includes(tab));
      const contents = new Map(group.tabs.map(tab => {
        const record = recordByTab.get(tab);
        return [tab, `${record?.kind ?? ''}:${record?.contentId ?? ''}`] as const;
      }));
      const replaced = group.tabs.some(tab =>
        previousContents?.has(tab) === true && previousContents.get(tab) !== contents.get(tab));
      const newerOpen = newTabs.length > 0 || replaced;
      state.groupTabs.set(group.id, [...group.tabs]);
      state.groupContents.set(group.id, contents);
      const allFloated = group.tabs.length > 0 && group.tabs.every(tab =>
        nodes.get(tab)?.hasAttribute('data-dockkit-float') === true);
      const unfloated = group.tabs.some(tab => {
        const node = nodes.get(tab);
        return node !== undefined && !node.hasAttribute('data-dockkit-float');
      });
      let next = current;
      let request = false;
      if (mode === 'host' && group.id === FILE_GROUP) {
        if (current.status === 'idle' || (current.status === 'closing' && newerOpen)) {
          next = applyPane(session, group.id, { type: 'opened', surface: group.id, token: nextPaneToken() });
        }
        next = applyPane(session, group.id, { type: 'navigatorSeen', mode: 'host' });
      } else if (current.status === 'closing' && !newerOpen) {
        next = current;
      } else if (current.status === 'unavailable' && !newerOpen) {
        next = current;
      } else if ((current.status === 'floating' || current.status === 'open') && unfloated) {
        next = applyPane(session, group.id, { type: 'opened', surface: group.id, token: nextPaneToken() });
        request = true;
      } else if (newerOpen || current.status === 'idle' || current.status === 'docked') {
        next = applyPane(session, group.id, { type: 'opened', surface: group.id, token: nextPaneToken() });
        request = true;
      }
      if (next.status === 'opening' && allFloated) {
        next = applyPane(session, group.id, { type: 'hostFloated', token: next.token });
      }
      if (next.status === 'open' && allFloated) {
        next = applyPane(session, group.id, { type: 'hostFloated' });
      }
      paneStates.set(group.id, next);
      ensureOpeningTimer(session, group.id, next);
      if (request && next.status === 'opening') openingNow.add(group.id);
    }
    for (const surface of [...state.panes.keys()]) {
      if (surface === PANEL_SURFACE || groups.some(group => group.id === surface)) continue;
      state.panes.delete(surface);
      state.groupTabs.delete(surface);
      state.groupContents.delete(surface);
      clearOpeningTimer(paneKey(session, surface));
      closeWork.delete(paneKey(session, surface));
    }

    if (mode === 'host') {
      dockThemeFloats(panel, hostFileTabs);
      clearHostFileNodes(hostFileTabs);
      state.requestedFiles = false;
      if (state.maximized === FILE_GROUP) state.maximized = null;
      const files = groups.find(group => group.id === FILE_GROUP);
      const filePane = files === undefined ? null : paneStates.get(files.id) ?? null;
      if (files !== undefined && filePane !== null) {
        for (const tab of files.tabs) {
          const node = nodes.get(tab);
          if (node !== undefined) renderPaneState(node, filePane);
        }
      }
      /* The host navigator changes the Files surface, not every pane in the
         column. With no other pane to lay out, the old card can go; with one,
         keep its floats and geometry running while Files stays host-owned. */
      if (visibleGroups.length === 0) {
        clear();
        if (files !== undefined && filePane !== null) {
          for (const tab of files.tabs) {
            const node = nodes.get(tab);
            if (node !== undefined) renderPaneState(node, filePane);
          }
        }
        return;
      }
    }
    const ids = visibleGroups.map(group => group.id);
    const activeGroup = visibleGroups.find(group => group.tabs.includes(active ?? ''));
    if (state.maximized !== null && active !== state.active && activeGroup !== undefined) state.maximized = activeGroup.id;
    state.active = active;
    if (state.maximized !== null) {
      const held = new Set(state.layout.columns.flatMap(column => column.ids));
      if (ids.some(id => !held.has(id))) state.maximized = null;
    }
    state.layout = reconcilePanes(state.layout, ids);
    if (state.maximized !== null && !ids.includes(state.maximized)) state.maximized = null;
    if (dragging !== null) {
      const oldIds = new Set(dragging.layout.columns.flatMap(column => column.ids));
      if (dragging.placement.session !== session || oldIds.size !== ids.length || ids.some(id => !oldIds.has(id))) endDrag();
    }
    if (visibleGroups.length === 0) {
      clear();
      /* The host's own `closeTab` plan already collapses the column when the last
         docked tab goes; this catches the case where the last cards were floats.
         The close pump re-reads the records, so a newer open supersedes it by
         state token rather than by a callback racing the host commit. */
      if (state.hadViews && panel.hasAttribute('data-sidebar-right-open')
        && paneOf(state, PANEL_SURFACE).status !== 'closing') {
        const token = nextPaneToken();
        applyPane(session, PANEL_SURFACE, { type: 'closeRequested', surface: PANEL_SURFACE, token });
        closeWork.set(paneKey(session, PANEL_SURFACE), { session, surface: PANEL_SURFACE, token, ids: [], index: 0 });
        scheduleCloseWork();
      }
      renderPanelClosing(panel, paneOf(state, PANEL_SURFACE));
      state.hadViews = false;
      state.requestedFiles = false;
      return;
    }
    renderPanelClosing(panel, paneOf(state, PANEL_SURFACE));
    state.hadViews = true;
    if (mode !== 'host') pairPreviewWithTree(session, panel, state, records, previews, opened);
    const box = root.getBoundingClientRect();
    let area: PaneRect = { x: box.x, y: box.y, width: box.width, height: box.height };
    if (state.maximized !== null) {
      const frame = panel.closest<HTMLElement>(host.frame) ?? document.querySelector<HTMLElement>(host.frame);
      const frameBox = frame?.getBoundingClientRect();
      const navigation = frame?.querySelector<HTMLElement>(host.sidebarColumn)?.getBoundingClientRect();
      const center = frame?.querySelector<HTMLElement>(host.centerColumn)?.getBoundingClientRect();
      const left = navigation?.right ?? center?.left ?? frameBox?.left ?? 0;
      const windowsCaption = document.documentElement.hasAttribute('data-windows-titlebar') && !document.documentElement.hasAttribute('data-fullscreen')
        ? Number.parseFloat(document.documentElement.style.getPropertyValue('--dsh-windows-titlebar-height')) || 40 : 0;
      const top = Math.max(center?.top ?? frameBox?.top ?? 0, windowsCaption);
      area = { x: left + 8, y: top + 8, width: Math.max(0, (frameBox?.right ?? window.innerWidth) - left - 16), height: Math.max(0, (frameBox?.bottom ?? window.innerHeight) - top - 16) };
      setAttribute(panel, EXPANDED, '');
    } else panel.removeAttribute(EXPANDED);
    if (area.width <= 0 || area.height <= 0) {
      /* The host can drop the right track to zero while the panel is still open
         (its column math keeps a 300px floor, then gives the track up entirely
         when the window leaves no room). A pane is `position: fixed`, so the
         last rectangle would keep painting over the centre column; hide the
         layer instead of leaving it at stale coordinates. A maximized area is
         measured from the frame rather than the surface, so it may be zero for
         a frame before the frame commits; that is not a zero panel and keeps
         the boxes it last had. */
      const panelBox = state.maximized === null ? null : panel.getBoundingClientRect();
      if (panelBox === null || panelBox.width <= 0 || panelBox.height <= 0) setAttribute(panel, EMPTY, '');
      return;
    }
    panel.removeAttribute(EMPTY);
    const layout = tilePanes(area, state.layout, GAP);
    const boundaries: Boundary[] = state.maximized === null ? layout.seams.map(seam => {
      const column = state.layout.columns[seam.column];
      const extent = seam.axis === 'row' ? area.height - GAP * ((column?.ids.length ?? 1) - 1) : area.width - GAP;
      const value = seam.axis === 'row' ? (column?.sizes.slice(0, seam.index + 1).reduce((sum, size) => sum + size, 0) ?? 0.5) : state.layout.column;
      return { key: `${seam.axis}:${seam.column}:${seam.index}`, seam, extent, minimum: Math.min(0.15, (seam.axis === 'row' ? 96 : 160) / extent), files: false, value };
    }) : [];
    const liveNodes = new Set<HTMLElement>();
    for (const group of visibleGroups) {
      const rect = state.maximized === group.id ? area : layout.rects.get(group.id);
      if (rect === undefined) continue;
      const hiddenGroup = state.maximized !== null && state.maximized !== group.id;
      const tree = group.tree === undefined ? undefined : nodes.get(group.tree);
      const preview = group.preview === undefined ? undefined : nodes.get(group.preview);
      // Leave the tree usable while React is committing the preview's float.
      const embedded = (preview?.querySelector('[data-files-navigator-toggle], [data-files-navigator]') ?? null) !== null;
      const combined = !embedded && tree !== undefined && preview?.hasAttribute('data-dockkit-float') === true;
      const treeRoot = tree?.querySelector<HTMLElement>('[data-files-root]') ?? null;
      const treeHidden = treeRoot?.getAttribute('data-dsc-files-tree') === 'hidden';
      /* Read the flip before the boxes move: the mark and the new widths have to
         land in one frame, or the sheet sees a finished change with no motion. */
      const wasHidden = collapsed.get(group.id);
      collapsed.set(group.id, treeHidden);
      if (wasHidden !== undefined && wasHidden !== treeHidden) holdMotion(root);
      /* DSH 0.2.2 draws the navigator inside the preview. Side by side
         (`push`/`overlay`) it is moved to the card's leading edge, where the
         host's own separator would resize backwards, so its width follows
         this plugin's `fileShare` seam instead. */
      const navigator = embedded ? preview?.querySelector<HTMLElement>('[data-files-navigator]:is([data-files-navigator-mode="push"], [data-files-navigator-mode="overlay"])') ?? null : null;
      const navigatorTop = navigator?.getBoundingClientRect().top;
      const compact = !combined && rect.width < 420;
      const width = treeHidden ? 0 : compact ? rect.width : Math.min(Math.max(140, rect.width * state.fileShare), Math.max(0, rect.width - 140));
      const groupSignature = group.tabs.join(',');
      let pane = paneStates.get(group.id) ?? paneOf(state, group.id);
      for (const tabId of group.tabs) {
        const node = nodes.get(tabId);
        if (node === undefined) continue;
        const treeNode = combined && tabId === group.tree;
        const paneRect = treeNode ? { x: rect.x + 1, y: rect.y + HEADER, width: Math.max(width, 1), height: Math.max(0, rect.height - HEADER - 1) } : rect;
        renderPaneState(node, pane);
        if (!node.hasAttribute('data-dockkit-float')) {
          if (pane.status === 'opening' && openingNow.has(group.id)) {
            const token = pane.token;
            try { sidebar.float?.(tabId, paneRect); }
            catch (error) {
              pane = applyPane(session, group.id, {
                type: 'portRefused',
                reason: 'refused',
                surface: group.id,
                token,
              });
              paneStates.set(group.id, pane);
              report(error);
            }
          }
          continue;
        }
        liveNodes.add(node);
        place(node, group.id, paneRect);
        if (paneRect.x === area.x && paneRect.y === area.y) setAttribute(node, LEADING, ''); else node.removeAttribute(LEADING);
        const inactive = hiddenGroup || (embedded && tabId === group.tree) || (treeNode && treeHidden) || (group.tree !== undefined && tabId !== group.tree && tabId !== group.preview) || (group.terminal !== undefined && tabId !== group.terminal) || (group.browser !== undefined && tabId !== group.browser);
        if (inactive) setAttribute(node, INACTIVE, ''); else node.removeAttribute(INACTIVE);
        if (treeNode) setAttribute(node, TREE, ''); else node.removeAttribute(TREE);
        if (combined && tabId === group.preview) {
          setAttribute(node, PREVIEW, '');
          setProperty(node, TREE_WIDTH, `${width}px`);
        } else { node.removeAttribute(PREVIEW); node.style.removeProperty(TREE_WIDTH); }
        /* The tree card holds the Files root, and in 0.2.2 the preview's
           host-drawn navigator is one too; asking every other card was a
           query per tab on every pass. */
        const filesRoot = tabId === group.tree ? treeRoot : embedded && tabId === group.preview ? node.querySelector<HTMLElement>('[data-files-navigator]') : null;
        if (filesRoot !== null) {
          if (combined) setAttribute(filesRoot, JOINED, ''); else filesRoot.removeAttribute(JOINED);
          if (compact) setAttribute(filesRoot, COMPACT, ''); else filesRoot.removeAttribute(COMPACT);
          setProperty(filesRoot, TREE_WIDTH, `${width}px`);
          owned.add(filesRoot);
        }
        /* Only the tab a group is showing carries chrome. Its siblings are
           `display:none` behind it, and each one's chrome draws the whole
           group's tab list, so mounting them all cost T cards × T tabs for a
           single group; the node that becomes active mounts its own instead.
           The list is rebuilt only when something it reads changed: the records,
           the group's selection, the language or the tab's native title. */
        if (!treeNode && !inactive) {
          const signature = `${recordByTab.get(tabId)?.kind ?? ''}|${group.id}|${group.preview}|${group.terminal}|${group.browser}|${state.maximized === group.id}|${paneLanguage(document)}|${treeHidden}|${treeRoot?.getAttribute('data-files-root') ?? ''}|${node.querySelector('[data-dockkit-tab-title]')?.textContent ?? ''}|${recordsSignature}|${groupSignature}`;
          if (!controls.has(node) || chromeSignatures.get(node) !== signature) {
            chromeSignatures.set(node, signature);
            decorate(session, node, group, root, state, records);
          }
        } else {
          controls.get(node)?.release();
          controls.delete(node);
          chromeSignatures.delete(node);
        }
      }
      if (!embedded && tree !== undefined && !compact && !treeHidden && !hiddenGroup && width > 0) {
        boundaries.push({ key: 'files:tree', seam: { axis: 'column', column: 0, index: 0,
          rect: { x: rect.x + width - GAP / 2, y: rect.y + HEADER, width: GAP, height: Math.max(0, rect.height - HEADER) } },
          extent: rect.width, minimum: Math.min(0.4, 140 / rect.width), files: true, tree, value: width / rect.width });
      }
      if (navigatorTop !== undefined && !compact && !hiddenGroup && width > 0) {
        boundaries.push({ key: 'files:tree', seam: { axis: 'column', column: 0, index: 0,
          rect: { x: rect.x + width - GAP / 2, y: navigatorTop, width: GAP, height: Math.max(0, rect.y + rect.height - navigatorTop) } },
          extent: rect.width, minimum: Math.min(0.4, 140 / rect.width), files: true, value: width / rect.width });
      }
    }
    for (const node of [...owned]) {
      if (node.matches('[data-files-root]')) {
        if (!node.isConnected || ![...liveNodes].some(pane => pane.contains(node))) clearNode(node);
      } else if (!liveNodes.has(node)) clearNode(node);
    }
    setAttribute(root, PANES_ATTRIBUTE, String(visibleGroups.length));
    placeSeams(root, boundaries);
    placement = { root, session, boundaries };
  };

  /** A service commit can notify synchronously from float(). Drain that work
   * after the current pass, and ignore our own marker/style mutations. */
  const run = () => {
    if (control.signal.aborted) return;
    if (syncing) {
      if (!queued) {
        queued = true;
        queueMicrotask(() => { queued = false; schedule(); });
      }
      return;
    }
    syncing = true;
    try { sync(); } catch (error) { report(error); } finally { syncing = false; }
  };
  /* A seam drag and a host resize deliver many events between two paints, and
     every pass reads layout right after the previous one wrote it. A drag can
     only be drawn once per frame anyway, so it runs there; discrete work (a
     record change, a click, the first mount) still runs inside its event, so
     nothing reads a stale layout after asking for one. */
  const frames = frameScheduler(run);
  const schedule = () => {
    if (control.signal.aborted) return;
    if (dragging !== null) { frames.schedule(); return; }
    run();
  };
  const scheduleFrame = () => { if (control.signal.aborted) return; frames.schedule(); };

  const boundaryUnder = (target: EventTarget | null): Boundary | undefined => {
    const node = target instanceof Element ? target.closest(`[${SEAM_ATTRIBUTE}]`) : null;
    return placement?.boundaries.find(boundary => boundary.key === node?.getAttribute(SEAM_ATTRIBUTE));
  };
  const moveBoundary = (state: SessionState, boundary: Boundary, fraction: number, layout: PaneLayout, fileShare: number) => {
    if (boundary.files) {
      /* The tree is drawn where the width model puts it, which is not always
         where the last share points: a narrower card raises the floor and leaves
         the share under it. Measuring the pull from that floor keeps the drag
         on the edge the reader can see, so a rightward pull grows the tree
         instead of ending the drag it never left. */
      const drawn = Math.min(1 - boundary.minimum, Math.max(boundary.minimum, fileShare));
      const next = drawn + fraction;
      /* The tree stops at its narrowest usable width, so the seam used to go
         dead there. Past that wall the same drag now ends: pull further than
         the detent and the tree hides, exactly where the travel ran out. */
      if (next < boundary.minimum && (boundary.minimum - next) * boundary.extent >= COLLAPSE_PULL) {
        endDrag();
        boundary.tree?.querySelector<HTMLButtonElement>('[data-dsc-files-toggle]')?.click();
        return;
      }
      state.fileShare = Math.min(1 - boundary.minimum, Math.max(boundary.minimum, next));
    } else state.layout = resizePanes(layout, boundary.seam, fraction, boundary.minimum);
    schedule();
  };
  const onPointerMove = (event: PointerEvent) => {
    const held = dragging;
    if (held === null || held.pointer !== event.pointerId || held.boundary.extent <= 0) return;
    const coordinate = held.boundary.seam.axis === 'row' ? event.clientY : event.clientX;
    moveBoundary(stateOf(held.placement.session), held.boundary, (coordinate - held.origin) / held.boundary.extent, held.layout, held.fileShare);
  };
  const finishPointer = (event: PointerEvent) => { if (dragging?.pointer === event.pointerId) endDrag(); };
  const onHeaderClick = (event: MouseEvent) => {
    const button = event.target instanceof Element ? event.target.closest('[data-dsc-header-view][aria-pressed="true"]') : null;
    if (button === null) return;
    const panel = panelOnScreen();
    const kind = button.getAttribute('data-dsc-header-view');
    const nodes = panel?.querySelectorAll<HTMLElement>('[data-dsc-pane-chrome]:not([data-dsc-pane-inactive])') ?? [];
    const pane = [...nodes].find(node => node.getAttribute('data-dsc-pane-kind') === kind
      || (kind === 'files' && node.querySelector('[data-dsc-files-switch]') !== null));
    const close = pane?.querySelector<HTMLButtonElement>('[data-dockkit-float-close]');
    if (!close) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    close.click();
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest('[data-dsc-files-switch]')) return;
    const boundary = boundaryUnder(event.target);
    if (boundary !== undefined && placement !== null) {
      event.preventDefault(); event.stopPropagation(); endDrag();
      const state = stateOf(placement.session);
      const controller = new AbortController();
      dragging = { boundary, placement, pointer: event.pointerId, origin: boundary.seam.axis === 'row' ? event.clientY : event.clientX,
        layout: state.layout, fileShare: state.fileShare, controller };
      placement.root.setAttribute(DRAGGING_ATTRIBUTE, '');
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>(`[${SEAM_ATTRIBUTE}]`) : null;
      try { target?.setPointerCapture(event.pointerId); } catch { /* Synthetic pointers cannot be captured. */ }
      window.addEventListener('pointermove', onPointerMove, { signal: controller.signal });
      window.addEventListener('pointerup', finishPointer, { signal: controller.signal });
      window.addEventListener('pointercancel', finishPointer, { signal: controller.signal });
      window.addEventListener('blur', endDrag, { signal: controller.signal });
      return;
    }
    if (!(event.target instanceof Element) || event.target.closest('button, input, select, a') !== null) return;
    if (event.target.closest(host.dockFloatGrip)?.closest(`[${PANE_ATTRIBUTE}]`) !== null
      && event.target.closest(host.dockFloatGrip) !== null) {
      event.preventDefault(); event.stopPropagation();
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof Element && event.target.closest('[data-dsc-pane-menu], [data-dsc-browser-toolbar]')) return;
    if (event.target instanceof Element && event.target.closest('[data-dsc-files-switch]')) return;
    const boundary = boundaryUnder(event.target);
    if (boundary !== undefined && placement !== null) {
      const row = boundary.seam.axis === 'row';
      const direction = event.key === (row ? 'ArrowDown' : 'ArrowRight') ? 1 : event.key === (row ? 'ArrowUp' : 'ArrowLeft') ? -1 : 0;
      if (direction === 0 && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault(); event.stopPropagation();
      const state = stateOf(placement.session);
      const delta = event.key === 'Home' ? -1 : event.key === 'End' ? 1 : direction * (event.shiftKey ? 8 : 24) / boundary.extent;
      moveBoundary(state, boundary, delta, state.layout, state.fileShare);
    } else if (event.key === 'Escape' && placement !== null && stateOf(placement.session).maximized !== null
      && (!(event.target instanceof Element) || event.target.closest('input, textarea, select, [contenteditable]') === null)) {
      event.preventDefault(); event.stopPropagation();
      stateOf(placement.session).maximized = null;
      schedule();
    }
  };

  const relevantMutation = (mutations: readonly MutationRecord[]): boolean => mutations.some(mutation => {
    /* `<html lang>` sits outside the body and is not the panel's business
       except for one thing: the words the panel writes are read from it. */
    if (mutation.type === 'attributes'
      && (mutation.attributeName === null || !RELEVANT_ATTRIBUTES.has(mutation.attributeName))) return false;
    if (mutation.type === 'attributes' && mutation.attributeName === 'lang'
      && mutation.target === document.documentElement) return true;
    const target = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement;
    if (target === null) return false;
    if (mutation.type === 'attributes' && (mutation.attributeName === 'data-rightbar-collapsed'
      || mutation.attributeName === 'data-conversation-session')) return true;
    if (mutation.type === 'childList' && [...mutation.addedNodes].some(node => node instanceof Element
      && (node.matches('[data-dsc-header-view]') || node.querySelector('[data-dsc-header-view]') !== null))) return true;
    if (mutation.type === 'attributes' && mutation.attributeName === 'hidden') return target.matches(host.rightbarSession);
    if (target.closest(host.rightbarPanel) !== null) {
      if (target.matches('[data-files-navigator-toggle]')) return true;
      if (mutation.type === 'childList' && [...mutation.addedNodes, ...mutation.removedNodes].some(node =>
        node instanceof Element && (node.matches('[data-files-navigator]') || node.querySelector('[data-files-navigator]')))) return true;
      if (target.closest(host.dockFloatGrip) !== null) return true;
      const body = target.closest(host.dockContent);
      return body === null || body === target || (mutation.type === 'attributes' && mutation.attributeName === 'data-dsc-files-tree');
    }
    // Replacement/removal of the panel itself is a mutation on its parent.
    return [...mutation.addedNodes, ...mutation.removedNodes].some(node => node instanceof Element
      && (node.matches(`${host.rightbarPanel}, ${host.rightbarSession}`) || node.querySelector(host.rightbarPanel) !== null));
  });

  const release = () => {
    if (control.signal.aborted) return;
    control.abort();
    lifecycle.dispose();
    const panel = panelOnScreen();
    const paneIds = panel === null ? [] : [...panel.querySelectorAll<HTMLElement>(host.dockFloat)]
      .filter(node => node.hasAttribute(PANE_ATTRIBUTE)
        || node.getAttribute(PANE_STATE_ATTRIBUTE) === 'opening'
        || node.getAttribute(PANE_STATE_ATTRIBUTE) === 'floating')
      .map(node => node.getAttribute('data-dockkit-float'))
      .filter((paneId): paneId is string => paneId !== null);
    window.clearTimeout(motionTimer);
    window.clearTimeout(closeTimer);
    closeTimer = 0;
    for (const [key] of openingTimers) clearOpeningTimer(key);
    closeWork.clear();
    motionRoot?.removeAttribute(MOTION_ATTRIBUTE);
    motionRoot = null;
    collapsed.clear();
    chromeSignatures.clear();
    paintedChips.clear();
    chipSignature = '';
    clear();
    for (const node of document.querySelectorAll<HTMLElement>(`[${PANE_STATE_ATTRIBUTE}]`)) renderPaneState(node, { status: 'idle' });
    for (const button of document.querySelectorAll('[data-dsc-header-view]')) button.removeAttribute('aria-pressed');
    for (const current of document.querySelectorAll<HTMLElement>(host.rightbarPanel)) renderPanelClosing(current, { status: 'idle' });
    for (const panel of document.querySelectorAll(host.rightbarPanel)) panel.removeAttribute(NAVIGATOR_MODE_ATTRIBUTE);
    // clear() removes the ownership marker first; the captured ids still name
    // every float this mount asked the host to create.
    for (const paneId of paneIds) {
      try { sidebar.dock?.(paneId); } catch (error) { report(error); }
    }
  };
  try {
    const surface = createSurfaceObserver(document, report);
    if (surface !== null) {
      lifecycle.add(() => surface.dispose());
      lifecycle.add(surface.subscribe(records => {
        if (relevantMutation(records)) schedule();
      }));
    }
    if (typeof ResizeObserver === 'function') {
      resize = new ResizeObserver(schedule);
      lifecycle.add(() => resize?.disconnect());
    }
    const unsubscribe = sidebar.openTabs?.subscribe?.(schedule);
    if (unsubscribe !== undefined) lifecycle.add(unsubscribe);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onHeaderClick, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', scheduleFrame);
    lifecycle.add(() => document.removeEventListener('pointerdown', onPointerDown, true));
    lifecycle.add(() => document.removeEventListener('click', onHeaderClick, true));
    lifecycle.add(() => document.removeEventListener('keydown', onKeyDown, true));
    lifecycle.add(() => window.removeEventListener('resize', scheduleFrame));
    lifecycle.add(() => frames.cancel());
    schedule();
  } catch (error) { release(); report(error); }
  return release;
}
