import type { HostServices } from '../contracts/host.ts'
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
} from './host/conversation.ts'
import {
  createComposerContextSurface,
  createComposerModelOptionsPort,
  createDeferredComposerContextPort,
  createDeferredComposerPorts,
  createComposerPermissionPort,
  createComposerPermissionSurface,
} from './host/composer.ts'
import { createDeferredComposerAgentTeamPort } from './host/composer-agent-team.ts'
import {
  createBrowserEntryPort,
  createFileActionsPort,
  createRightPanelPort,
} from './host/panels.ts'
import { createAccountCardPort } from './host/account.ts'
import { createThemePort } from './host/theme.ts'
import { createRunningLineSignal } from './running-line.ts'
import type { ModelSeatPort } from '../contracts/composer-model.ts'

const MODEL_SLOT_KEY = 'conversation.input.model'

function createModelSeatPort(context: RuntimeHostContext): ModelSeatPort | undefined {
  const slots = service(context, 'slots')
  if (slots === undefined || typeof slots.entriesOfSlot !== 'function') return undefined
  const available = () => {
    try {
      const winners = slots.entriesOfSlot(MODEL_SLOT_KEY)
      return winners.length === 0 || (winners[0]?.options.priority ?? 0) === 0
    } catch {
      return true
    }
  }
  return {
    available,
    subscribe(listener) {
      let offSlot: (() => void) | undefined
      let offEvent: (() => void) | undefined
      try {
        offSlot = slots.subscribe?.(MODEL_SLOT_KEY, listener)
      } catch {
        // A slot registry without declarations still exposes the event below.
      }
      try {
        const result = context.on?.('slots/changed', () => listener())
        offEvent = typeof result === 'function' ? result as () => void : undefined
      } catch {
        // The event bridge is optional on older hosts.
      }
      return () => {
        offSlot?.()
        offEvent?.()
      }
    },
  }
}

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
  const composer = createDeferredComposerPorts(context, document)
  services.composerModel = composer.model
  services.composerModelSurface = composer.modelSurface
  services.composerEffort = composer.effort
  services.composerEffortSurface = composer.effortSurface
  const modelSeat = createModelSeatPort(context)
  if (modelSeat !== undefined) services.modelSeat = modelSeat
  const modelOptions = createComposerModelOptionsPort(context, document)
  if (modelOptions !== undefined) services.composerModelOptions = modelOptions
  try {
    services.composerAgentTeam = createDeferredComposerAgentTeamPort(context, document)
  } catch {
    // The Team option is optional; never take the composer down with it.
  }
  const composerPermission = createComposerPermissionPort(context)
  if (composerPermission !== null) {
    services.composerPermission = composerPermission
    services.composerPermissionSurface = createComposerPermissionSurface(document)
  }
  services.composerContext = createDeferredComposerContextPort(context, document)
  services.composerContextSurface = createComposerContextSurface(document)
  const sidebarActions = createSidebarActionsPort(context)
  if (sidebarActions !== undefined) services.sidebarActions = sidebarActions
  const rightPanel = createRightPanelPort(context)
  if (rightPanel !== null) services.rightPanel = rightPanel
  services.browserEntry = createBrowserEntryPort(context)
  services.fileActions = createFileActionsPort(context)
  services.accountCard = createAccountCardPort(context, document)
  try {
    const theme = createThemePort(context, document)
    if (theme !== undefined) services.theme = theme
  } catch {
    // Theme switching is optional; a missing host theme keeps its stock controls.
  }

  // The running line asks the chat target what the open turn is doing; a host
  // without one leaves the line on its DOM reading, so this port is always
  // present and always answers.
  services.runningLine = createRunningLineSignal(context, document)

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




