import type { ThemeFeature } from '../activation.ts'
import { hostBuildFeature } from '../compat/host-build.ts'
import { composerEffortFeature } from './composer-effort/mount.ts'
import { composerContextFeature } from './composer-context/mount.ts'
import { composerFeature } from './composer-layout/mount.ts'
import { composerMemoryFeature } from './composer-memory/mount.ts'
import { headerBandFeature } from './header-band/mount.ts'
import { composerPermissionFeature } from './composer-permissions/mount.ts'
import { composerModelFeature } from './composer-model/mount.ts'
import { conversationHeaderFeature } from './conversation-header/mount.ts'
import { toolCallsFeature } from './tool-calls/mount.ts'
import { rightPanelFeature } from './right-panel/mount.ts'
import { sidebarSettingsGearFeature } from './sidebar-settings-gear/mount.ts'
import { settingsFeature } from './settings/mount.ts'
import { usageHeatmapFeature } from './usage-heatmap/mount.ts'
import { baseTokensFeature, sidebarStyleFeature, themeTokensFeature } from '../theme/mount.ts'

/** Installed once per plugin lifetime; toggling the theme never remounts settings. */
export const BASE_FEATURES: readonly ThemeFeature[] = [baseTokensFeature, hostBuildFeature, settingsFeature]

/** Enabled/disabled by the theme toggle and the per-feature switches. */
export const VISUAL_FEATURES: readonly ThemeFeature[] = [
  themeTokensFeature,
  sidebarStyleFeature,
  sidebarSettingsGearFeature,
  conversationHeaderFeature,
  headerBandFeature,
  toolCallsFeature,
  composerFeature,
  composerModelFeature,
  composerEffortFeature,
  composerPermissionFeature,
  composerContextFeature,
  composerMemoryFeature,
  rightPanelFeature,
  usageHeatmapFeature,
]

/** The full assembly list. */
export const FEATURES: readonly ThemeFeature[] = [...BASE_FEATURES, ...VISUAL_FEATURES]

/**
 * Visual features whose effect is part of the theme's own skeleton rather than
 * a user-facing capability: the token sheet paints the framed shell surfaces.
 * Every other visual feature must own a settings toggle (pinned by tests/features.test.ts).
 */
export const ALWAYS_ON_VISUAL_FEATURE_IDS: ReadonlySet<string> = new Set(['theme-tokens'])

