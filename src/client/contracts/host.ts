import type { SearchPort, SearchSurfacePort } from './search.ts'
import type { SettingsLauncherPort, SettingsPort, SettingsSectionPort, SettingsSurfacePort } from './settings.ts'
import type { SidebarFooterActionsPort, SidebarGroupsPort, SidebarGroupsSurfacePort } from './sidebar.ts'
import type { SidebarActionsPort, SidebarPanelsPort, SidebarPanelsSurfacePort } from './sidebar-panels.ts'
import type { ConversationHeaderPort, ConversationHeaderSurfacePort } from './conversation-header.ts'
import type { ConversationNoticesSurfacePort } from './conversation-notices.ts'
import type { ConversationScrollSurfacePort } from './conversation-scroll.ts'
import type { ComposerModelPort, ComposerModelSurfacePort } from './composer-model.ts'
import type { ComposerEffortPort, ComposerEffortSurfacePort } from './composer-effort.ts'
import type { ComposerPermissionPort, ComposerPermissionSurfacePort } from './composer-permissions.ts'
import type { ComposerContextPort, ComposerContextSurfacePort } from './composer-context.ts'
import type { ComposerHostSurfacesPort } from './composer-host-surfaces.ts'
import type { RightSidebarStatusPort } from './right-sidebar-status.ts'
import type { SidebarRightPort } from './right-panel.ts'
import type { BottomWorkbenchPort } from './bottom-workbench.ts'
import type { BrowserEntryPort } from './browser-entry.ts'
import type { FileActionsPort } from './file-actions.ts'
import type { MascotSignalsPort } from './mascot.ts'

/** Ports the theme may receive from the host; every member is optional. */
export interface HostServices {
  readonly search?: SearchPort
  readonly searchSurface?: SearchSurfacePort
  readonly settings?: SettingsPort
  readonly settingsSurface?: SettingsSurfacePort
  readonly settingsSection?: SettingsSectionPort
  readonly settingsLauncher?: SettingsLauncherPort
  readonly sidebarFooterActions?: SidebarFooterActionsPort
  readonly sidebarGroups?: SidebarGroupsPort
  readonly sidebarGroupsSurface?: SidebarGroupsSurfacePort
  readonly sidebarPanels?: SidebarPanelsPort
  readonly sidebarPanelsSurface?: SidebarPanelsSurfacePort
  readonly sidebarActions?: SidebarActionsPort
  readonly conversationHeader?: ConversationHeaderPort
  readonly conversationHeaderSurface?: ConversationHeaderSurfacePort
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
  readonly rightPanel?: SidebarRightPort
  readonly bottomWorkbench?: BottomWorkbenchPort
  readonly browserEntry?: BrowserEntryPort
  readonly fileActions?: FileActionsPort
  readonly mascotSignals?: MascotSignalsPort
}
