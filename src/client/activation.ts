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

/**
 * Activate the theme against one document. Features receive a typed environment
 * with a per-feature cleanup scope; a throwing feature is reported and its
 * partial resources are released without blocking later features.
 */
export function activateTheme(ctx: ThemeHostContext, options: ActivationOptions = {}): Disposer {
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

  for (const feature of options.features ?? []) {
    const featureScope = new CleanupScope(error => {
      report(`${PACKAGE_NAME}: feature "${feature.id}" cleanup failed`, error)
    })
    try {
      feature.install({ document, logger, cleanup: featureScope, host: options.host ?? {} })
      scope.add(() => featureScope.dispose())
    } catch (error) {
      report(`${PACKAGE_NAME}: feature "${feature.id}" failed to install`, error)
      featureScope.dispose()
    }
  }

  return () => scope.dispose()
}

/** The host loader entry: register activation with the host lifecycle. */
export function apply(ctx: ThemeHostContext, options: ActivationOptions = {}): void {
  ctx.effect(() => activateTheme(ctx, options), `${PACKAGE_NAME}: activation`)
}
