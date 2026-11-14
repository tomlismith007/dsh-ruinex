import { mountBrowserMenus, type BrowserPopupLayout } from './browser-menu.ts';
import { frameScheduler, type FrameScheduler } from '../../compat/frame.ts';
import { recordsTouch } from '../../compat/mutation-scope.ts';
import { createSurfaceObserver, type SurfaceObserver } from '../../compat/surface-observer.ts';
import { paneIcon, type PaneIcon } from './pane-icons.ts';
import { paneLabels, paneLanguage } from './pane-labels.ts';
import { relativeFilePath } from './relative-file-path.ts';
import {
  BROWSER_ACTION_REASON_ATTRIBUTE,
  BROWSER_ACTION_STATE_ATTRIBUTE,
  reduceBrowserActionState,
  type BrowserAction,
  type BrowserActionState,
} from './browser-action-state.ts';

export interface PaneChromeOptions {
  readonly kind: string;
  readonly title: string;
  readonly filesRoot: HTMLElement | null;
  readonly zoomed: boolean;
  readonly onZoom: () => void;
  readonly onNew?: () => void | Promise<void>;
  readonly onSelect: (id: string) => void;
  readonly onClose: (id: string) => void;
  readonly onCloseGroup: () => void;
  readonly terminals: readonly { id: string; title: string; selected: boolean }[];
  readonly browsers: readonly { id: string; title: string; selected: boolean }[];
  readonly files: readonly { id: string; title: string; path: string; selected: boolean }[];
  readonly panel: HTMLElement;
}
export interface PaneChrome {
  update(options: PaneChromeOptions): void;
  release(): void;
}

