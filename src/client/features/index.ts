import type { ThemeFeature } from '../activation.ts'
import { hostBuildFeature } from '../compat/host-build.ts'
import { composerEffortFeature } from './composer-effort/mount.ts'
import { composerContextFeature } from './composer-context/mount.ts'
import { composerHostSurfacesFeature } from './composer-host-surfaces/mount.ts'
import { composerLayoutFeature } from './composer-layout/mount.ts'
import { composerMemoryFeature } from './composer-memory/mount.ts'
import { headerBandFeature } from './header-band/mount.ts'
import { composerPermissionFeature } from './composer-permissions/mount.ts'
import { composerModelFeature } from './composer-model/mount.ts'
import { conversationHeaderFeature } from './conversation-header/mount.ts'
import { conversationFeature } from './conversation/mount.ts'
import { conversationNoticesFeature } from './conversation-notices/mount.ts'
import { conversationProcessFeature } from './conversation-process/mount.ts'
import { conversationScrollFeature } from './conversation-scroll/mount.ts'
import { toolCallsFeature } from './tool-calls/mount.ts'
import { bottomWorkbenchFeature } from './bottom-workbench/mount.ts'
import { browserEntryFeature } from './browser-entry/mount.ts'
import { rightPanelFeature } from './right-panel/mount.ts'
import { searchFeature } from './search/mount.ts'
import { sidebarEditorFeature } from './sidebar-editor/mount.ts'
import { sidebarGroupsFeature } from './sidebar-groups/mount.ts'
import { sidebarSettingsGearFeature } from './sidebar-settings-gear/mount.ts'
import { settingsFeature } from './settings/mount.ts'
import { mascotFeature } from './mascot/mount.ts'
import { usageHeatmapFeature } from './usage-heatmap/mount.ts'
import { baseTokensFeature, themeTokensFeature } from '../theme/mount.ts'

/** Installed once per plugin lifetime; toggling the theme never remounts settings. */
export const BASE_FEATURES: readonly ThemeFeature[] = [baseTokensFeature, hostBuildFeature, settingsFeature]

/** Enabled/disabled by the theme toggle and the per-feature switches. */
export const VISUAL_FEATURES: readonly ThemeFeature[] = [themeTokensFeature, searchFeature, sidebarGroupsFeature, sidebarEditorFeature, sidebarSettingsGearFeature, conversationHeaderFeature, headerBandFeature, conversationFeature, conversationProcessFeature, toolCallsFeature, conversationNoticesFeature, conversationScrollFeature, composerEffortFeature, composerModelFeature, composerPermissionFeature, composerContextFeature, composerHostSurfacesFeature, composerLayoutFeature, composerMemoryFeature, rightPanelFeature, bottomWorkbenchFeature, browserEntryFeature, usageHeatmapFeature, mascotFeature]

/** The full assembly list. */
export const FEATURES: readonly ThemeFeature[] = [...BASE_FEATURES, ...VISUAL_FEATURES]

/**
 * Visual features whose effect is part of the theme's own skeleton rather than
 * a user-facing capability: the token sheet paints every surface, and composer
 * layout is the glue that keeps the context ring in its host seat. Every other
 * visual feature must own a settings toggle (pinned by tests/features.test.ts).
 */
export const ALWAYS_ON_VISUAL_FEATURE_IDS: ReadonlySet<string> = new Set(['theme-tokens', 'composer-layout'])

