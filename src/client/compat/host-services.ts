import type { HostServices } from '../contracts/host.ts'
import type { RuntimeHostContext } from './host/context.ts'
export type { RuntimeHostContext } from './host/context.ts'
import { service } from './host/context.ts'
import {
  createDeferredSettingsPorts,
  createSettingsLauncherPort,
} from './host/settings.ts'
import { createSidebarFooterActionsPort } from './host/sidebar.ts'
import { createConversationHeaderSurface } from './host/conversation.ts'
import {
  createComposerContextSurface,
  createComposerModelOptionsPort,
  createDeferredComposerContextPort,
  createDeferredComposerPorts,
  createComposerPermissionPort,
  createComposerPermissionSurface,
} from './host/composer.ts'
import { createDeferredComposerAgentTeamPort } from './host/composer-agent-team.ts'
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
    const deferredSettings = createDeferredSettingsPorts(context, document)
    if (deferredSettings.settings !== undefined) services.settings = deferredSettings.settings
    if (deferredSettings.settingsSurface !== undefined) services.settingsSurface = deferredSettings.settingsSurface
    if (deferredSettings.settingsSection !== undefined) services.settingsSection = deferredSettings.settingsSection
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

  // Never probe the header here: host services resolve during plugin activation,
  // and the client loads every plugin before it mounts the React tree, so the
  // conversation header does not exist yet on a cold boot. The surface keeps a
  // body observer and mounts into the header as soon as it renders.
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
  try {
    const composerPermission = createComposerPermissionPort(context)
    if (composerPermission !== null) {
      services.composerPermission = composerPermission
      services.composerPermissionSurface = createComposerPermissionSurface(document)
    }
  } catch {
    // Permission presets are optional.
  }
  services.composerContext = createDeferredComposerContextPort(context, document)
  services.composerContextSurface = createComposerContextSurface(document)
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

  return services
}




