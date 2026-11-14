import type { Disposer } from '../../contracts/right-panel.ts';
import { CleanupScope } from '../../core/cleanup.ts';
import { frameScheduler } from '../../compat/frame.ts';
import { recordsIntroduce, recordsTouch } from '../../compat/mutation-scope.ts';
import { createSurfaceObserver } from '../../compat/surface-observer.ts';
import { paneLabels, paneLanguage } from './pane-labels.ts';
import {
  PREVIEW_TREE_STATE_ATTRIBUTE,
  reducePreviewTreeState,
  type PreviewTreeEvent,
  type PreviewTreeState,
} from './preview-tree-state.ts';

/** The Files tab's own mark while it controls the preview tree. */
export const PREVIEW_TREE_SWITCH_ATTRIBUTE = 'data-dsc-preview-tree-switch';

/** The host's own tree control, moved out of the preview header visually. */
export const PREVIEW_TREE_SOURCE_ATTRIBUTE = 'data-dsc-preview-tree-source';

/** The panel carries this while the tree's cover transition is running. */
export const PREVIEW_TREE_MOTION_ATTRIBUTE = 'data-dsc-preview-tree-motion';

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
/** How far the pointer must pass the host's floor before the tree closes. */
const COLLAPSE_PULL = 2;
/** The cover transition; CSS uses the same duration for its own animation. */
const TREE_MOTION_MS = 280;
/** The narrowest tree the theme lets the reader hold before the cover. */
const PREVIEW_TREE_MINIMUM = 120;
/** A width in this range overrides the host's own minimum for presentation. */
const PREVIEW_TREE_WIDTH = '--dsc-preview-tree-width';

interface Drag {
  readonly pointer: number;
  readonly seam: HTMLElement;
  readonly x: number;
  readonly width: number | undefined;
  readonly minimum: number | undefined;
  readonly maximum: number | undefined;
  readonly visual: number | undefined;
  readonly navigator: HTMLElement | null;
  readonly key: string | null;
  readonly source: HTMLButtonElement | null;
  managed: boolean;
}
interface TreeObservation {
  readonly source: HTMLButtonElement;
  readonly navigator: HTMLElement | null;
  readonly open: boolean;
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
 * The host also clamps the width at the minimum published on the separator.
 * Below that floor the adapter paints a narrower theme-owned width down to
 * 120 px, without moving the host's own store past its legal value. Two pixels
 * below the theme floor start the cover: the navigator shrinks over 280 ms,
 * then the host's own toggle closes it, so the document grows into the card.
 * The whole Files tab reopens the tree at the last width, with reverse motion.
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
  const lifecycle = new CleanupScope(report);
  const control = new AbortController();
  lifecycle.add(() => control.abort());
  const timers = new Set<number>();
  const later = (task: () => void, delay = 0) => {
    const handle = view.setTimeout(() => {
      timers.delete(handle);
      if (!control.signal.aborted) task();
    }, delay);
    timers.add(handle);
  };
  lifecycle.add(() => {
    for (const handle of timers) view.clearTimeout(handle);
    timers.clear();
  });
  const sources = new Set<HTMLButtonElement>();
  const switches = new Set<Element>();
  const treeStates = new Map<string, PreviewTreeState>();
  const treeObservations = new Map<string, TreeObservation>();
  const motionTimers = new Map<HTMLElement, number>();
  const motionPhases = new Map<HTMLElement, 'opening' | 'closing'>();
  const widthOverrides = new Map<string, number>();
  let forwarding = false;
  let regions: HTMLElement[] = [];

