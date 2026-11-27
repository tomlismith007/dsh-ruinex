import type { SearchPort, SearchSurfacePort } from './search.ts'
import type { SettingsLauncherPort, SettingsPort, SettingsSectionPort, SettingsSurfacePort } from './settings.ts'
import type { SidebarFooterActionsPort, SidebarGroupsPort, SidebarGroupsSurfacePort } from './sidebar.ts'
import type { SidebarActionsPort, SidebarPanelsPort, SidebarPanelsSurfacePort } from './sidebar-panels.ts'
import type { ConversationHeaderPort, ConversationHeaderSurfacePort } from './conversation-header.ts'
import type {
  ComposerModelOptionsPort,
  ComposerModelPort,
  ComposerModelSurfacePort,
  ModelSeatPort,
} from './composer-model.ts'
import type { ComposerEffortPort, ComposerEffortSurfacePort } from './composer-effort.ts'
import type { ComposerPermissionPort, ComposerPermissionSurfacePort } from './composer-permissions.ts'
import type { ComposerContextPort, ComposerContextSurfacePort } from './composer-context.ts'
import type { ComposerAgentTeamPort } from './composer-agent-team.ts'
import type { SidebarRightPort } from './right-panel.ts'
import type { BrowserEntryPort } from './browser-entry.ts'
import type { FileActionsPort } from './file-actions.ts'
import type { AccountCardPort } from './account-card.ts'
import type { ThemePort } from './theme.ts'
import type { RunningLinePort } from './running-line.ts'

/** Ports the theme may receive from the host; every member is optional. */
export interface HostServices {
  readonly search?: SearchPort
  readonly searchSurface?: SearchSurfacePort
  readonly settings?: SettingsPort
  readonly settingsSurface?: SettingsSurfacePort
  readonly settingsSection?: SettingsSectionPort
  readonly settingsLauncher?: SettingsLauncherPort
  readonly sidebarFooterActions?: SidebarFooterActionsPort
  readonly accountCard?: AccountCardPort
  readonly sidebarGroups?: SidebarGroupsPort
  readonly sidebarGroupsSurface?: SidebarGroupsSurfacePort
  readonly sidebarPanels?: SidebarPanelsPort
  readonly sidebarPanelsSurface?: SidebarPanelsSurfacePort
  readonly sidebarActions?: SidebarActionsPort
  readonly conversationHeader?: ConversationHeaderPort
  readonly conversationHeaderSurface?: ConversationHeaderSurfacePort
  readonly composerModel?: ComposerModelPort
  readonly composerModelSurface?: ComposerModelSurfacePort
  readonly composerModelOptions?: ComposerModelOptionsPort
  readonly modelSeat?: ModelSeatPort
  readonly composerEffort?: ComposerEffortPort
  readonly composerEffortSurface?: ComposerEffortSurfacePort
  readonly composerPermission?: ComposerPermissionPort
  readonly composerPermissionSurface?: ComposerPermissionSurfacePort
  readonly composerContext?: ComposerContextPort
  readonly composerContextSurface?: ComposerContextSurfacePort
  readonly composerAgentTeam?: ComposerAgentTeamPort
  readonly rightPanel?: SidebarRightPort
  readonly browserEntry?: BrowserEntryPort
  readonly fileActions?: FileActionsPort
  readonly theme?: ThemePort
  /** What the open turn is doing, read from the host's chat target. */
  readonly runningLine?: RunningLinePort
}
