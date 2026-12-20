import { mountStyle } from '../core/cleanup.ts'
import type { ThemeFeature } from '../activation.ts'
import { SIDEBAR_CSS, SIDEBAR_STYLE_ATTRIBUTE } from './sidebar.ts'
import { BASE_TOKENS_ATTRIBUTE, THEME_TOKENS_ATTRIBUTE, TOKENS_CSS, TOKEN_VARIABLES_CSS } from './tokens.ts'

/** Token variables survive theme disable so the settings page stays styled. */
export const baseTokensFeature: ThemeFeature = {
  id: 'base-tokens',
  install(env) {
    env.cleanup.add(mountStyle(env.document, BASE_TOKENS_ATTRIBUTE, TOKEN_VARIABLES_CSS))
  },
}

export const themeTokensFeature: ThemeFeature = {
  id: 'theme-tokens',
  install(env) {
    env.cleanup.add(mountStyle(env.document, THEME_TOKENS_ATTRIBUTE, TOKENS_CSS))
  },
}

export const sidebarStyleFeature: ThemeFeature = {
  id: 'sidebar-style',
  install(env) {
    env.cleanup.add(mountStyle(env.document, SIDEBAR_STYLE_ATTRIBUTE, SIDEBAR_CSS))
  },
}
