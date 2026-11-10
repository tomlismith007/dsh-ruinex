import type { Disposer } from '../../core/cleanup.ts';

/**
 * The host's copy button swaps its localized label for a "copied" label for one
 * second and leaves no other trace in the DOM: no attribute, no class, no
 * aria-state. The text it swaps to is locale-dependent, so the adapter watches
 * for *any* change away from the label it saw when the click landed, mirrors
 * that change onto `data-dsc-copied`, and lets the stylesheet swap the glyph.
 */
const BUTTON = '[data-code-block-banner] button';
const COPIED = 'data-dsc-copied';
/** The host's copied state lasts 1000ms; the guard only spans missed reverts. */
const WATCH_MS = 1600;

export function mountCodeCopyState(document: Document): Disposer {
  const view = document.defaultView;
  if (!view?.MutationObserver) return () => {};

  const watchers = new Map<Element, () => void>();

  const watch = (button: Element) => {
    if (watchers.has(button)) return;
    const label = button.textContent ?? '';
    let timer = 0;
    const stop = () => {
      observer.disconnect();
      view.clearTimeout(timer);
      button.removeAttribute(COPIED);
      watchers.delete(button);
    };
    const observer = new view.MutationObserver(() => {
      const text = button.textContent ?? '';
      if (text === label) {
        stop();
        return;
      }
      if (text !== '') button.setAttribute(COPIED, '');
    });
    observer.observe(button, { characterData: true, childList: true, subtree: true });
    timer = view.setTimeout(stop, WATCH_MS);
    watchers.set(button, stop);
  };

  const onClick = (event: Event) => {
    const target = event.target;
    if (!(target instanceof view.Element)) return;
    const button = target.closest(BUTTON);
    if (button) watch(button);
  };

  document.addEventListener('click', onClick, true);
  return () => {
    document.removeEventListener('click', onClick, true);
    for (const stop of [...watchers.values()]) stop();
  };
}
