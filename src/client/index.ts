import { activateTheme, createThemeController, normalizeActivationOptions } from './activation.ts'
import type { ActivationOptions, ThemeController, ThemeHostContext } from './activation.ts'
import type { HostServices } from './contracts/host.ts'
import { createHostServices } from './compat/host-services.ts'
import type { RuntimeHostContext } from './compat/host/context.ts'
import { BASE_FEATURES, FEATURES } from './features/index.ts'
import { PACKAGE_NAME } from '../shared/constants.ts'
import { installExternalControls } from './core/external-controls.ts'
import { mountModelPicker } from './features/composer-model/external.ts'

export { activateTheme }

/**
 * Only services the theme cannot activate without. Everything else is resolved
 * lazily through `context.get`, so one absent optional service degrades a
 * feature instead of disabling the whole theme.
 */
export const inject: string[] = ['slots', 'theme', 'locale']

function resolveHost(ctx: ThemeHostContext, document: Document): HostServices {
  try {
    const runtime = ctx as unknown as RuntimeHostContext
    const inject = typeof runtime.inject === 'function'
      ? runtime.inject.bind(runtime) as NonNullable<RuntimeHostContext['inject']>
      : undefined
    const on = typeof runtime.on === 'function'
      ? runtime.on.bind(runtime) as NonNullable<RuntimeHostContext['on']>
      : undefined
    const lazy: RuntimeHostContext = {
      get(name) {
        if (typeof runtime.get === 'function') {
          try {
            return runtime.get(name)
          } catch {
            // A missing optional service is a normal degraded host.
            return undefined
          }
        }
        try {
          return (runtime as unknown as Record<string, unknown>)[name]
        } catch {
          return undefined
        }
      },
      ...(inject === undefined ? {} : { inject }),
      ...(on === undefined ? {} : { on }),
    }
    return createHostServices(lazy, document)
  } catch (error) {
    console.error(`${PACKAGE_NAME}: host services unavailable`, error)
    return {}
  }
}

const BASE_FEATURE_IDS = new Set(BASE_FEATURES.map(feature => feature.id))

/** The host loader entry: install the assembled feature list. */
export function apply(ctx: ThemeHostContext, rawOptions: ActivationOptions | Record<string, unknown> = {}): void {
  const options = normalizeActivationOptions(rawOptions)
  const document = options.document ?? globalThis.document
  const host = options.host ?? resolveHost(ctx, document)
  const logger = options.logger ?? ctx.logger ?? { error: (message: string, error: unknown) => console.error(message, error) }
  const features = options.features ?? FEATURES
  const baseFeatures = features.filter(feature => BASE_FEATURE_IDS.has(feature.id))
  const visualFeatures = features.filter(feature => !BASE_FEATURE_IDS.has(feature.id))
  const settings = host.settings
  let controller: ThemeController | null = null
  let signature = ''
  const stopExternalControls = typeof window === 'undefined'
    ? null
    : installExternalControls({
        'model-picker': mount => mountModelPicker(mount, settings),
      })

  const run = () => {
    const snapshot = settings?.getSnapshot()
    const next = JSON.stringify({ enabled: snapshot?.enabled ?? true, features: snapshot?.features ?? {} })
    if (next === signature) return
    const enabled = snapshot?.enabled ?? true
    const selected = enabled
      ? visualFeatures.filter(feature => snapshot?.features[feature.id] !== false)
      : visualFeatures.filter(
          feature => feature.id === 'conversation-header' && snapshot?.features[feature.id] !== false,
        )
    try {
      controller ??= createThemeController(ctx, { ...options, features: [], host, logger })
      controller.setFeatures(selected)
      // Commit only after a successful reconcile, so a failure stays retryable.
      signature = next
    } catch (error) {
      controller?.dispose()
      controller = null
      logger.error(`${PACKAGE_NAME}: activation failed`, error)
    }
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
      controller?.dispose()
      controller = null
      base?.()
      base = null
      stopExternalControls?.()
    }
  }, `${PACKAGE_NAME}: activation`)
}