/** Claude's toolbar beside host controls; page picking and pane windows are omitted. */
export function mountPaneChrome(node: HTMLElement, report: (error: unknown) => void = () => {}): PaneChrome | null {
  const document = node.ownerDocument;
  const frames = new Set<FrameScheduler>();
  const nextFrame = (task: () => void) => {
    const frame = frameScheduler(task, document.defaultView);
    frames.add(frame);
    frame.schedule();
  };
  /**
   * One Files control. Host 0.2.2 draws the Files page's header beside the
   * navigator rather than inside the `[data-files-root]` the pane holds, so a
   * root query alone misses the path, reload, open action, filter and toggle.
   * The closest page is the same one the root belongs to, which also keeps two
   * Files pages apart.
   */
  const filesQuery = <T extends HTMLElement>(root: HTMLElement | null, selector: string): T | null => {
    if (root === null) return null;
    return root.closest('[data-files-page]')?.querySelector<T>(selector) ?? root.querySelector<T>(selector);
  };
  const grip = node.querySelector<HTMLElement>('[data-dockkit-float-grip]');
  const title = grip?.querySelector<HTMLElement>('[data-dockkit-float-title]');
  const close = grip?.querySelector<HTMLButtonElement>('[data-dockkit-float-close]');
  if (!grip || !title || !close) return null;
  let options: PaneChromeOptions;
  let signature = '';
  let stopSearch: () => void = () => {};
  let stopObserving: () => void = () => {};
  let surface: SurfaceObserver | null = null;
  /** This pane's own words, in the document's language (`pane-labels.ts`). */
  let labels = paneLabels(paneLanguage(document));
  let menu: HTMLElement | null = null;
  let form: HTMLFormElement | null = null;
  let wait: HTMLElement | null = null;
  /** Keep waiting text and original placeholders across chrome rebuilds. */
  let waitText: HTMLElement | null = null;
  const placeholders = new Map<HTMLInputElement, { original: string; drawn: string }>();
  let menuAnchor: HTMLElement | null = null;
  let addressSlot: HTMLElement | null = null;
  let navigation: HTMLElement | null = null;
  let browserState: BrowserActionState = { phase: 'idle', attempt: 0 };
  let browserAttempt = 0;
  const paths = new Map<HTMLElement, HTMLElement>();
  const headerFill = title.nextElementSibling instanceof HTMLElement ? title.nextElementSibling : null;
  headerFill?.setAttribute('data-dsc-browser-header-fill', '');
  const caption = document.createElement('span');
  caption.setAttribute('data-dsc-pane-caption', '');
  const controls = document.createElement('span');
  controls.setAttribute('data-dsc-pane-controls', '');
  const closeIcon = document.createElement('span');
  closeIcon.setAttribute('data-dsc-pane-close-icon', '');
  closeIcon.innerHTML = paneIcon('X');
  grip.querySelector('[data-dsc-pane-controls]')?.remove();
  grip.querySelector('[data-dsc-pane-caption]')?.remove();
  close.querySelector('[data-dsc-pane-close-icon]')?.remove();
  grip.insertBefore(caption, title);
  grip.insertBefore(controls, close);
  close.append(closeIcon);
  node.setAttribute('data-dsc-pane-chrome', '');

  const closeGroup = (event: MouseEvent) => {
    if (close.hasAttribute('data-dsc-close-tab') || !options) return;
    // Files owns both its tree and every retained preview. Closing the card
    // must remove the whole group, otherwise the previous file resurfaces.
    if (!options.filesRoot && !node.querySelector('[data-files-navigator-toggle]') && options.kind !== 'browser' && (options.kind !== 'terminal' || options.terminals.length < 2)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    options.onCloseGroup();
  };
  close.addEventListener('click', closeGroup, true);

  const dismiss = () => { menuAnchor?.setAttribute('aria-expanded', 'false'); menuAnchor = null; menu?.remove(); menu = null; };
  const popup = (anchor: HTMLElement, content: HTMLElement, layout: BrowserPopupLayout = { width: 200, align: 'end' }) => {
    dismiss();
    menu = content; menuAnchor = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    content.addEventListener('toggle', () => { if (!content.matches(':popover-open') && menu === content) anchor.setAttribute('aria-expanded', 'false'); });
    content.setAttribute('data-dsc-pane-menu', '');
    content.setAttribute('popover', 'auto');
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(layout.width, window.innerWidth - 16);
    content.style.setProperty('--dsc-rp-menu-width', `${width}px`);
    content.style.setProperty('--dsc-rp-menu-left', `${Math.max(8, Math.min(window.innerWidth - width - 8, layout.align === 'start' ? rect.left : rect.right - width))}px`);
    content.style.setProperty('--dsc-rp-menu-top', `${rect.bottom + 6}px`);
    document.body.append(content);
    content.showPopover();
    const height = content.getBoundingClientRect().height;
    if (rect.bottom + 6 + height > window.innerHeight - 8) content.style.setProperty('--dsc-rp-menu-top', `${Math.max(8, rect.top - height - 6)}px`);
  };
  const button = (parent: HTMLElement, label: string, attribute: string, icon: PaneIcon, action: (button: HTMLButtonElement) => void) => {
    const element = document.createElement('button');
    element.type = 'button';
    element.setAttribute(attribute, '');
    element.setAttribute('aria-label', label);
    element.title = label;
    element.innerHTML = paneIcon(icon);
    element.addEventListener('pointerdown', event => event.stopPropagation());
    element.addEventListener('click', () => action(element));
    parent.append(element);
    return element;
  };
  const notice = (anchor: HTMLElement, text: string) => {
    const content = document.createElement('p');
    content.setAttribute('role', 'status');
    content.textContent = text;
    popup(anchor, content);
  };
  const openMenu = (anchor: HTMLElement) => {
    const content = document.createElement('div');
    content.setAttribute('role', 'menu');
    content.addEventListener('keydown', event => {
      const items = [...content.querySelectorAll<HTMLButtonElement>('button')];
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === 'ArrowDown' ? (index + 1) % items.length : event.key === 'ArrowUp' ? (index - 1 + items.length) % items.length : event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : -1;
      if (next >= 0) { event.preventDefault(); items[next]?.focus(); }
    });
    const item = (label: string, action: () => void) => {
      const row = document.createElement('button');
      row.type = 'button'; row.setAttribute('role', 'menuitem'); row.textContent = label;
      row.addEventListener('click', () => { dismiss(); action(); }); content.append(row);
    };
    const files = options.filesRoot;
    const nativeToggle = node.querySelector<HTMLButtonElement>('[data-files-navigator-toggle]');
    if (files || nativeToggle) {
      item((nativeToggle ? nativeToggle.getAttribute('aria-expanded') !== 'true' : files?.hasAttribute('data-dsc-files-tree')) ? labels.files.show : labels.files.hide, () => (nativeToggle ?? filesQuery<HTMLButtonElement>(files, '[data-dsc-files-toggle]'))?.click());
      item(labels.chrome.refresh, () => filesQuery<HTMLButtonElement>(files, '[data-files-reload]')?.click());
      const open = filesQuery<HTMLButtonElement>(files, '[data-slot="sidebar.right.tab.files.actions"] button');
      if (open) item(open.getAttribute('aria-label') ?? labels.chrome.openFolder, () => open.click());
    }
    for (const file of options.files) item(`${file.selected ? '✓ ' : ''}${file.title}`, () => options.onSelect(file.id));
    item(options.zoomed ? labels.chrome.restore : labels.chrome.expand, options.onZoom);
    const collapse = options.panel.querySelector<HTMLButtonElement>('[data-sidebar-right-toggle]');
    if (collapse) item(labels.chrome.hideSidebar, () => collapse.click());
    item(labels.chrome.close, () => close.click());
    popup(anchor, content);
    content.querySelector('button')?.focus();
  };
  const addressProperties = ['--dsc-rp-address-left', '--dsc-rp-address-top', '--dsc-rp-address-width', '--dsc-rp-address-height'];
  const clearAddress = (element: HTMLFormElement | null) => {
    if (!element) return;
    if (element.hasAttribute('popover') && element.matches(':popover-open')) element.hidePopover();
    element.removeAttribute('popover');
    element.removeAttribute('data-dsc-browser-toolbar');
    element.removeAttribute('data-dsc-browser-address-hidden');
    for (const property of addressProperties) element.style.removeProperty(property);
  };
  const syncAddress = () => {
    if (!form || !addressSlot) return;
    const rect = addressSlot.getBoundingClientRect();
    form.toggleAttribute('data-dsc-browser-address-hidden', rect.width <= 0 || rect.height <= 0);
    for (const [property, value] of [
      ['--dsc-rp-address-left', rect.left], ['--dsc-rp-address-top', rect.top],
      ['--dsc-rp-address-width', rect.width], ['--dsc-rp-address-height', rect.height],
    ] as const) {
      const text = `${value}px`;
      if (form.style.getPropertyValue(property) !== text) form.style.setProperty(property, text);
    }
  };
  const addressResize = typeof ResizeObserver === 'function' ? new ResizeObserver(syncAddress) : null;
  const browserMenus = mountBrowserMenus(node, { popup, dismiss, notice });
  const nativeNavigation = (index: number) => form?.querySelectorAll<HTMLButtonElement>(':scope > button')[index] ?? null;
  const renderBrowserState = () => {
    if (browserState.phase === 'idle') {
      node.setAttribute(BROWSER_ACTION_STATE_ATTRIBUTE, 'idle');
      node.removeAttribute(BROWSER_ACTION_REASON_ATTRIBUTE);
      wait?.remove();
      wait = null;
      waitText = null;
      return;
    }
    node.setAttribute(BROWSER_ACTION_STATE_ATTRIBUTE, browserState.phase);
    if (browserState.phase === 'unavailable') node.setAttribute(BROWSER_ACTION_REASON_ATTRIBUTE, browserState.reason);
    else node.removeAttribute(BROWSER_ACTION_REASON_ATTRIBUTE);
    const area = node.querySelector<HTMLElement>('[aria-busy]') ?? node;
    if (wait?.parentElement !== area) {
      wait?.remove();
      wait = document.createElement('div');
      wait.setAttribute('data-dsc-browser-wait', '');
      wait.setAttribute('role', 'status');
      wait.setAttribute('aria-live', 'polite');
      const mark = document.createElement('span');
      mark.setAttribute('data-dsc-browser-wait-mark', '');
      mark.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2" stroke="currentColor" stroke-width="1.4"/><path d="M12 17v4m-4 0h8" stroke="currentColor" stroke-width="1.4"/></svg>';
      waitText = document.createElement('span');
      wait.append(mark, waitText);
      area.append(wait);
    }
    const text = browserState.phase === 'waiting' ? labels.browser.awaitingServer : labels.browser.unavailable;
    if (waitText !== null && waitText.textContent !== text) waitText.textContent = text;
    wait?.setAttribute('data-dsc-browser-wait', browserState.phase === 'waiting' ? 'loading' : 'unavailable');
  };
  const completeBrowser = (attempt: number) => {
    const next = reduceBrowserActionState(browserState, { type: 'completed', attempt });
    if (next === browserState) return;
    browserState = next;
    renderBrowserState();
  };
  const failBrowser = (attempt: number, reason: 'noPort' | 'refused', action?: BrowserAction) => {
    const next = reduceBrowserActionState(browserState, {
      type: 'failed',
      attempt,
      reason,
      ...(action === undefined ? {} : { action }),
    });
    if (next === browserState) return;
    browserState = next;
    renderBrowserState();
  };
  const beginBrowser = (action: BrowserAction): number => {
    browserAttempt += 1;
    browserState = reduceBrowserActionState(browserState, { type: 'started', action, attempt: browserAttempt });
    renderBrowserState();
    return browserAttempt;
  };
  const newBrowserTab = () => {
    const attempt = beginBrowser('newTab');
    if (!options.onNew) {
      failBrowser(attempt, 'noPort', 'newTab');
      return;
    }
    let result: void | Promise<void>;
    try { result = options.onNew(); }
    catch { failBrowser(attempt, 'refused', 'newTab'); return; }
    if (result === undefined) {
      completeBrowser(attempt);
      return;
    }
    void Promise.resolve(result).then(
      () => completeBrowser(attempt),
      () => failBrowser(attempt, 'refused', 'newTab'),
    );
  };
  const navigateBrowser = (action: BrowserAction, index: number) => {
    const native = nativeNavigation(index);
    const attempt = beginBrowser(action);
    if (native === null) {
      failBrowser(attempt, 'noPort', action);
      return;
    }
    if (native.disabled) {
      failBrowser(attempt, 'refused', action);
      return;
    }
    try { native.click(); } catch { failBrowser(attempt, 'refused', action); }
  };
  const hostLoaded = () => completeBrowser(browserAttempt);
  const hostFailed = () => failBrowser(browserAttempt, 'refused');
  node.addEventListener('load', hostLoaded, true);
  node.addEventListener('dom-ready', hostLoaded, true);
  node.addEventListener('did-stop-loading', hostLoaded, true);
  node.addEventListener('did-fail-load', hostFailed, true);
  const refreshNative = () => {
    if (options?.kind === 'text') {
      const cwd = options.filesRoot?.getAttribute('data-files-root')
        ?? options.panel.querySelector('[data-files-root]')?.getAttribute('data-files-root');
      const live = new Set(node.querySelectorAll<HTMLElement>('[data-textpreview-path]'));
      for (const [source, label] of paths) {
        if (!live.has(source)) { source.removeAttribute('data-dsc-preview-path-source'); label.remove(); paths.delete(source); }
      }
      for (const source of live) {
        let label = paths.get(source);
        if (!label) {
          label = document.createElement('span');
          label.setAttribute('data-dsc-preview-path', '');
          source.setAttribute('data-dsc-preview-path-source', '');
          paths.set(source, label);
        }
        const path = source.title;
        const value = cwd ? relativeFilePath(path, cwd) : path;
        if (label.textContent !== value) label.textContent = value;
        if (label.title !== value) label.title = value;
        if (label.previousElementSibling !== source) source.after(label);
        const markdown = /\.(?:md|markdown)$/iu.test(path);
        let toggle = source.parentElement?.querySelector<HTMLButtonElement>('[data-dsc-markdown-toggle]');
        const viewer = node.querySelector<HTMLButtonElement>('[data-document-viewer-menu]');
        if (!markdown || !viewer) { toggle?.remove(); continue; }
        if (!toggle) {
          toggle = document.createElement('button');
          toggle.type = 'button';
          toggle.setAttribute('data-dsc-markdown-toggle', '');
          toggle.addEventListener('click', () => {
            const rendered = node.querySelector('[data-document-markdown]') !== null;
            const before = new Set(document.querySelectorAll('[role="menu"]'));
            node.querySelector<HTMLButtonElement>('[data-document-viewer-menu]')?.click();
            // Let the host commit its portal before selecting its own renderer.
            nextFrame(() => {
              const menu = [...document.querySelectorAll('[role="menu"]')].find(item => !before.has(item));
              const items = [...(menu?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
              const target = items.find(item => rendered
                ? /^(?:code|source|代码|源码)$/iu.test(item.textContent?.trim() ?? '')
                : /^markdown$/iu.test(item.textContent?.trim() ?? ''));
              target?.click();
            });
          });
          source.parentElement?.append(toggle);
        }
        const rendered = node.querySelector('[data-document-markdown]') !== null;
        const title = rendered ? 'Source' : 'Preview';
        if (toggle.getAttribute('aria-label') === title) continue;
        toggle.title = title;
        toggle.setAttribute('aria-label', title);
        toggle.innerHTML = rendered
          ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-8 10-8 10 8 10 8-3.5 8-10 8S2 12 2 12Z"/><circle cx="12" cy="12" r="3.5"/></svg>';
      }
      const reload = controls.querySelector<HTMLButtonElement>('[data-dsc-preview-reload]');
      const original = node.querySelector<HTMLButtonElement>('[data-textpreview-tool="reload"]');
      if (reload && reload.disabled !== (original?.disabled ?? true)) reload.disabled = original?.disabled ?? true;
    }
    if (!options || options.kind !== 'browser') return;
    const next = node.querySelector<HTMLFormElement>('form:has(input)');
    if (next !== form) {
      clearAddress(form);
      form = next;
      form?.setAttribute('data-dsc-browser-toolbar', '');
    }
    const input = form?.querySelector('input');
    for (const field of placeholders.keys()) if (!field.isConnected) placeholders.delete(field);
    if (input && input.placeholder !== labels.browser.enterAddress) {
      const held = placeholders.get(input);
      placeholders.set(input, { original: held?.original ?? input.placeholder, drawn: labels.browser.enterAddress });
      input.placeholder = labels.browser.enterAddress;
    }
    syncAddress();
    for (const [attribute, index] of [['data-dsc-browser-back', 0], ['data-dsc-browser-forward', 1], ['data-dsc-browser-reload', 2]] as const) {
      const control = navigation?.querySelector<HTMLButtonElement>(`[${attribute}]`);
      const original = nativeNavigation(index);
      if (control && control.disabled !== (original?.disabled ?? true)) control.disabled = original?.disabled ?? true;
    }
    renderBrowserState();
  };
  surface = createSurfaceObserver(document, report);
  if (surface !== null) {
    stopObserving = surface.subscribe(records => {
      const relevant = records.some(record => {
        if (!recordsTouch([record], node)) return false;
        if (record.type === 'childList') return true;
        return record.type === 'attributes' && (record.attributeName === 'disabled' || record.attributeName === 'title');
      });
      if (relevant) refreshNative();
    });
  }

  const terminalText = (element: HTMLElement, text: string) => {
    /* The prefix is this panel's own word in either language, so a title
       renamed under the other one still splits into name plus workspace. */
    const match = /^(Terminal|终端)((?: \d+)?)(?: (.*))?$/u.exec(text);
    element.textContent = match === null ? text : `${match[1]}${match[2] ?? ''}`;
    if (match?.[3]) { const workspace = document.createElement('span'); workspace.setAttribute('data-dsc-terminal-workspace', ''); workspace.textContent = ` ${match[3]}`; element.append(workspace); }
  };

  /* Every card in a group draws the whole group: T terminal cards hold T tabs
     each, so one selection change rebuilt T×T cells. A cell is kept by tab id
     and only its own state is rewritten; a cell whose tab left the group is
     dropped with it. */
  type PaneTab = PaneChromeOptions['terminals'][number] & { readonly path?: string };
  interface TabCell {
    readonly cell: HTMLElement;
    readonly select: HTMLButtonElement;
    readonly remove: HTMLButtonElement;
    title: string;
  }
  const tabCells = new Map<string, TabCell>();
  let tabList: HTMLElement | null = null;
  /** The card's own name, when it holds one rather than a tab list. */
  let nameSpan: HTMLElement | null = null;
  let nameText = '';
  const writeTab = (held: TabCell, tab: PaneTab) => {
    if (held.title !== tab.title) {
      if (options.kind === 'terminal') terminalText(held.select, tab.title);
      else held.select.textContent = tab.title;
      held.title = tab.title;
    }
    if (held.select.title !== (tab.path ?? tab.title)) held.select.title = tab.path ?? tab.title;
    const closeLabel = `${labels.chrome.closeTab} ${tab.title}`;
    if (held.remove.getAttribute('aria-label') !== closeLabel) {
      held.remove.setAttribute('aria-label', closeLabel);
      held.remove.title = closeLabel;
    }
    if (held.select.getAttribute('aria-selected') !== String(tab.selected)) {
      held.select.setAttribute('aria-selected', String(tab.selected));
      held.select.tabIndex = tab.selected ? 0 : -1;
      if (tab.selected) nextFrame(() => {
        if (held.cell.isConnected && typeof held.cell.scrollIntoView === 'function') {
          held.cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      });
    }
    if (tab.selected) held.cell.setAttribute('data-selected', '');
    else held.cell.removeAttribute('data-selected');
  };
  const tabCell = (tab: PaneTab): TabCell => {
    const kept = tabCells.get(tab.id);
    if (kept !== undefined) return kept;
    const cell = document.createElement('span');
    cell.setAttribute('data-dsc-pane-tab', '');
    cell.setAttribute(options.kind === 'browser' ? 'data-dsc-browser-tab' : options.kind === 'terminal' ? 'data-dsc-terminal-tab' : 'data-dsc-file-tab', '');
    const select = document.createElement('button');
    select.type = 'button';
    select.setAttribute('role', 'tab');
    select.addEventListener('pointerdown', event => event.stopPropagation());
    select.addEventListener('click', () => options.onSelect(tab.id));
    select.addEventListener('keydown', event => {
      /* The group is read when the key arrives: a reused cell must answer for
         the tabs it is shown beside now, not the ones it was built beside. */
      const live = options.kind === 'browser' ? options.browsers : options.kind === 'terminal' ? options.terminals : options.files;
      const index = live.findIndex(item => item.id === tab.id);
      if (event.key === 'Delete') { event.preventDefault(); options.onClose(tab.id); return; }
      const target = event.key === 'ArrowRight' ? (index + 1) % live.length
        : event.key === 'ArrowLeft' ? (index + live.length - 1) % live.length
          : event.key === 'Home' ? 0 : event.key === 'End' ? live.length - 1 : -1;
      if (target < 0) return;
      event.preventDefault(); options.onSelect(live[target]!.id);
      nextFrame(() => {
        document.querySelector<HTMLButtonElement>(`[data-dockkit-content="${live[target]!.id}"] [role="tab"][aria-selected="true"]`)?.focus();
      });
    });
    cell.append(select);
    const remove = button(cell, labels.chrome.closeTab, options.kind === 'browser' ? 'data-dsc-browser-close' : options.kind === 'terminal' ? 'data-dsc-terminal-close' : 'data-dsc-file-close', 'X', () => options.onClose(tab.id));
    remove.setAttribute('data-dsc-pane-tab-close', '');
    remove.tabIndex = -1;
    const created: TabCell = { cell, select, remove, title: '' };
    tabCells.set(tab.id, created);
    return created;
  };
  /** The live tab list, reconciled in place: same cells, current names and selection. */
  const updateTabs = (terminals: readonly PaneTab[]) => {
    const list = tabList;
    if (list === null) return;
    const live = new Set(terminals.map(tab => tab.id));
    for (const [id, held] of [...tabCells]) {
      if (live.has(id)) continue;
      held.cell.remove();
      tabCells.delete(id);
    }
    terminals.forEach((tab, index) => {
      const held = tabCell(tab);
      writeTab(held, tab);
      if (list.children[index] !== held.cell) list.insertBefore(held.cell, list.children[index] ?? null);
    });
  };
  const updateName = (next: PaneChromeOptions) => {
    if (nameSpan === null || nameText === `${next.kind}|${next.title}`) return;
    nameText = `${next.kind}|${next.title}`;
    if (next.kind === 'terminal') terminalText(nameSpan, next.title);
    else nameSpan.textContent = next.title;
  };
  const update = (next: PaneChromeOptions) => {
    options = next;
    labels = paneLabels(paneLanguage(document));
    const nativeToggle = node.querySelector<HTMLButtonElement>('[data-files-navigator-toggle]');
    const hidden = nativeToggle ? nativeToggle.getAttribute('aria-expanded') !== 'true' : next.filesRoot?.hasAttribute('data-dsc-files-tree') ?? false;
    /* Only the chrome's shape is in the signature. A tab's selection or name
       and the card's own title are rewritten in place by the cells that hold
       them, so a group of T cards does not rebuild T tabs each time one is
       selected. */
    const value = `${paneLanguage(document)}|${next.kind}|${next.zoomed}|${hidden}|${next.filesRoot === null && nativeToggle === null}|${next.terminals.length > 1}|${next.terminals.map(tab => tab.id).join(',')}|${next.files.map(file => file.id).join(',')}|${next.browsers.map(tab => tab.id).join(',')}`;
    if (value === signature) { updateTabs(next.kind === 'browser' ? next.browsers : next.kind === 'terminal' ? next.terminals : next.files); updateName(next); refreshNative(); return; }
    signature = value;
    dismiss(); addressResize?.disconnect(); navigation?.remove(); navigation = null; addressSlot = null; caption.replaceChildren(); controls.replaceChildren();
    tabCells.clear(); tabList = null; nameSpan = null; nameText = '';
    node.setAttribute('data-dsc-pane-kind', next.kind);
    if (next.kind === 'browser') {
      const tabs = document.createElement('span');
      tabs.setAttribute('data-dsc-browser-tabs', '');
      tabs.setAttribute('data-dsc-pane-tabs', '');
      tabs.setAttribute('role', 'tablist');
      tabs.setAttribute('aria-label', labels.browser.tabs);
      caption.append(tabs); tabList = tabs; updateTabs(next.browsers);
      button(caption, labels.browser.newTab, 'data-dsc-browser-add', 'Add', newBrowserTab);
      navigation = document.createElement('div');
      navigation.setAttribute('data-dsc-browser-navigation', '');
      grip.append(navigation);
      button(navigation, labels.chrome.back, 'data-dsc-browser-back', 'ArrowLeft', () => navigateBrowser('back', 0));
      button(navigation, labels.chrome.forward, 'data-dsc-browser-forward', 'ArrowRight', () => navigateBrowser('forward', 1));
      button(navigation, labels.chrome.reload, 'data-dsc-browser-reload', 'ArrowClockwise', () => navigateBrowser('reload', 2));
      addressSlot = document.createElement('span');
      addressSlot.setAttribute('data-dsc-browser-address-slot', '');
      navigation.append(addressSlot);
      addressResize?.observe(addressSlot);
    } else {
      if (next.filesRoot || nativeToggle) {
        const toggle = button(caption, hidden ? labels.files.show : labels.files.hide, 'data-dsc-files-switch', 'Files', () => (nativeToggle ?? filesQuery<HTMLButtonElement>(next.filesRoot, '[data-dsc-files-toggle]'))?.click());
        toggle.setAttribute('data-dsc-files-mark', '');
        toggle.setAttribute('aria-expanded', String(!hidden));
      }
      if ((next.kind === 'terminal' && next.terminals.length > 1) || next.files.length > 0) {
        const terminal = next.kind === 'terminal';
        const tabs = document.createElement('span'); tabs.setAttribute(terminal ? 'data-dsc-terminal-tabs' : 'data-dsc-file-tabs', '');
        tabs.setAttribute('data-dsc-pane-tabs', '');
        tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', terminal ? labels.chrome.terminals : labels.files.title); caption.append(tabs);
        tabList = tabs;
        updateTabs(terminal ? next.terminals : next.files);
      } else {
        const name = document.createElement('span'); caption.append(name);
        nameSpan = name;
        updateName(next);
      }
      if (next.kind === 'terminal') button(caption, labels.chrome.newTerminal, 'data-dsc-terminal-add', 'Add', () => { void next.onNew?.(); });
      else if (next.filesRoot || next.kind === 'text') button(controls, labels.chrome.search, 'data-dsc-pane-search', 'Search', () => {
        stopSearch();
        const focus = () => {
          const input = node.querySelector<HTMLInputElement>('[data-dsc-files-filter] input')
            ?? (nativeToggle ? null : filesQuery<HTMLInputElement>(next.filesRoot, '[data-dsc-files-filter] input'));
          if (!input) return;
          input.focus();
          stopSearch();
          stopSearch = () => {};
        };
        if (nativeToggle && hidden) {
          // Opening mounts a new React navigator. Wait for its owned filter,
          // rather than holding the root from the previous, now unmounted tree.
          stopSearch = surface?.subscribe(records => {
            if (recordsTouch(records, node)) focus();
          }) ?? (() => {});
          nativeToggle.click();
        } else if (hidden) filesQuery<HTMLButtonElement>(next.filesRoot, '[data-dsc-files-toggle]')?.click();
        focus();
      });
      if (next.kind === 'text') button(controls, labels.chrome.reload, 'data-dsc-preview-reload', 'ArrowClockwise', () => node.querySelector<HTMLButtonElement>('[data-textpreview-tool="reload"]')?.click());
    }
    const collapse = options.panel.querySelector<HTMLButtonElement>('[data-sidebar-right-toggle]');
    if (collapse) button(controls, labels.chrome.hideSidebar, 'data-dsc-pane-collapse', 'SidebarClose', () => collapse.click());
    const more = button(controls, labels.chrome.more, 'data-dsc-pane-more', 'DotsVertical', next.kind === 'browser' ? browserMenus.more : openMenu);
    more.setAttribute('aria-haspopup', 'menu'); more.setAttribute('aria-expanded', 'false');
    button(controls, next.zoomed ? labels.chrome.restore : labels.chrome.expand, 'data-dsc-pane-zoom', next.zoomed ? 'Collapse' : 'Expand', next.onZoom);
    refreshNative();
  };
  return { update, release() {
    close.removeEventListener('click', closeGroup, true);
    node.removeEventListener('load', hostLoaded, true);
    node.removeEventListener('dom-ready', hostLoaded, true);
    node.removeEventListener('did-stop-loading', hostLoaded, true);
    node.removeEventListener('did-fail-load', hostFailed, true);
    stopSearch();
    stopObserving();
    surface?.dispose();
    for (const frame of frames) frame.cancel();
    frames.clear();
    addressResize?.disconnect(); browserMenus.release(); dismiss(); wait?.remove(); caption.remove(); controls.remove(); navigation?.remove(); closeIcon.remove();
    waitText = null;
    node.removeAttribute(BROWSER_ACTION_STATE_ATTRIBUTE);
    node.removeAttribute(BROWSER_ACTION_REASON_ATTRIBUTE);
    for (const [input, held] of placeholders) if (input.placeholder === held.drawn) input.placeholder = held.original;
    placeholders.clear();
    for (const attribute of ['data-dsc-pane-chrome', 'data-dsc-pane-kind']) node.removeAttribute(attribute);
    clearAddress(form);
    for (const [source, label] of paths) { source.parentElement?.querySelector('[data-dsc-markdown-toggle]')?.remove(); source.removeAttribute('data-dsc-preview-path-source'); label.remove(); }
    paths.clear();
    headerFill?.removeAttribute('data-dsc-browser-header-fill');
  } };
}
