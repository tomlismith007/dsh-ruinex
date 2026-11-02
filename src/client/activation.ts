import { DEEPCLAUDE_ATTR, THEME_ATTR } from '../shared/constants.ts'

export interface ThemeLogger {
  error(message: string, error: unknown): void
}

export interface ThemeHostContext {
  effect(run: () => (() => void) | void, label?: string): unknown
  logger?: ThemeLogger
}

export interface ThemeFeature {
  readonly id: string
  install(ctx: ThemeHostContext): void | (() => void)
}

export interface ActivationOptions {
  document?: Document
  features?: readonly ThemeFeature[]
  logger?: ThemeLogger
}

function reporter(ctx: ThemeHostContext, options: ActivationOptions) {
  const logger = options.logger ?? ctx.logger
  return (message: string, error: unknown) => {
    if (logger !== undefined) logger.error(message, error)
    else console.error(message, error)
  }
}

/**
 * Activate the theme against one document. The markers are the public
 * contract: ecosystem plugins detect `body[data-dsh-*]`, and the theme's own
 * styles key on them. Teardown is idempotent and restores the stock document.
 */
export function activateTheme(ctx: ThemeHostContext, options: ActivationOptions = {}): () => void {
  const doc = options.document ?? globalThis.document
  const body = doc?.body
  if (body === undefined || body === null) {
    throw new Error('dsh-deepclaude: document.body is required for activation')
  }

  body.setAttribute(DEEPCLAUDE_ATTR, 'true')
  body.setAttribute(THEME_ATTR, 'true')

  const report = reporter(ctx, options)
  const stops: (() => void)[] = []

  for (const feature of options.features ?? []) {
    try {
      const stop = feature.install(ctx)
      if (typeof stop === 'function') stops.push(stop)
    } catch (error) {
      report(`dsh-deepclaude: feature "${feature.id}" failed to install`, error)
    }
  }

  let disposed = false
  return () => {
    if (disposed) return
    disposed = true
    for (let index = stops.length - 1; index >= 0; index -= 1) {
      const stop = stops[index]
      if (stop === undefined) continue
      try {
        stop()
      } catch (error) {
        report('dsh-deepclaude: feature cleanup failed', error)
      }
    }
    body.removeAttribute(DEEPCLAUDE_ATTR)
    body.removeAttribute(THEME_ATTR)
  }
}

/** The host loader entry: register activation with the host lifecycle. */
export function apply(ctx: ThemeHostContext, options: ActivationOptions = {}): void {
  ctx.effect(() => activateTheme(ctx, options), 'dsh-deepclaude: activation')
}
