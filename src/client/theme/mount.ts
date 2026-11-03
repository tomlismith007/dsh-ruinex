import type { ThemeFeature } from '../activation.ts'
import { BASE_TOKENS_ATTRIBUTE, THEME_TOKENS_ATTRIBUTE, TOKENS_CSS, TOKEN_VARIABLES_CSS } from './tokens.ts'

/** Token variables survive theme disable so the settings page stays styled. */
export const baseTokensFeature: ThemeFeature = {
  id: 'base-tokens',
  install(env) {
    const style = env.document.createElement('style')
    style.setAttribute(BASE_TOKENS_ATTRIBUTE, 'true')
    style.textContent = TOKEN_VARIABLES_CSS
    env.document.head.append(style)
    env.cleanup.add(() => style.remove())
  },
}

export const themeTokensFeature: ThemeFeature = {
  id: 'theme-tokens',
  install(env) {
    const style = env.document.createElement('style')
    style.setAttribute(THEME_TOKENS_ATTRIBUTE, 'true')
    style.textContent = TOKENS_CSS
    env.document.head.append(style)
    env.cleanup.add(() => style.remove())
  },
}
