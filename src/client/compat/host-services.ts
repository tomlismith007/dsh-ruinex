import type { HostServices } from '../contracts/host.ts'
import { createMascotSignals } from './mascot-signals.ts'
import type { RuntimeHostContext } from './host/context.ts'
export type { RuntimeHostContext } from './host/context.ts'
import { SETTINGS_ENTRY, service } from './host/context.ts'
import {
  createSettingsLauncherPort,
  createSettingsPort,
  createSettingsSectionPort,
  createSettingsSurface,
} from './host/settings.ts'
import { createSearchPort, createSearchSurface } from './host/search.ts'
import {
  createSidebarActionsPort,
  createSidebarFooterActionsPort,
  createSidebarGroupsPort,
  createSidebarGroupsSurface,
  createSidebarPanelsPort,
  createSidebarPanelsSurface,
} from './host/sidebar.ts'
import {
  createConversationHeaderPort,
  createConversationHeaderSurface,
  createConversationNoticesSurface,
  createConversationScrollSurface,
} from './host/conversation.ts'
import {
  createComposerContextPort,
  createComposerContextSurface,
  createComposerEffortPort,
  createComposerEffortSurface,
  createComposerHostSurfaces,
  createComposerModelPort,
  createComposerModelSurface,
  createComposerPermissionPort,
  createComposerPermissionSurface,
} from './host/composer.ts'
import {
  createBottomWorkbenchPort,
  createBrowserEntryPort,
  createFileActionsPort,
  createRightPanelPort,
} from './host/panels.ts'

export function createHostServices(context: RuntimeHostContext, document: Document): HostServices {
  const services: { -readonly [K in keyof HostServices]?: HostServices[K] } = {}

  try {
    const form = service(context, 'configForms')?.get(SETTINGS_ENTRY)
    if (form !== undefined) {
      services.settings = createSettingsPort(form)
      services.settingsSurface = createSettingsSurface(document)
      const section = createSettingsSectionPort(context)
      if (section !== undefined) services.settingsSection = section
    }
  } catch {
    // A missing settings transport is a normal degraded host.
  }

  try {
    const launcher = createSettingsLauncherPort(context)
    if (launcher !== undefined) services.settingsLauncher = launcher
    const footer = createSidebarFooterActionsPort(context)
    if (footer !== undefined) services.sidebarFooterActions = footer
  } catch {
    // A missing slot ledger is a normal degraded host.
  }

  services.search = createSearchPort(context, document)
  services.searchSurface = createSearchSurface(document)
  try {
    const sessions = service(context, 'sessions')?.list
    const workspaces = service(context, 'workspaces')?.list
    if (sessions !== undefined && workspaces !== undefined) {
      services.sidebarGroups = createSidebarGroupsPort(sessions, workspaces, context)
      services.sidebarGroupsSurface = createSidebarGroupsSurface(document)
    }
  } catch {
    // A missing session/workspace catalog is a normal degraded host.
  }

  // Never probe the header here: host services resolve during plugin activation,
  // and the client loads every plugin before it mounts the React tree, so the
  // conversation header does not exist yet on a cold boot. The surface keeps a
  // body observer and mounts into the header as soon as it renders.
  services.conversationHeader = createConversationHeaderPort(document)
  services.conversationHeaderSurface = createConversationHeaderSurface(document)
  services.conversationNotices = createConversationNoticesSurface(document)
  services.conversationScroll = createConversationScrollSurface(document)
  const composerModel = createComposerModelPort(context, document)
  if (composerModel !== null) {
    services.composerModel = composerModel
    services.composerModelSurface = createComposerModelSurface(document)
  }
  const composerEffort = createComposerEffortPort(context, document)
  if (composerEffort !== null) {
    services.composerEffort = composerEffort
    services.composerEffortSurface = createComposerEffortSurface(document)
  }
  const composerPermission = createComposerPermissionPort(context)
  if (composerPermission !== null) {
    services.composerPermission = composerPermission
    services.composerPermissionSurface = createComposerPermissionSurface(document)
  }
  const composerContext = createComposerContextPort(context, document)
  if (composerContext !== null) {
    services.composerContext = composerContext
    services.composerContextSurface = createComposerContextSurface(document)
  }
  services.composerHostSurfaces = createComposerHostSurfaces(document)
  const sidebarActions = createSidebarActionsPort(context)
  if (sidebarActions !== undefined) services.sidebarActions = sidebarActions
  const rightPanel = createRightPanelPort(context)
  if (rightPanel !== null) services.rightPanel = rightPanel
  services.bottomWorkbench = createBottomWorkbenchPort(context)
  services.browserEntry = createBrowserEntryPort(context)
  services.fileActions = createFileActionsPort(context)
  services.mascotSignals = createMascotSignals(context, document)

  try {
    const panels = createSidebarPanelsPort(context, document)
    if (panels !== null) {
      services.sidebarPanels = panels
      services.sidebarPanelsSurface = createSidebarPanelsSurface(document)
    }
  } catch {
    // A missing panel registry is a normal degraded host.
  }

  return services
}




