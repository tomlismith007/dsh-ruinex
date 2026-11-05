/**
 * Observer capability probe for the transcript adapters.
 *
 * The adapters are verbatim reference code: they observe the live document through
 * the ambient `MutationObserver` (and branch on `Element`) rather than receiving a
 * constructor. A document that came without its browsing context — a detached or
 * non-DOM harness — cannot host them, so the caller installs the stylesheet alone
 * instead of a half-installed feature.
 */
export function observerAvailable(document: Document): boolean {
  if (document.defaultView === null) return false
  return typeof MutationObserver === 'function' && typeof Element === 'function'
}
