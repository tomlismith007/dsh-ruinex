import type { ThemeFeature } from '../../activation.ts'
import { mountStyle } from '../../core/cleanup.ts'
import { COMPOSER_CSS, COMPOSER_STYLE_ATTRIBUTE } from '../../theme/composer.ts'
import { mountComposerLayout } from './composer-layout.ts'

export const composerFeature: ThemeFeature = {
  id: 'composer',
  install(env) {
    env.cleanup.add(mountStyle(env.document, COMPOSER_STYLE_ATTRIBUTE, COMPOSER_CSS))
    env.cleanup.add(mountComposerLayout(env.document))
  },
}
