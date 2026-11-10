import type { Disposer } from '../../contracts/right-panel.ts';
import { recordsIntroduce, recordsTouch } from '../../compat/mutation-scope.ts';
import { paneLabels, paneLanguage } from './pane-labels.ts';

/** The Files tab's own mark while it controls the preview tree. */
export const PREVIEW_TREE_SWITCH_ATTRIBUTE = 'data-dsc-preview-tree-switch';

/** The host's own tree control, moved out of the preview header visually. */
export const PREVIEW_TREE_SOURCE_ATTRIBUTE = 'data-dsc-preview-tree-source';

const PANEL_SELECTOR = '[data-sidebar-right-panel]';
const PREVIEW_SELECTOR = '[data-textpreview-content]';
const NAVIGATOR_SELECTOR = '[data-files-navigator]';
const TOGGLE_SELECTOR = '[data-files-navigator-toggle]';
const PANE_SELECTOR = '[data-dockkit-pane], [data-dockkit-float]';
const FILES_TAB_SELECTOR = '[data-dsc-files-tab]';
const FILES_MARK_SELECTOR = '[data-dsc-files-mark]';
const FILE_ROW_SELECTOR = '[data-files-entry="file"]';
const TAB_SELECTOR = '[data-dockkit-tab]';
const SESSION_SELECTOR = '[data-sidebar-right-session]';

interface Drag {
  readonly pointer: number;
  readonly seam: HTMLElement;
  readonly x: number;
}

/**
 * Paint the host's preview navigator on the leading edge and keep its controls
 * reachable from the top-left corner of the pane.
 *
 * DSH 0.2.2 draws the tree after the document, and in a narrow right panel it
 * floats the tree over the document's trailing edge. The reference instead reads
 * tree first: the Files tab's yellow mark is the one persistent tree control,
 * the tree sits under it, and the document takes the rest of the card. The theme
 * does not add a button that appears only with a preview. The Files tab already
 * carries its mark in both states; while a preview is active, clicking that mark
 * forwards the host's own toggle. Selecting a file from the Files page opens the
 * host navigator once, so the open tree and document arrive together. The host
 * keeps the open state, width, focus return and Escape behavior.
 *
 * The host's separator handler assumes the tree is still trailing:
 * `width + origin - clientX`. Once flex order puts the tree first, dragging
 * its right edge right must grow it, so the event the host receives is mirrored
 * around the pointer-down coordinate. Its keyboard handler has the same
 * assumption, so the two horizontal arrows are mirrored there as well. The host
 * remains the width owner and records the final preference in its own store.
 *
 * @param document - renderer document carrying the right panel.
 * @param report - sink for observer failures; the native tree remains usable.
 * @returns disposer that removes the button, markers, observer and listeners.
 */
