import type { SearchPort, SearchSurfacePort } from './search.ts'
import type { SettingsPort, SettingsSectionPort, SettingsSurfacePort } from './settings.ts'
import type { SidebarGroupsPort, SidebarGroupsSurfacePort } from './sidebar.ts'
import type { SidebarActionsPort, SidebarPanelsPort, SidebarPanelsSurfacePort } from './sidebar-panels.ts'
import type { ConversationHeaderPort, ConversationHeaderSurfacePort } from './conversation-header.ts'
import type { ConversationProcessSurfacePort } from './conversation-process.ts'
import type { ConversationNoticesSurfacePort } from './conversation-notices.ts'
import type { ConversationScrollSurfacePort } from './conversation-scroll.ts'
import type { ComposerModelPort, ComposerModelSurfacePort } from './composer-model.ts'
import type { ComposerEffortPort, ComposerEffortSurfacePort } from './composer-effort.ts'
import type { ComposerPermissionPort, ComposerPermissionSurfacePort } from './composer-permissions.ts'
import type { ComposerContextPort, ComposerContextSurfacePort } from './composer-context.ts'
import type { ComposerHostSurfacesPort } from './composer-host-surfaces.ts'
import type { RightSidebarStatusPort } from './right-sidebar-status.ts'
import type { BottomWorkbenchPort } from './bottom-workbench.ts'
import type { BrowserEntryPort } from './browser-entry.ts'

/** Ports the theme may receive from the host; every member is optional. */
export interface HostServices {
  readonly search?: SearchPort
  readonly searchSurface?: SearchSurfacePort
  readonly settings?: SettingsPort
  readonly settingsSurface?: SettingsSurfacePort
  readonly settingsSection?: SettingsSectionPort
  readonly sidebarGroups?: SidebarGroupsPort
  readonly sidebarGroupsSurface?: SidebarGroupsSurfacePort
  readonly sidebarPanels?: SidebarPanelsPort
  readonly sidebarPanelsSurface?: SidebarPanelsSurfacePort
  readonly sidebarActions?: SidebarActionsPort
  readonly conversationHeader?: ConversationHeaderPort
  readonly conversationHeaderSurface?: ConversationHeaderSurfacePort
  readonly conversationProcess?: ConversationProcessSurfacePort
  readonly conversationNotices?: ConversationNoticesSurfacePort
  readonly conversationScroll?: ConversationScrollSurfacePort
  readonly composerModel?: ComposerModelPort
  readonly composerModelSurface?: ComposerModelSurfacePort
  readonly composerEffort?: ComposerEffortPort
  readonly composerEffortSurface?: ComposerEffortSurfacePort
  readonly composerPermission?: ComposerPermissionPort
  readonly composerPermissionSurface?: ComposerPermissionSurfacePort
  readonly composerContext?: ComposerContextPort
  readonly composerContextSurface?: ComposerContextSurfacePort
  readonly composerHostSurfaces?: ComposerHostSurfacesPort
  readonly rightSidebarStatus?: RightSidebarStatusPort
  readonly bottomWorkbench?: BottomWorkbenchPort
  readonly browserEntry?: BrowserEntryPort
}
