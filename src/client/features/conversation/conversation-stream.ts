import { CleanupScope } from '../../core/cleanup.ts';
import type { Disposer } from '../../core/cleanup.ts';
import { frameScheduler } from '../../compat/frame.ts';
import { hostSelectors } from '../../compat/host-dom.ts';
import { createSurfaceObserver } from '../../compat/surface-observer.ts';

interface TextHighlight {
  add(range: Range): void;
  clear(): void;
}
interface HighlightPort {
  CSS?: { highlights?: Map<string, TextHighlight> };
  Highlight?: new (...ranges: Range[]) => TextHighlight;
}
interface Batch {
  readonly root: Element;
  readonly name: string;
  readonly highlight: TextHighlight;
  readonly born: number;
  readonly start: number;
  end: number;
  readonly rule: CSSStyleRule;
}

export interface ReplyStreamState {
  readonly baseline: string;
}

export interface ReplyStreamStep {
  readonly state: ReplyStreamState;
  readonly action: 'seed' | 'unchanged' | 'append' | 'replay';
  readonly start: number | null;
}

let instance = 0;

/**
 * Entrance of newly streamed text: the reference reveals each character from a
 * third of the ink across roughly a second, so the words arrive dark and settle.
 * A batch keeps that length and starting tint without one range per character.
 */
const FADE_MS = 1000;
const FADE_FROM = 35;

/** Only append-only visible text gets an entrance; reparsing is already visible. */
export function streamingAppendStart(previous: string, text: string): number | null {
  if (text.length <= previous.length || !text.startsWith(previous)) return null;
  const start = previous.length;
  // A renderer can receive an astral character in two UTF-16 chunks.
  return start > 0 && /[\uD800-\uDBFF]/u.test(text[start - 1]!) && /[\uDC00-\uDFFF]/u.test(text[start]!) ? start - 1 : start;
}

/** The append/replay decision and the baseline that produced it move together. */
export function advanceReplyStream(state: ReplyStreamState | null, text: string): ReplyStreamStep {
  if (state === null) return { state: { baseline: text }, action: 'seed', start: null };
  if (text === state.baseline) return { state, action: 'unchanged', start: null };
  const start = streamingAppendStart(state.baseline, text);
  if (start !== null) return { state: { baseline: text }, action: 'append', start };
  return { state: { baseline: text }, action: 'replay', start: null };
}