export function mountPreviewTreeSide(document: Document, report: (error: unknown) => void = () => {}): Disposer {
  const view = document.defaultView;
  if (view === null) return () => {};
  let drag: Drag | null = null;
  let replaying = false;
  let disposed = false;
  let observer: MutationObserver | undefined;
  const sources = new Set<HTMLButtonElement>();
  const switches = new Set<Element>();
  const closedByReader = new Set<string>();
  const attemptedOpen = new Set<string>();
  let forwarding = false;
  let regions: HTMLElement[] = [];

  const sessionKeyOf = (element: Element): string => element.closest(SESSION_SELECTOR)?.getAttribute('data-sidebar-right-session') ?? '';

  /** The Files tab keeps its host icon when its page body is replaced by a preview. */
  const filesTabOf = (panel: HTMLElement): HTMLElement | null => {
    const marked = panel.querySelector<HTMLElement>(FILES_TAB_SELECTOR);
    if (marked !== null) return marked;
    const title = paneLabels(paneLanguage(document)).files.title;
    return [...panel.querySelectorAll<HTMLElement>(TAB_SELECTOR)]
      .find(tab => tab.querySelector('[data-dockkit-tab-title]')?.textContent?.trim() === title) ?? null;
  };

  const filesMarkOf = (tab: HTMLElement | null): Element | null => {
    if (tab === null) return null;
    return tab.querySelector(FILES_MARK_SELECTOR)
      ?? tab.querySelector('[data-dockkit-tab-title] > :first-child')
      ?? tab.querySelector('[data-dockkit-tab-title] svg');
  };

  const targetOf = (event: Event): HTMLElement | null => {
    const ElementType = view.Element;
    if (!(event.target instanceof ElementType)) return null;
    const seam = event.target.closest<HTMLElement>('[data-files-navigator-resize]');
    if (seam === null) return null;
    if (seam.closest(PREVIEW_SELECTOR) === null || seam.closest(PANEL_SELECTOR) === null) return null;
    return seam;
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.target instanceof view.Element) {
      const file = event.target.closest<HTMLElement>(FILE_ROW_SELECTOR);
      if (file !== null && file.closest(NAVIGATOR_SELECTOR) === null) {
        const panel = file.closest<HTMLElement>(PANEL_SELECTOR);
        if (panel !== null) {
          const key = sessionKeyOf(panel);
          closedByReader.delete(key);
          attemptedOpen.delete(key);
        }
      }
    }
    const seam = targetOf(event);
    if (seam === null) return;
    drag = { pointer: event.pointerId, seam, x: event.clientX };
  };

  const onPointerMove = (event: PointerEvent) => {
    if (replaying || drag === null || event.pointerId !== drag.pointer || targetOf(event) !== drag.seam) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    replaying = true;
    try {
      const mirrored = drag.x * 2 - event.clientX;
      const PointerEventType = view.PointerEvent ?? view.MouseEvent;
      const replay = new PointerEventType('pointermove', {
        bubbles: true,
        cancelable: true,
        clientX: mirrored,
        clientY: event.clientY,
        buttons: event.buttons,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        isPrimary: event.isPrimary,
      });
      drag.seam.dispatchEvent(replay);
    } finally {
      replaying = false;
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && event.target instanceof view.Element) {
      const navigator = event.target.closest(NAVIGATOR_SELECTOR);
      const panel = navigator?.closest<HTMLElement>(PANEL_SELECTOR) ?? null;
      if (navigator !== null && panel !== null) {
        closedByReader.add(sessionKeyOf(panel));
        const tab = panel.querySelector<HTMLElement>(FILES_TAB_SELECTOR);
        view.setTimeout(() => tab?.focus({ preventScroll: true }), 0);
      }
    }
    if (replaying || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    const seam = targetOf(event);
    if (seam === null) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    replaying = true;
    try {
      const replay = new view.KeyboardEvent('keydown', {
        key: event.key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft',
        code: event.code === 'ArrowLeft' ? 'ArrowRight' : event.code === 'ArrowRight' ? 'ArrowLeft' : event.code,
        bubbles: true,
        cancelable: true,
        composed: true,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        metaKey: event.metaKey,
        repeat: event.repeat,
      });
      seam.dispatchEvent(replay);
    } finally {
      replaying = false;
    }
  };

  const finish = (event: PointerEvent) => {
    if (drag !== null && event.pointerId === drag.pointer) drag = null;
  };
  const clear = () => { drag = null; };

  const releaseSource = (source: HTMLButtonElement | undefined) => {
    if (source === undefined) return;
    source.removeAttribute(PREVIEW_TREE_SOURCE_ATTRIBUTE);
    sources.delete(source);
  };

  const releaseSwitch = (mark: Element) => {
    mark.removeAttribute(PREVIEW_TREE_SWITCH_ATTRIBUTE);
    mark.removeAttribute('data-dsc-preview-tree-open');
    mark.removeAttribute('aria-expanded');
    mark.removeAttribute('title');
    switches.delete(mark);
  };

  const afterCommit = () => {
    if (view.requestAnimationFrame !== undefined) view.requestAnimationFrame(sync);
    else view.setTimeout(sync, 0);
  };

  /** Open the host navigator after React has mounted the preview it belongs to. */
  const openAfterMount = (panel: HTMLElement) => {
    let tries = 0;
    const attempt = () => {
      if (disposed || !panel.isConnected) return;
      const preview = panel.querySelector<HTMLElement>(PREVIEW_SELECTOR);
      if (preview === null) return;
      const pane = preview.closest<HTMLElement>(PANE_SELECTOR) ?? panel;
      const source = pane.querySelector<HTMLButtonElement>(TOGGLE_SELECTOR);
      if (source === null) {
        tries += 1;
        if (tries < 4) view.setTimeout(attempt, 16);
        return;
      }
      const navigator = pane.querySelector<HTMLElement>(NAVIGATOR_SELECTOR);
      if ((navigator === null || navigator.hidden) && source.getAttribute('aria-expanded') !== 'true') {
        forwarding = true;
        try { source.click(); } finally { forwarding = false; }
      }
      sync();
      afterCommit();
    };
    if (view.requestAnimationFrame !== undefined) view.requestAnimationFrame(attempt);
    else view.setTimeout(attempt, 0);
  };

  const sync = () => {
    if (disposed) return;
    const panels = new Set(document.querySelectorAll<HTMLElement>(PANEL_SELECTOR));
    regions = [...panels];
    const liveSources = new Set<HTMLButtonElement>();
    const liveSwitches = new Set<Element>();
    for (const panel of panels) {
      const preview = panel.querySelector<HTMLElement>(PREVIEW_SELECTOR);
      const pane = preview?.closest<HTMLElement>(PANE_SELECTOR) ?? null;
      const source = pane?.querySelector<HTMLButtonElement>(TOGGLE_SELECTOR) ?? null;
      const mark = filesMarkOf(filesTabOf(panel));
      if (preview === null || source === null) continue;
      source.setAttribute(PREVIEW_TREE_SOURCE_ATTRIBUTE, '');
      sources.add(source);
      liveSources.add(source);
      if (mark !== null) liveSwitches.add(mark);
      /* The navigator itself is the host's mounted state. Reading it first
         keeps the Files mark correct in the frame where React has
         removed or restored the tree but the native button's attribute has
         not committed yet. */
      const navigator = pane?.querySelector<HTMLElement>(NAVIGATOR_SELECTOR) ?? null;
      const open = (navigator !== null && !navigator.hidden)
        || source.getAttribute('aria-expanded') === 'true';
      const labels = paneLabels(paneLanguage(document)).files;
      const label = open ? labels.hide : labels.show;
      if (mark !== null) {
        mark.setAttribute(PREVIEW_TREE_SWITCH_ATTRIBUTE, '');
        mark.toggleAttribute('data-dsc-preview-tree-open', open);
        const expanded = String(open);
        if (mark.getAttribute('aria-expanded') !== expanded) mark.setAttribute('aria-expanded', expanded);
        if (mark.getAttribute('title') !== label) mark.setAttribute('title', label);
        switches.add(mark);
      }
      const key = sessionKeyOf(panel);
      if (open) {
        attemptedOpen.delete(key);
      } else if (!closedByReader.has(key) && !attemptedOpen.has(key)) {
        attemptedOpen.add(key);
        openAfterMount(panel);
      }
    }
    for (const source of [...sources]) {
      if (liveSources.has(source) && source.isConnected) continue;
      releaseSource(source);
    }
    for (const mark of [...switches]) {
      if (liveSwitches.has(mark) && mark.isConnected) continue;
      releaseSwitch(mark);
    }
  };

  const onClick = (event: MouseEvent) => {
    if (!(event.target instanceof view.Element)) return;
    const mark = event.target.closest<Element>('[data-dsc-preview-tree-switch]');
    if (mark !== null) {
      const panel = mark.closest<HTMLElement>(PANEL_SELECTOR);
      const preview = panel?.querySelector<HTMLElement>(PREVIEW_SELECTOR);
      const pane = preview?.closest<HTMLElement>(PANE_SELECTOR) ?? null;
      const source = pane?.querySelector<HTMLButtonElement>(TOGGLE_SELECTOR) ?? null;
      if (panel !== null && source !== null) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const key = sessionKeyOf(panel);
        const open = pane?.querySelector<HTMLElement>(NAVIGATOR_SELECTOR) !== null
          || source.getAttribute('aria-expanded') === 'true';
        if (open) closedByReader.add(key);
        else { closedByReader.delete(key); attemptedOpen.delete(key); }
        forwarding = true;
        try { source.click(); } finally { forwarding = false; }
        sync();
        afterCommit();
      }
      return;
    }
    if (forwarding) return;
    if (event.target.closest(TOGGLE_SELECTOR) !== null) return;
    const file = event.target.closest<HTMLElement>(FILE_ROW_SELECTOR);
    if (file === null || file.closest(NAVIGATOR_SELECTOR) !== null) return;
    const panel = file.closest<HTMLElement>(PANEL_SELECTOR);
    if (panel !== null) {
      const key = sessionKeyOf(panel);
      closedByReader.delete(key);
      attemptedOpen.delete(key);
      /* A pointer-down may already have let the host replace the Files page
         before this click arrives. In that case there is no later mutation to
         arm the open, so open the freshly mounted tree directly. */
      if (panel.querySelector(PREVIEW_SELECTOR) !== null) {
        attemptedOpen.add(key);
        openAfterMount(panel);
      }
    }
  };

  document.addEventListener('click', onClick, true);
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('pointermove', onPointerMove, true);
  document.addEventListener('pointerup', finish, true);
  document.addEventListener('pointercancel', finish, true);
  document.addEventListener('keydown', onKeyDown, true);
  view.addEventListener('blur', clear);
  try {
    const Observer = view.MutationObserver;
    if (Observer === undefined) throw new Error('preview tree: MutationObserver unavailable');
    observer = new Observer(records => {
      if (disposed) return;
      if (regions.length === 0
        || regions.some(region => recordsTouch(records, region))
        || recordsIntroduce(records, `${PANEL_SELECTOR}, ${PREVIEW_SELECTOR}, ${FILES_MARK_SELECTOR}, ${TOGGLE_SELECTOR}`)) sync();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-expanded', 'data-dockkit-content', 'data-files-navigator', 'data-files-navigator-mode', 'hidden'],
    });
    sync();
  } catch (error) {
    observer?.disconnect();
    for (const source of [...sources]) releaseSource(source);
    for (const mark of [...switches]) releaseSwitch(mark);
    report(error);
  }

  return () => {
    disposed = true;
    observer?.disconnect();
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('pointermove', onPointerMove, true);
    document.removeEventListener('pointerup', finish, true);
    document.removeEventListener('pointercancel', finish, true);
    document.removeEventListener('keydown', onKeyDown, true);
    view.removeEventListener('blur', clear);
    for (const source of [...sources]) releaseSource(source);
    for (const mark of [...switches]) releaseSwitch(mark);
    closedByReader.clear();
    attemptedOpen.clear();
    drag = null;
  };
}
