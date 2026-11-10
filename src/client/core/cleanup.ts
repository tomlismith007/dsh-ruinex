export type Disposer = () => void

/** Mount one bundled style sheet as a `<style>` element owned by the scope. */
export function mountStyle(document: Document, marker: string, css: string): Disposer {
  const style = document.createElement('style')
  style.setAttribute(marker, 'true')
  style.textContent = css
  document.head.append(style)
  return () => style.remove()
}

/** Owns the teardown of one feature or one activation. Release is reverse-order and failure-isolated. */
export class CleanupScope {
  private readonly cleanups: Disposer[] = []
  private disposed = false
  private readonly onError: (error: unknown) => void

  constructor(onError: (error: unknown) => void) {
    this.onError = onError
  }

  add(cleanup: Disposer): Disposer {
    let active = true
    const once = () => {
      if (!active) return
      active = false
      try {
        cleanup()
      } catch (error) {
        try {
          this.onError(error)
        } catch {
          // A reporter failure must not prevent the remaining resources from releasing.
        }
      }
    }
    if (this.disposed) once()
    else this.cleanups.push(once)
    return once
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    for (const cleanup of this.cleanups.splice(0).reverse()) cleanup()
  }
}