/** Fade new reply text through native Ranges: never wrap, clone or delay Markdown. */
export function mountConversationStream(document: Document, report: (error: unknown) => void): Disposer {
  const view = document.defaultView;
  const port = view as unknown as HighlightPort | null;
  const registry = port?.CSS?.highlights;
  const Highlight = port?.Highlight;
  if (!view || !registry || !Highlight) return () => {};
  const host = hostSelectors(document);
  const media = view.matchMedia('(prefers-reduced-motion: reduce)');
  const prefix = `dsc-stream-${++instance}-`;
  const style = document.createElement('style');
  style.setAttribute('data-dsc-stream-style', '');
  document.head.append(style);
  const sheet = style.sheet;
  if (!sheet) { style.remove(); return () => {}; }
  const previous = new Map<Element, ReplyStreamState>();
  const dirty = new Set<Element>();
  const batches: Batch[] = [];
  const lifecycle = new CleanupScope(report);
  const control = new AbortController();
  lifecycle.add(() => control.abort());
  let serial = 0;
  let pending = false;

  const live = (root: Element) => {
    const marker = root.closest('[data-streaming]') ?? root.querySelector('[data-streaming]');
    return root.isConnected && !!root.closest('[data-chat-flow-kind="assistant-step"]')
      && !!root.closest(host.assistantMarkdown) && !root.closest('[data-variant="think"], [data-chat-flow-kind="tool-call"]')
      && !!marker && marker.getAttribute('data-streaming') !== 'false';
  };
  const read = (root: Element) => {
    const nodes: { node: Text; start: number; end: number }[] = [];
    const walker = document.createTreeWalker(root, 4 /* SHOW_TEXT */);
    let text = '';
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement?.closest(`pre, code, a, button, svg, script, style, [data-code-wrap], [data-code-block-banner], [aria-hidden="true"], [data-markdown-variant="compact"], ${host.markdownFileMention}`)) continue;
      const start = text.length;
      text += node.textContent ?? '';
      nodes.push({ node: node as Text, start, end: text.length });
    }
    return { text, nodes };
  };
  const remove = (batch: Batch) => {
    if (registry.get(batch.name) === batch.highlight) registry.delete(batch.name);
    const index = [...sheet.cssRules].indexOf(batch.rule);
    if (index >= 0) sheet.deleteRule(index);
  };
  const bind = (highlight: TextHighlight, nodes: ReturnType<typeof read>['nodes'], start: number, end: number) => {
    highlight.clear();
    for (const part of nodes) {
      if (part.start >= end) break;
      if (part.end <= start || part.end === part.start) continue;
      const range = document.createRange();
      range.setStart(part.node, Math.max(0, start - part.start));
      range.setEnd(part.node, Math.min(end, part.end) - part.start);
      highlight.add(range);
    }
  };
  const paint = () => {
    if (control.signal.aborted) return;
    const now = view.performance.now();
    for (const root of previous.keys()) if (!live(root)) previous.delete(root);
    for (let index = batches.length - 1; index >= 0; index--) {
      const batch = batches[index]!;
      if (media.matches || !live(batch.root) || now - batch.born >= FADE_MS) {
        remove(batch);
        batches.splice(index, 1);
      }
    }
    // CSSOM changes generate no DOM mutations. Each batch fades independently
    // without waking the host's observers or restarting older words.
    for (const batch of batches) {
      const opacity = Math.round(100 - (100 - FADE_FROM) * (1 - (now - batch.born) / FADE_MS) ** 2);
      batch.rule.style.color = `color-mix(in srgb,var(--dsc-tx-text) ${opacity}%,transparent)`;
    }
    if (batches.length) frames.schedule();
  };
  const frames = frameScheduler(paint, view);
  const schedulePaint = () => { frames.schedule(); };
  const flush = () => {
    pending = false;
    if (control.signal.aborted) return;
    try {
      for (const root of dirty) {
        if (!live(root)) { previous.delete(root); continue; }
        const { text, nodes } = read(root);
        const prior = previous.get(root) ?? null;
        const step = advanceReplyStream(prior, text);
        previous.set(root, step.state);
        // React can replace a Text node or set nodeValue, which collapses live
        // Range endpoints. Rebind existing cohorts without restarting the fade.
        for (let index = batches.length - 1; index >= 0; index--) {
          const batch = batches[index]!;
          if (batch.root !== root) continue;
          if (step.action === 'append' || step.action === 'unchanged') {
            bind(batch.highlight, nodes, batch.start, batch.end);
          } else {
            remove(batch);
            batches.splice(index, 1);
          }
        }
        if (step.action !== 'append' || step.start === null || media.matches) continue;
        const active = [...batches].reverse().find(batch => batch.root === root);
        if (active !== undefined) {
          active.end = text.length;
          bind(active.highlight, nodes, active.start, active.end);
          continue;
        }
        const name = `${prefix}${++serial}`;
        const highlight = new Highlight();
        bind(highlight, nodes, step.start, text.length);
        const index = sheet.insertRule(`body[data-dsh-deepclaude]::highlight(${name}){color:color-mix(in srgb,var(--dsc-tx-text) ${FADE_FROM}%,transparent);}`);
        const rule = sheet.cssRules[index] as CSSStyleRule;
        registry.set(name, highlight);
        batches.push({ root, name, highlight, rule, born: view.performance.now(), start: step.start, end: text.length });
        // Bound work even if a provider emits unusually tiny chunks.
        while (batches.length > 32) remove(batches.shift()!);
      }
      dirty.clear();
      schedulePaint();
    } catch (error) { dirty.clear(); report(error); }
  };
  const collect = (node: Node, descendants = true) => {
    const element = node.nodeType === 1 ? node as Element : node.parentElement;
    if (!element) return;
    const root = element.closest(host.markdownBody);
    if (root) { dirty.add(root); return; }
    if (descendants) for (const child of element.querySelectorAll(host.markdownBody)) dirty.add(child);
  };
  // Seed the rendered conversation, including a reply already in progress.
  // Mounting or reloading the theme never replays the existing text.
  for (const root of document.querySelectorAll(host.markdownBody)) {
    if (live(root)) previous.set(root, { baseline: read(root).text });
  }
  const observer = createSurfaceObserver(document, report);
  if (observer !== null) {
    lifecycle.add(() => observer.dispose());
    lifecycle.add(observer.subscribe(records => {
      if (control.signal.aborted) return;
      for (const record of records) {
        if (record.type === 'attributes' && record.attributeName !== 'data-streaming') continue;
        collect(record.target, record.type === 'attributes');
        for (const node of record.addedNodes) collect(node);
      }
      if (!pending && (dirty.size || batches.length)) {
        pending = true;
        queueMicrotask(flush);
      }
    }));
  }
  const motionChanged = () => {
    // Seed again before reenabling, so text received in reduced motion is old.
    for (const root of previous.keys()) if (live(root)) previous.set(root, { baseline: read(root).text });
    schedulePaint();
  };
  media.addEventListener('change', motionChanged);
  lifecycle.add(() => media.removeEventListener('change', motionChanged));
  lifecycle.add(() => {
    frames.cancel();
    batches.forEach(remove);
    batches.length = 0;
    previous.clear();
    dirty.clear();
    style.remove();
  });
  return () => lifecycle.dispose();
}
