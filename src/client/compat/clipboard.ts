/**
 * One clipboard writer for every copy affordance the theme owns.
 *
 * The async Clipboard API is the happy path, but embedded renderers deny it;
 * the local `execCommand` fallback keeps copy working there. Both paths leave
 * focus where the reader had it, so a copy from a menu does not drop the
 * keyboard on the floor.
 */
export async function copyText(document: Document, text: string): Promise<void> {
  try {
    const clipboard = document.defaultView?.navigator.clipboard
    if (clipboard?.writeText) { await clipboard.writeText(text); return }
  } catch { /* Embedded renderers may deny the async API; try the local fallback. */ }
  const previous = document.activeElement as HTMLElement | null
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'
  document.body.append(field)
  try {
    field.select()
    if (!document.execCommand?.('copy')) throw new Error('Clipboard copy failed')
  } finally {
    field.remove()
    previous?.focus({ preventScroll: true })
  }
}
