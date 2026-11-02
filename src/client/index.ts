import { activateTheme, apply as activate } from './activation.ts'
import type { ActivationOptions, ThemeHostContext } from './activation.ts'
import { FEATURES } from './features/index.ts'

export { activateTheme }

/** The host loader entry: install the assembled feature list. */
export function apply(ctx: ThemeHostContext, options: ActivationOptions = {}): void {
  activate(ctx, { ...options, features: options.features ?? FEATURES })
}

export const inject: string[] = []
