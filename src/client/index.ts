import { activateTheme, apply as activate } from './activation.ts'
import type { ActivationOptions, ThemeHostContext } from './activation.ts'
import { createHostServices } from './compat/host-services.ts'
import type { RuntimeHostContext } from './compat/host-services.ts'
import { FEATURES } from './features/index.ts'

export { activateTheme }

/** The host loader entry: install the assembled feature list. */
export function apply(ctx: ThemeHostContext, options: ActivationOptions = {}): void {
  const document = options.document ?? globalThis.document
  const host = options.host ?? createHostServices(ctx as unknown as RuntimeHostContext, document)
  const features = options.features ?? FEATURES
  const enabled = host.settings?.getSnapshot().enabled ?? true
  const activeFeatures = enabled ? features : features.filter(feature => feature.id === 'settings')
  activate(ctx, { ...options, features: activeFeatures, host })
}

export const inject: string[] = []
