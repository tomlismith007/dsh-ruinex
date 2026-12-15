/**
 * The DSH/Cordis loader registers the package through this host entry. The
 * browser half owns the theme itself. The host half folds usage, serves the
 * model-description document and keeps the peak-rate catalog fresh because no
 * host service publishes those three resources.
 */
import { mountUsage } from './usage/service.ts'
import { mountPeakrate } from './peakrate/service.ts'
import { mountModelCopy } from './model-copy/service.ts'
import { mountFonts } from './fonts/service.ts'

export { Config } from './config.ts'

interface HostContext {
  get(name: string): unknown
  inject(names: readonly string[], run: (context: HostContext) => void): unknown
  effect(run: () => unknown, label?: string): unknown
}

export function apply(ctx: HostContext): void {
  mountUsage(ctx)
  mountPeakrate(ctx)
  mountModelCopy(ctx)
  mountFonts(ctx)
}
