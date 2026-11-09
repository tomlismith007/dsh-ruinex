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

    // Density belongs to the always-on token layer: the settings component can
    // unmount or the visual layer can be disabled without losing the choice.
    const body = env.document.body
    const settings = env.host.settings
    const apply = () => {
      body.setAttribute('data-dsc-density', settings?.getSnapshot().density === 'compact' ? 'compact' : 'comfortable')
    }
    apply()
    if (settings !== undefined) env.cleanup.add(settings.subscribe(apply))
    env.cleanup.add(() => body.removeAttribute('data-dsc-density'))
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
