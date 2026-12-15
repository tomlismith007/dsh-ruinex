import { CleanupScope } from './core/cleanup.ts'
import type { Disposer } from './core/cleanup.ts'
import type { HostServices } from './contracts/host.ts'
import { DEEPCLAUDE_MARKER_ATTR, PACKAGE_NAME, THEME_MARKER_ATTR } from '../shared/constants.ts'

export interface ThemeLogger {
  error(message: string, error: unknown): void
}

export interface ThemeHostContext {
  effect(run: () => Disposer | void, label?: string): unknown
  logger?: ThemeLogger
  /** Resolve an optional service on demand instead of declaring it in `inject`. */
  get?(name: string): unknown
}

export interface ThemeFeatureEnvironment {
  readonly document: Document
  readonly logger: ThemeLogger
  readonly cleanup: CleanupScope
  readonly host: HostServices
}

export interface ThemeFeature {
  readonly id: string
  install(env: ThemeFeatureEnvironment): void
}

export interface ActivationOptions {
  document?: Document
  features?: readonly ThemeFeature[]
  logger?: ThemeLogger
  host?: HostServices
}

/**
 * Cordis/DSH 0.2.3+ hands client plugins a synced-config Proxy as the second
 * argument to `apply(ctx, config)` whose `get` trap returns a reference object
 * (`{ get, subscribe }`) for every string property — even keys absent from the
 * host config. Plain host config objects also carry `features` as a boolean
 * record rather than a `ThemeFeature[]` list.
 *
 * Accept only fields whose runtime shape matches `ActivationOptions`, so a
 * host config object or synced-config Proxy never masquerades as activation
 * overrides.
 */
function isSyncedConfigRef(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as { get?: unknown; subscribe?: unknown }
  return typeof candidate.get === 'function' && typeof candidate.subscribe === 'function'
}

function ownOption(source: object, key: string): unknown {
  if (!Object.prototype.hasOwnProperty.call(source, key)) return undefined
  return (source as Record<string, unknown>)[key]
}

export function normalizeActivationOptions(raw: unknown): ActivationOptions {
  if (typeof raw !== 'object' || raw === null) return {}
  const result: ActivationOptions = {}
  const doc = ownOption(raw, 'document')
  if (typeof doc === 'object' && doc !== null && !isSyncedConfigRef(doc) && 'body' in doc) {
    result.document = doc as Document
  }
  const features = ownOption(raw, 'features')
  if (Array.isArray(features)) {
    result.features = features as readonly ThemeFeature[]
  }
  const logger = ownOption(raw, 'logger')
  if (
    typeof logger === 'object'
    && logger !== null
    && !isSyncedConfigRef(logger)
    && typeof (logger as { error?: unknown }).error === 'function'
  ) {
    result.logger = logger as ThemeLogger
  }
  const host = ownOption(raw, 'host')
  if (typeof host === 'object' && host !== null && !Array.isArray(host) && !isSyncedConfigRef(host)) {
    result.host = host as HostServices
  }
  return result
}

const markerLeases = new WeakMap<Document, { count: number }>()

/**
 * The markers are a lease: a second activation (hot reload or a second theme
 * generation) must not have its markers removed by the first generation's
 * teardown. The last release restores the stock document.
 */
function acquireMarkers(document: Document, body: HTMLElement): Disposer {
  let lease = markerLeases.get(document)
  if (lease === undefined) {
    lease = { count: 0 }
    markerLeases.set(document, lease)
    body.setAttribute(DEEPCLAUDE_MARKER_ATTR, 'true')
    body.setAttribute(THEME_MARKER_ATTR, 'true')
  }
  lease.count += 1
  let released = false
  return () => {
    if (released) return
    released = true
    lease.count -= 1
    if (lease.count > 0) return
    markerLeases.delete(document)
    body.removeAttribute(DEEPCLAUDE_MARKER_ATTR)
    body.removeAttribute(THEME_MARKER_ATTR)
  }
}

function loggerFor(ctx: ThemeHostContext, options: ActivationOptions): ThemeLogger {
  return options.logger ?? ctx.logger ?? {
    error(message, error) {
      console.error(message, error)
    },
  }
}

export interface ThemeController {
  /** Install newly selected features and dispose the ones no longer selected. */
  setFeatures(features: readonly ThemeFeature[]): void
  dispose(): void
}

/**
 * One document activation holds the root markers plus one scope per installed
 * feature, so a settings change can swap a single feature instead of tearing
 * the whole visual layer down. A failing install is reported and its partial
 * resources released; it is retried the next time it is selected.
 */
export function createThemeController(
  ctx: ThemeHostContext,
  rawOptions: ActivationOptions | Record<string, unknown> = {},
): ThemeController {
  const options = normalizeActivationOptions(rawOptions)
  const document = options.document ?? globalThis.document
  const body = document?.body
  if (body === undefined || body === null) {
    throw new Error(`${PACKAGE_NAME}: document.body is required for activation`)
  }

  const logger = loggerFor(ctx, options)
  const report = (message: string, error: unknown) => logger.error(message, error)
  const scope = new CleanupScope(error => {
    report(`${PACKAGE_NAME}: activation cleanup failed`, error)
  })
  scope.add(acquireMarkers(document, body))
  const installed = new Map<string, CleanupScope>()
  let disposed = false

  return {
    setFeatures(features) {
      if (disposed) return
      if (document.body === null || document.body === undefined) {
        throw new Error(`${PACKAGE_NAME}: document.body is required for activation`)
      }
      const nextIds = new Set<string>()
      for (const feature of features) nextIds.add(feature.id)
      for (const [id, featureScope] of installed) {
        if (nextIds.has(id)) continue
        installed.delete(id)
        featureScope.dispose()
      }
      for (const feature of features) {
        if (installed.has(feature.id)) continue
        const featureScope = new CleanupScope(error => {
          report(`${PACKAGE_NAME}: feature "${feature.id}" cleanup failed`, error)
        })
        try {
          feature.install({ document, logger, cleanup: featureScope, host: options.host ?? {} })
          installed.set(feature.id, featureScope)
        } catch (error) {
          report(`${PACKAGE_NAME}: feature "${feature.id}" failed to install`, error)
          featureScope.dispose()
        }
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      for (const featureScope of [...installed.values()].reverse()) featureScope.dispose()
      installed.clear()
      scope.dispose()
    },
  }
}

/**
 * Activate the theme against one document. Features receive a typed environment
 * with a per-feature cleanup scope; a throwing feature is reported and its
 * partial resources are released without blocking later features.
 */
export function activateTheme(
  ctx: ThemeHostContext,
  rawOptions: ActivationOptions | Record<string, unknown> = {},
): Disposer {
  const options = normalizeActivationOptions(rawOptions)
  const controller = createThemeController(ctx, options)
  controller.setFeatures(options.features ?? [])
  return () => controller.dispose()
}

/** The host loader entry: register activation with the host lifecycle. */
export function apply(ctx: ThemeHostContext, rawOptions: ActivationOptions | Record<string, unknown> = {}): void {
  const options = normalizeActivationOptions(rawOptions)
  ctx.effect(() => activateTheme(ctx, options), `${PACKAGE_NAME}: activation`)
}
