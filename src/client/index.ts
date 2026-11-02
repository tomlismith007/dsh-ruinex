import { activateTheme } from './activation.ts'
import type { ActivationOptions, ThemeHostContext } from './activation.ts'
import { createHostServices } from './compat/host-services.ts'
import type { RuntimeHostContext } from './compat/host-services.ts'
import { FEATURES } from './features/index.ts'
import { PACKAGE_NAME } from '../shared/constants.ts'

export { activateTheme }

/** The host loader entry: install the assembled feature list. */
export function apply(ctx: ThemeHostContext, options: ActivationOptions = {}): void {
  const document = options.document ?? globalThis.document
  const host = options.host ?? createHostServices(ctx as unknown as RuntimeHostContext, document)
  const features = options.features ?? FEATURES
  const settings = host.settings
  const alwaysOn = new Set(['settings', 'theme-tokens', 'host-build'])
  let active: (() => void) | null = null
  let signature = ''

  const run = () => {
    const snapshot = settings?.getSnapshot()
    const next = JSON.stringify({ enabled: snapshot?.enabled ?? true, features: snapshot?.features ?? {} })
    if (next === signature) return
    signature = next
    active?.()
    active = null
    const enabled = snapshot?.enabled ?? true
    const selected = enabled
      ? features.filter(feature => alwaysOn.has(feature.id) || snapshot?.features[feature.id] !== false)
      : features.filter(feature => feature.id === 'settings')
    active = activateTheme(ctx, { ...options, features: selected, host })
  }

  ctx.effect(() => {
    run()
    const off = settings?.subscribe(run)
    return () => {
      off?.()
      active?.()
      active = null
    }
  }, `${PACKAGE_NAME}: activation`)
}

export const inject: string[] = []
