import type { ThemeFeature } from '../activation.ts'
import { THEME_TOKENS_ATTRIBUTE, TOKENS_CSS } from './tokens.ts'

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
