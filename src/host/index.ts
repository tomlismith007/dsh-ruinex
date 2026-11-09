/**
 * The DSH/Cordis loader registers the package through this host entry. The
 * browser half owns the theme itself; the one Node-side capability the theme
 * needs is the usage route, because no host service publishes cross-session
 * tokens bucketed by local day.
 */
import { mountUsage } from './usage/service.ts'

export { Config } from './config.ts'

interface HostContext {
  get(name: string): unknown
  inject(names: readonly string[], run: (context: HostContext) => void): unknown
  effect(run: () => unknown, label?: string): unknown
}

export function apply(ctx: HostContext): void {
  mountUsage(ctx)
}
