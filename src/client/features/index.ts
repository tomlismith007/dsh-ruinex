import type { ThemeFeature } from '../activation.ts'
import { themeTokensFeature } from '../theme/mount.ts'

/** The assembly list: features installed by the public client entry. */
export const FEATURES: readonly ThemeFeature[] = [themeTokensFeature]
