import type { ThemeFeature } from '../activation.ts'
import { hostBuildFeature } from '../compat/host-build.ts'
import { composerEffortFeature } from './composer-effort/mount.ts'
import { composerContextFeature } from './composer-context/mount.ts'
import { composerHostSurfacesFeature } from './composer-host-surfaces/mount.ts'
import { composerPermissionFeature } from './composer-permissions/mount.ts'
import { composerModelFeature } from './composer-model/mount.ts'
import { conversationHeaderFeature } from './conversation-header/mount.ts'
import { conversationNoticesFeature } from './conversation-notices/mount.ts'
import { conversationProcessFeature } from './conversation-process/mount.ts'
import { conversationScrollFeature } from './conversation-scroll/mount.ts'
import { searchFeature } from './search/mount.ts'
import { sidebarEditorFeature } from './sidebar-editor/mount.ts'
import { sidebarGroupsFeature } from './sidebar-groups/mount.ts'
import { settingsFeature } from './settings/mount.ts'
import { themeTokensFeature } from '../theme/mount.ts'

/** The assembly list: features installed by the public client entry. */
export const FEATURES: readonly ThemeFeature[] = [themeTokensFeature, hostBuildFeature, settingsFeature, searchFeature, sidebarGroupsFeature, sidebarEditorFeature, conversationHeaderFeature, conversationProcessFeature, conversationNoticesFeature, conversationScrollFeature, composerModelFeature, composerEffortFeature, composerPermissionFeature, composerContextFeature, composerHostSurfacesFeature]
