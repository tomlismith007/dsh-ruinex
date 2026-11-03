import { activateTheme } from './activation.ts'
import type { ActivationOptions, ThemeHostContext } from './activation.ts'
import type { HostServices } from './contracts/host.ts'
import { createHostServices } from './compat/host-services.ts'
import type { RuntimeHostContext } from './compat/host-services.ts'
import { FEATURES } from './features/index.ts'
import { PACKAGE_NAME } from '../shared/constants.ts'

export { activateTheme }

/** The client fiber waits for the host UI services it reads before applying. */
export const inject: string[] = [
  'slots', 'theme', 'locale',
  'uiWorkspace', 'configForms', 'sessions', 'workspaces', 'uiSession',
  'uiConversation', 'conversation',
  'remote', 'remote.commands', 'remote.schedule', 'remote.pluginManager',
  'layout', 'modelDirectories', 'sidebarRight', 'sidebarRightTabs',
]

function resolveHost(ctx: ThemeHostContext, document: Document): HostServices {
  try {
    return createHostServices(ctx as unknown as RuntimeHostContext, document)
  } catch (error) {
    console.error(`${PACKAGE_NAME}: host services unavailable`, error)
    return {}
  }
}

const BASE_FEATURE_IDS = new Set(['base-tokens', 'host-build', 'settings'])

/** The host loader entry: install the assembled feature list. */
export function apply(ctx: ThemeHostContext, options: ActivationOptions = {}): void {
  const document = options.document ?? globalThis.document
  const host = options.host ?? resolveHost(ctx, document)
  const logger = options.logger ?? { error: (message: string, error: unknown) => console.error(message, error) }
  const features = options.features ?? FEATURES
  const baseFeatures = features.filter(feature => BASE_FEATURE_IDS.has(feature.id))
  const visualFeatures = features.filter(feature => !BASE_FEATURE_IDS.has(feature.id))
  const settings = host.settings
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
      ? visualFeatures.filter(feature => snapshot?.features[feature.id] !== false)
      : []
    if (selected.length > 0) active = activateTheme(ctx, { ...options, features: selected, host, logger })
  }

  ctx.effect(() => {
    let base: (() => void) | null = null
    try {
      // The settings page and token variables stay mounted for this whole
      // plugin lifetime; only the visual layer follows the enable toggle.
      base = activateTheme(ctx, { ...options, features: baseFeatures, host, logger })
      run()
    } catch (error) {
      base?.()
      base = null
      console.error(`${PACKAGE_NAME}: activation failed`, error)
      throw error
    }
    let off: (() => void) | undefined
    try {
      off = settings?.subscribe(run)
    } catch (error) {
      console.error(`${PACKAGE_NAME}: settings subscription failed`, error)
    }
    return () => {
      off?.()
      active?.()
      active = null
      base?.()
      base = null
    }
  }, `${PACKAGE_NAME}: activation`)
}
