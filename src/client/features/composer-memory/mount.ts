/**
 * Composer memory feature entry point.
 *
 * The durable store opens asynchronously; the runtime is mounted only once the
 * database is ready. Activation teardown disposes the runtime through the
 * feature's cleanup scope.
 */

import type { ThemeFeature, ThemeFeatureEnvironment } from '../../activation.ts'
import { DRAFT_MEMORY_CSS } from '../../theme/composer-memory.ts'
import { mountComposerMemory } from './runtime.ts'
import { openDraftMemory } from './store.ts'

async function installComposerMemory(env: ThemeFeatureEnvironment): Promise<void> {
  const style = env.document.createElement('style')
  style.setAttribute('data-dsc-draft-memory-style', 'true')
  style.textContent = DRAFT_MEMORY_CSS
  env.document.head.append(style)
  env.cleanup.add(() => style.remove())

  const store = await openDraftMemory()
  if (store === undefined) return
  env.cleanup.add(mountComposerMemory({
    document: env.document,
    store,
    logger: env.logger,
  }))
}

export const composerMemoryFeature: ThemeFeature = {
  id: 'composer-memory',
  install(env) {
    void installComposerMemory(env)
  },
}
