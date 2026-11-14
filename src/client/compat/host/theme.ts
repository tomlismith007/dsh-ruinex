import type { ThemeMode, ThemePort } from '../../contracts/theme.ts'
import { asDisposer } from './context.ts'
import type { RuntimeHostContext } from './context.ts'
import { service } from './context.ts'

function domMode(document: Document): ThemeMode {
  return document.body?.hasAttribute('data-ds-dark-theme') === true ? 'dark' : 'light'
}

/**
 * Adapt the host's theme registry: reads resolve `system` to the active
 * palette, writes only through `setTheme`, and follows the same change event
 * the host layout uses to repaint the document.
 */
export function createThemePort(context: RuntimeHostContext, document: Document): ThemePort | undefined {
  const theme = service(context, 'theme')
  if (
    theme === undefined
    || typeof theme.getTheme !== 'function'
    || typeof theme.setTheme !== 'function'
  ) return undefined

  const getMode = (): ThemeMode => {
    try {
      return theme.getTheme().active?.colorScheme === 'dark' ? 'dark' : 'light'
    } catch {
      return domMode(document)
    }
  }

  return {
    getMode,
    setMode(mode) {
      theme.setTheme(mode)
    },
    subscribe(listener) {
      if (typeof context.on === 'function') {
        return asDisposer(context.on('theme/change', listener))
      }
      return () => {}
    },
  }
}