  const sessionKeyOf = (element: Element): string => element.closest(SESSION_SELECTOR)?.getAttribute('data-sidebar-right-session') ?? '';
  const numberAttribute = (element: Element, name: string): number | undefined => {
    const value = Number.parseFloat(element.getAttribute(name) ?? '');
    return Number.isFinite(value) ? value : undefined;
  };
  const widthKeyOf = (navigator: HTMLElement): string => `${sessionKeyOf(navigator)}:${navigator.getAttribute('data-files-navigator') ?? ''}`;
  const setWidthOverride = (navigator: HTMLElement, key: string, width: number) => {
    widthOverrides.set(key, width);
    const value = `${Math.round(width)}px`;
    if (navigator.style.getPropertyValue(PREVIEW_TREE_WIDTH) !== value) navigator.style.setProperty(PREVIEW_TREE_WIDTH, value);
    const content = navigator.closest<HTMLElement>('[data-dockkit-content]');
    if (content !== null && content.style.getPropertyValue(PREVIEW_TREE_WIDTH) !== value) content.style.setProperty(PREVIEW_TREE_WIDTH, value);
  };
  const clampWidthOverride = (navigator: HTMLElement, key: string) => {
    const width = widthOverrides.get(key);
    if (width === undefined) return;
    const seam = navigator.querySelector<HTMLElement>('[data-files-navigator-resize]');
    const maximum = seam === null ? undefined : numberAttribute(seam, 'aria-valuemax');
    const minimum = seam === null ? undefined : numberAttribute(seam, 'aria-valuemin');
    const floor = Math.min(PREVIEW_TREE_MINIMUM, minimum ?? PREVIEW_TREE_MINIMUM, maximum ?? PREVIEW_TREE_MINIMUM);
    const next = Math.min(maximum ?? width, Math.max(floor, width));
    setWidthOverride(navigator, key, next);
  };
  const previewMinimum = (held: Drag): number => Math.min(
    PREVIEW_TREE_MINIMUM,
    held.minimum ?? PREVIEW_TREE_MINIMUM,
    held.maximum ?? PREVIEW_TREE_MINIMUM,
  );
  const motionDuration = (): number => view.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true ? 0 : TREE_MOTION_MS;
  const press = (source: HTMLButtonElement) => {
    forwarding = true;
    try { source.click(); } finally { forwarding = false; }
  };
  const treeOf = (key: string): PreviewTreeState => treeStates.get(key) ?? { phase: 'initial' };
  const dispatchTree = (key: string, event: PreviewTreeEvent): PreviewTreeState => {
    const next = reducePreviewTreeState(treeOf(key), event);
    treeStates.set(key, next);
    return next;
  };
  const renderTreeState = (panel: HTMLElement, mark: Element | null, state: PreviewTreeState) => {
    if (panel.getAttribute(PREVIEW_TREE_STATE_ATTRIBUTE) !== state.phase) {
      panel.setAttribute(PREVIEW_TREE_STATE_ATTRIBUTE, state.phase);
    }
    if (mark === null) return;
    const labels = paneLabels(paneLanguage(document)).files;
    const open = state.phase === 'opening' || state.phase === 'open' || state.phase === 'closing';
    mark.setAttribute(PREVIEW_TREE_SWITCH_ATTRIBUTE, '');
    mark.toggleAttribute('data-dsc-preview-tree-open', open);
    const expanded = String(open);
    if (mark.getAttribute('aria-expanded') !== expanded) mark.setAttribute('aria-expanded', expanded);
    const label = open ? labels.hide : labels.show;
    if (mark.getAttribute('title') !== label) mark.setAttribute('title', label);
    switches.add(mark);
  };
  const stopMotion = (panel: HTMLElement) => {
    const timer = motionTimers.get(panel);
    if (timer !== undefined) view.clearTimeout(timer);
    motionTimers.delete(panel);
    motionPhases.delete(panel);
    panel.removeAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE);
  };
  const startOpening = (panel: HTMLElement) => {
    stopMotion(panel);
    motionPhases.set(panel, 'opening');
    panel.setAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE, 'opening');
    const timer = view.setTimeout(() => {
      motionTimers.delete(panel);
      if (motionPhases.get(panel) === 'opening') motionPhases.delete(panel);
      if (panel.getAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE) === 'opening') panel.removeAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE);
    }, motionDuration());
    motionTimers.set(panel, timer);
  };
  const startClosing = (panel: HTMLElement, source: HTMLButtonElement, navigator: HTMLElement | null, key: string) => {
    stopMotion(panel);
    motionPhases.set(panel, 'closing');
    panel.setAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE, 'closing');
    const timer = view.setTimeout(() => {
      motionTimers.delete(panel);
      if (motionPhases.get(panel) === 'closing') motionPhases.delete(panel);
      if (control.signal.aborted) return;
      if (treeOf(key).phase !== 'closing') return;
      const clear = () => {
        if (panel.getAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE) === 'closing') panel.removeAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE);
      };
      const expanded = source.getAttribute('aria-expanded') !== 'false';
      const visible = navigator?.isConnected === true && navigator.hidden !== true;
      if (expanded && visible) press(source);
      else dispatchTree(key, { type: 'hostClosed' });
      later(clear);
      sync();
    }, motionDuration());
    motionTimers.set(panel, timer);
  };
  const toggleTree = (panel: HTMLElement, source: HTMLButtonElement, animatedClose: boolean) => {
    const key = sessionKeyOf(panel);
    const navigator = panel.querySelector<HTMLElement>(NAVIGATOR_SELECTOR);
    const next = dispatchTree(key, { type: 'toggleRequested' });
    if (next.phase === 'closing') {
      if (animatedClose) startClosing(panel, source, navigator, key);
      else {
        stopMotion(panel);
        press(source);
      }
    } else {
      startOpening(panel);
      press(source);
    }
    sync();
    afterCommit();
  };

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
          dispatchTree(key, { type: 'fileOpened' });
        }
      }
    }
    const seam = targetOf(event);
    if (seam === null) return;
    const pane = seam.closest<HTMLElement>(PANE_SELECTOR) ?? seam.closest<HTMLElement>(PANEL_SELECTOR);
    const navigator = seam.closest<HTMLElement>(NAVIGATOR_SELECTOR);
    const key = navigator === null ? null : widthKeyOf(navigator);
    drag = {
      pointer: event.pointerId,
      seam,
      x: event.clientX,
      width: numberAttribute(seam, 'aria-valuenow'),
      minimum: numberAttribute(seam, 'aria-valuemin'),
      maximum: numberAttribute(seam, 'aria-valuemax'),
      visual: navigator === null ? undefined : widthOverrides.get(widthKeyOf(navigator)) ?? numberAttribute(seam, 'aria-valuenow'),
      navigator,
      key,
      source: pane?.querySelector<HTMLButtonElement>(TOGGLE_SELECTOR) ?? null,
      managed: key !== null && widthOverrides.has(key),
    };
  };

  /** Close the tree when the same drag carries its edge past the theme floor. */
  const collapsePastFloor = (held: Drag, event: PointerEvent, requested: number): boolean => {
    if (held.source === null || held.width === undefined || held.minimum === undefined || held.visual === undefined) return false;
    const panel = held.seam.closest<HTMLElement>(PANEL_SELECTOR);
    if (panel === null) return false;
    const key = sessionKeyOf(panel);
    const state = treeOf(key);
    if (state.phase !== 'open' && state.phase !== 'opening') return false;
    if (requested > previewMinimum(held) - COLLAPSE_PULL) return false;
    event.stopImmediatePropagation();
    event.preventDefault();
    dispatchTree(key, { type: 'toggleRequested' });
    drag = null;
    try { held.seam.releasePointerCapture?.(event.pointerId); } catch { /* The host may already hold it. */ }
    const navigator = held.seam.closest<HTMLElement>(NAVIGATOR_SELECTOR);
    startClosing(panel, held.source, navigator, key);
    sync();
    return true;
  };

  /** Keep resizing below the host floor with a theme-owned visual width. */
  const manageTreeWidth = (held: Drag, event: PointerEvent, requested: number): boolean => {
    if (held.width === undefined || held.minimum === undefined || held.visual === undefined
      || held.navigator === null || held.key === null) return false;
    if (!held.managed && requested >= held.minimum) return false;
    const floor = previewMinimum(held);
    const ceiling = held.maximum ?? Math.max(floor, requested);
    const width = Math.min(ceiling, Math.max(floor, requested));
    held.managed = true;
    setWidthOverride(held.navigator, held.key, width);
    event.stopImmediatePropagation();
    event.preventDefault();
    return true;
  };

  const onPointerMove = (event: PointerEvent) => {
    if (replaying || drag === null || event.pointerId !== drag.pointer || targetOf(event) !== drag.seam) return;
    const requested = drag.visual === undefined ? undefined : drag.visual + event.clientX - drag.x;
    if (requested !== undefined && collapsePastFloor(drag, event, requested)) return;
    if (requested !== undefined && manageTreeWidth(drag, event, requested)) return;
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
        const state = treeOf(sessionKeyOf(panel));
        if (state.phase === 'open' || state.phase === 'opening') {
          dispatchTree(sessionKeyOf(panel), { type: 'toggleRequested' });
          sync();
          afterCommit();
        }
        const tab = panel.querySelector<HTMLElement>(FILES_TAB_SELECTOR);
        later(() => tab?.focus({ preventScroll: true }));
      }
    }
    if (replaying) return;
    const seam = targetOf(event);
    if (seam === null) return;
    const navigator = seam.closest<HTMLElement>(NAVIGATOR_SELECTOR);
    const widthKey = navigator === null ? null : widthKeyOf(navigator);
    const override = widthKey === null ? undefined : widthOverrides.get(widthKey);
    if (navigator !== null && widthKey !== null && override !== undefined) {
      const maximum = numberAttribute(seam, 'aria-valuemax') ?? override;
      const floor = Math.min(PREVIEW_TREE_MINIMUM, numberAttribute(seam, 'aria-valuemin') ?? PREVIEW_TREE_MINIMUM, maximum);
      const step = event.shiftKey ? 8 : 20;
      const next = event.key === 'Home' ? floor
        : event.key === 'End' ? maximum
          : event.key === 'ArrowLeft' ? override - step
            : event.key === 'ArrowRight' ? override + step
              : undefined;
      if (next === undefined) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setWidthOverride(navigator, widthKey, Math.min(maximum, Math.max(floor, next)));
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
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

  const afterCommitFrame = frameScheduler(() => sync(), view);
  const afterCommit = () => afterCommitFrame.schedule();

  /** Open the host navigator after React has mounted the preview it belongs to. */
  const openAfterMount = (panel: HTMLElement) => {
    let tries = 0;
    const attempt = () => {
      if (control.signal.aborted || !panel.isConnected) return;
      const preview = panel.querySelector<HTMLElement>(PREVIEW_SELECTOR);
      if (preview === null) return;
      const pane = preview.closest<HTMLElement>(PANE_SELECTOR) ?? panel;
      const source = pane.querySelector<HTMLButtonElement>(TOGGLE_SELECTOR);
      if (source === null) {
        tries += 1;
        if (tries < 4) later(attempt, 16);
        return;
      }
      sync();
      afterCommit();
    };
    later(attempt);
  };

  const sync = () => {
    if (control.signal.aborted) return;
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
      const navigator = pane?.querySelector<HTMLElement>(NAVIGATOR_SELECTOR) ?? null;
      if (navigator !== null) {
        const key = widthKeyOf(navigator);
        const override = widthOverrides.get(key);
        if (override !== undefined) clampWidthOverride(navigator, key);
      }
      const key = sessionKeyOf(panel);
      if (!treeStates.has(key)) treeStates.set(key, { phase: 'initial' });
      const hostOpen = navigator !== null && !navigator.hidden;
      const previous = treeObservations.get(key);
      let state = treeOf(key);
      if (previous !== undefined && (previous.source !== source || previous.navigator !== navigator)) {
        state = dispatchTree(key, { type: 'remounted', hostOpen });
      } else if (previous === undefined || previous.open !== hostOpen || (state.phase === 'initial' && hostOpen)) {
        state = dispatchTree(key, { type: hostOpen ? 'hostOpened' : 'hostClosed' });
      }
      treeObservations.set(key, { source, navigator, open: hostOpen });
      if (state.phase !== 'closing' && motionPhases.get(panel) === 'closing') stopMotion(panel);
      let auto = false;
      if (state.phase === 'initial' && !hostOpen) {
        state = dispatchTree(key, { type: 'toggleRequested' });
        auto = true;
      }
      renderTreeState(panel, mark, state);
      if (auto) {
        startOpening(panel);
        press(source);
      } else if (state.phase === 'closing' && hostOpen && motionPhases.get(panel) !== 'closing') {
        startClosing(panel, source, navigator, key);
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
        toggleTree(panel, source, false);
      }
      return;
    }
    if (forwarding) return;
    if (event.target.closest(TOGGLE_SELECTOR) !== null) return;
    const panel = event.target.closest<HTMLElement>(PANEL_SELECTOR);
    const tab = panel === null ? null : filesTabOf(panel);
    if (panel !== null && tab !== null && tab.contains(event.target)) {
      const button = event.target.closest('button');
      if (button !== null && button !== tab) return;
      const preview = panel.querySelector<HTMLElement>(PREVIEW_SELECTOR);
      const pane = preview?.closest<HTMLElement>(PANE_SELECTOR) ?? null;
      const source = pane?.querySelector<HTMLButtonElement>(TOGGLE_SELECTOR) ?? null;
      const state = treeOf(sessionKeyOf(panel));
      if (preview !== null && source !== null && (state.phase === 'closed' || state.phase === 'initial' || state.phase === 'closing')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        toggleTree(panel, source, false);
      }
      return;
    }
    const file = event.target.closest<HTMLElement>(FILE_ROW_SELECTOR);
    if (file === null || file.closest(NAVIGATOR_SELECTOR) !== null) return;
    const filePanel = file.closest<HTMLElement>(PANEL_SELECTOR);
    if (filePanel !== null) {
      const key = sessionKeyOf(filePanel);
      dispatchTree(key, { type: 'fileOpened' });
      /* A pointer-down may already have let the host replace the Files page
         before this click arrives. In that case there is no later mutation to
         arm the open, so open the freshly mounted tree directly. */
      if (filePanel.querySelector(PREVIEW_SELECTOR) !== null) {
        openAfterMount(filePanel);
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
  const observedAttributes = new Set([
    'aria-expanded', 'aria-valuemax', 'aria-valuemin', 'data-dockkit-content',
    'data-files-navigator', 'data-files-navigator-mode', 'hidden',
  ]);
  const surface = createSurfaceObserver(document, report);
  if (surface === null) {
    for (const source of [...sources]) releaseSource(source);
    for (const mark of [...switches]) releaseSwitch(mark);
    report(new Error('preview tree: MutationObserver unavailable'));
  } else {
    lifecycle.add(() => surface.dispose());
    lifecycle.add(surface.subscribe(records => {
      if (control.signal.aborted) return;
      const relevant = records.some(record => {
        if (record.type === 'attributes') {
          return record.attributeName !== null && observedAttributes.has(record.attributeName);
        }
        if (record.type === 'characterData') return false;
        return regions.length === 0
          || regions.some(region => recordsTouch([record], region))
          || recordsIntroduce([record], `${PANEL_SELECTOR}, ${PREVIEW_SELECTOR}, ${FILES_MARK_SELECTOR}, ${TOGGLE_SELECTOR}`);
      });
      if (relevant) sync();
    }));
    sync();
  }

  return () => {
    if (control.signal.aborted) return;
    control.abort();
    afterCommitFrame.cancel();
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('pointermove', onPointerMove, true);
    document.removeEventListener('pointerup', finish, true);
    document.removeEventListener('pointercancel', finish, true);
    document.removeEventListener('keydown', onKeyDown, true);
    view.removeEventListener('blur', clear);
    for (const source of [...sources]) releaseSource(source);
    for (const mark of [...switches]) releaseSwitch(mark);
    for (const [panel, timer] of motionTimers) {
      view.clearTimeout(timer);
      panel.removeAttribute(PREVIEW_TREE_MOTION_ATTRIBUTE);
    }
    motionTimers.clear();
    motionPhases.clear();
    for (const navigator of document.querySelectorAll<HTMLElement>(NAVIGATOR_SELECTOR)) navigator.style.removeProperty(PREVIEW_TREE_WIDTH);
    for (const content of document.querySelectorAll<HTMLElement>('[data-sidebar-right-panel] [data-dockkit-content]')) content.style.removeProperty(PREVIEW_TREE_WIDTH);
    widthOverrides.clear();
    treeStates.clear();
    treeObservations.clear();
    for (const panel of document.querySelectorAll<HTMLElement>(PANEL_SELECTOR)) panel.removeAttribute(PREVIEW_TREE_STATE_ATTRIBUTE);
    drag = null;
    lifecycle.dispose();
  };
}
