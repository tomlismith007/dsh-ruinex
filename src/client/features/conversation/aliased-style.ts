/**
 * A themed stylesheet whose host-class prefixes are resolved as late as needed.
 *
 * `hostPrefixBuild` can only alias a build it can name. The DSH frame is mounted
 * after the first visual features install, so a sheet mounted then would keep the
 * authored prefixes and stay dead for the whole page. This module mounts the
 * sheet immediately and re-aliases it once the host-build feature identifies the
 * frame (it writes `data-dsc-host-build` on the body).
 */
import { aliasHostClasses, hostPrefixBuild } from '../../compat/host-prefixes.ts'

interface CleanupScope {
  add(dispose: () => void): void
}

/**
 * Mount one aliased stylesheet and keep it in step with the host build.
 *
 * @param document - the renderer document.
 * @param marker - the `data-dsc-*` attribute that identifies the sheet.
 * @param css - the authored stylesheet.
 * @param cleanup - the feature scope that removes the sheet and its observer.
 * @returns the mounted style element.
 */
export function mountAliasedStyle(
  document: Document,
  marker: string,
  css: string,
  cleanup: CleanupScope,
): HTMLStyleElement {
  const style = document.createElement('style')
  style.setAttribute(marker, 'true')
  const initialBuild = hostPrefixBuild(document)
  style.textContent = aliasHostClasses(css, initialBuild)
  document.head.append(style)
  cleanup.add(() => style.remove())

  const Observer = document.defaultView?.MutationObserver
  if (Observer !== undefined && initialBuild === 'authored') {
    let observer: MutationObserver | null = null
    const refresh = () => {
      const next = hostPrefixBuild(document)
      if (next === 'authored') return
      style.textContent = aliasHostClasses(css, next)
      observer?.disconnect()
      observer = null
    }
    observer = new Observer(refresh)
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-dsc-host-build', 'data-dsc-host-support'],
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-platform'],
    })
    cleanup.add(() => observer?.disconnect())
  }

  return style
}
