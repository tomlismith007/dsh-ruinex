import type { ThemeFeature } from '../../activation.ts'
import { mountComposerLayout } from '../../compat/composer-layout.ts'

export const composerLayoutFeature: ThemeFeature = {
  id: 'composer-layout',
  install(env) {
    env.cleanup.add(mountComposerLayout(env.document))
  },
}
