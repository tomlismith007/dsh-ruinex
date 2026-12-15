import type { SettingsLauncherPort, SettingsPort, SettingsSectionPort, SettingsSurfacePort } from './settings.ts'
import type { SidebarFooterActionsPort } from './sidebar.ts'
import type { ConversationHeaderSurfacePort } from './conversation-header.ts'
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
import type { AccountCardPort } from './account-card.ts'
import type { ThemePort } from './theme.ts'
import type { RunningLinePort } from './running-line.ts'

/** Ports the theme may receive from the host; every member is optional. */
export interface HostServices {
  readonly settings?: SettingsPort
  readonly settingsSurface?: SettingsSurfacePort
  readonly settingsSection?: SettingsSectionPort
  readonly settingsLauncher?: SettingsLauncherPort
  readonly sidebarFooterActions?: SidebarFooterActionsPort
  readonly accountCard?: AccountCardPort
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
  readonly theme?: ThemePort
  /** What the open turn is doing, read from the host's chat target. */
  readonly runningLine?: RunningLinePort
}
