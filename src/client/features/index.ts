import type { ThemeFeature } from '../activation.ts'
import { hostBuildFeature } from '../compat/host-build.ts'
import { composerEffortFeature } from './composer-effort/mount.ts'
import { composerContextFeature } from './composer-context/mount.ts'
import { composerHostSurfacesFeature } from './composer-host-surfaces/mount.ts'
import { composerLayoutFeature } from './composer-layout/mount.ts'
import { composerPermissionFeature } from './composer-permissions/mount.ts'
import { composerModelFeature } from './composer-model/mount.ts'
import { conversationHeaderFeature } from './conversation-header/mount.ts'
import { conversationBodyFeature } from './conversation-body/mount.ts'
import { conversationNoticesFeature } from './conversation-notices/mount.ts'
import { conversationProcessFeature } from './conversation-process/mount.ts'
import { conversationScrollFeature } from './conversation-scroll/mount.ts'
import { bottomWorkbenchFeature } from './bottom-workbench/mount.ts'
import { browserEntryFeature } from './browser-entry/mount.ts'
import { rightSidebarStatusFeature } from './right-sidebar-status/mount.ts'
import { rightSidebarThemeFeature } from './right-sidebar/mount.ts'
import { rightFilesFeature } from './right-files/mount.ts'
import { searchFeature } from './search/mount.ts'
import { sidebarEditorFeature } from './sidebar-editor/mount.ts'
import { sidebarGroupsFeature } from './sidebar-groups/mount.ts'
import { settingsFeature } from './settings/mount.ts'
import { baseTokensFeature, themeTokensFeature } from '../theme/mount.ts'

/** Installed once per plugin lifetime; toggling the theme never remounts settings. */
export const BASE_FEATURES: readonly ThemeFeature[] = [baseTokensFeature, hostBuildFeature, settingsFeature]

/** Enabled/disabled by the theme toggle and the per-feature switches. */
export const VISUAL_FEATURES: readonly ThemeFeature[] = [themeTokensFeature, searchFeature, sidebarGroupsFeature, sidebarEditorFeature, conversationHeaderFeature, conversationBodyFeature, conversationProcessFeature, conversationNoticesFeature, conversationScrollFeature, composerEffortFeature, composerModelFeature, composerPermissionFeature, composerContextFeature, composerHostSurfacesFeature, composerLayoutFeature, rightSidebarStatusFeature, rightSidebarThemeFeature, rightFilesFeature, bottomWorkbenchFeature, browserEntryFeature]

/** The full assembly list. */
export const FEATURES: readonly ThemeFeature[] = [...BASE_FEATURES, ...VISUAL_FEATURES]
