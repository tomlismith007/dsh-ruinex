export type ThemeLanguage = 'zh' | 'en'

export interface ThemeLanguageStore {
  getSnapshot(): ThemeLanguage
  subscribe(listener: () => void): () => void
}

export function themeLanguageOf(document: Document): ThemeLanguage {
  const declared = document.documentElement.lang || document.defaultView?.navigator?.language || ''
  return declared.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}

/** Follows the host's `<html lang>` attribute; one observer per subscriber set. */
export function observeThemeLanguage(document: Document): ThemeLanguageStore {
  let language = themeLanguageOf(document)
  let observer: MutationObserver | null = null
  const listeners = new Set<() => void>()

  const notify = () => {
    const next = themeLanguageOf(document)
    if (next === language) return
    language = next
    for (const listener of listeners) listener()
  }

  return {
    getSnapshot: () => language,
    subscribe(listener) {
      listeners.add(listener)
      const Observer = document.defaultView?.MutationObserver
      if (observer === null && Observer !== undefined) {
        observer = new Observer(notify)
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) {
          observer?.disconnect()
          observer = null
        }
      }
    },
  }
}
