import type { HostServices } from '../contracts/host.ts'
import type { SearchItem, SearchPort, SearchSnapshot, SearchSurfacePort } from '../contracts/search.ts'
import type { SettingsPort, SettingsSnapshot, SettingsSurfacePort } from '../contracts/settings.ts'
import { DEFAULT_APPEARANCE, FEATURE_TOGGLES } from '../contracts/settings.ts'
import type {
  SessionGroup, SidebarGroupsPort, SidebarGroupsSnapshot, SidebarGroupsSurfacePort,
} from '../contracts/sidebar.ts'
import type {
  SidebarPanel, SidebarPanelsPort, SidebarPanelsSnapshot, SidebarPanelsSurfacePort,
} from '../contracts/sidebar-panels.ts'
import type {
  ConversationHeaderPort, ConversationHeaderSurfacePort, HeaderSnapshot,
} from '../contracts/conversation-header.ts'
import type { ConversationProcessSurfacePort } from '../contracts/conversation-process.ts'
import type { ConversationNoticesSurfacePort } from '../contracts/conversation-notices.ts'
import type { ConversationScrollSurfacePort } from '../contracts/conversation-scroll.ts'
import type {
  ComposerModelPort, ComposerModelSurfacePort, ModelEntry, ModelSnapshot,
} from '../contracts/composer-model.ts'
import type {
  ComposerEffortPort, ComposerEffortSurfacePort, EffortOption, EffortSnapshot,
} from '../contracts/composer-effort.ts'
import type {
  ComposerPermissionPort, ComposerPermissionSurfacePort, PermissionOption, PermissionSnapshot,
} from '../contracts/composer-permissions.ts'
import type {
  ComposerContextPort, ComposerContextSurfacePort, ContextRingSnapshot,
} from '../contracts/composer-context.ts'
import type { ComposerHostSurfacesPort } from '../contracts/composer-host-surfaces.ts'
import type { RightSidebarStatusPort } from '../contracts/right-sidebar-status.ts'
import type { BottomWorkbenchPort } from '../contracts/bottom-workbench.ts'
import type { BrowserEntryPort } from '../contracts/browser-entry.ts'

const SETTINGS_ENTRY = 'ui-skin-deepclaude'

interface ConfigFormPort {
  getSnapshot(): { readonly value?: unknown }
  subscribe(listener: () => void): () => void
  set(field: string, value: unknown): unknown
}

interface SessionRow {
  readonly displayTitle?: string
  readonly title?: string
  readonly updatedAt?: number
  readonly running?: boolean
  readonly blank?: boolean
  readonly origin?: string
}

interface SessionList {
  readonly ids: readonly string[]
  readonly byId: Readonly<Record<string, SessionRow>>
  readonly projectionsBySession?: Readonly<Record<string, {
    readonly values?: {
      readonly contextPressure?: {
        readonly contextWindow?: number
        readonly pressureTokens?: number
      }
    }
  }>>
}

interface WorkspaceItem {
  readonly workspaceId: string
  readonly title: string
  readonly path: string
  readonly sessionIds: readonly string[]
}

interface WorkspaceList {
  readonly items: readonly WorkspaceItem[]
  readonly pinnedSessionIds?: readonly string[]
}

interface SessionStatus {
  readonly running?: boolean
  readonly pendingInteraction?: { readonly kind: string }
}

interface ListStore<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}

/** The subset of the DSH/Cordis context the theme's host adapter reads. */
export interface RuntimeHostContext {
  readonly configForms?: { get(id: string): ConfigFormPort | undefined }
  readonly sessions?: { readonly list?: ListStore<SessionList> }
  readonly workspaces?: { readonly list?: ListStore<WorkspaceList> }
  readonly uiWorkspace?: {
    openSession?(id: string): void
    openWorkspace?(id: string): void
  }
  readonly layout?: {
    beginNavigation?(): void
    selectPanel?(id: string): void
  }
  readonly get?: (name: string) => unknown
  readonly betterSidebar?: { readonly version?: string; readonly features?: readonly string[] }
  readonly sidebarRight?: { openTab?(kind: string, options?: unknown): void }
  readonly sidebarRightTabs?: { get?(kind: string): unknown }
  readonly uiSession?: {
    readonly sessionStatus?: ListStore<ReadonlyMap<string, SessionStatus>>
    readonly currentSessionId?: string | null
  }
  readonly permissionPresets?: {
    getSnapshot(): {
      readonly options?: readonly {
        readonly id: string
        readonly label?: string
        readonly description?: string
        readonly risk?: 'low' | 'medium' | 'high'
      }[]
      readonly selected?: string
    }
    subscribe(listener: () => void): () => void
    select?(id: string): unknown
  }
  readonly modelDirectories?: {
    directoryFor(sessionId: string): {
      readonly store: ListStore<{
        readonly groups?: readonly {
          readonly id: string
          readonly name?: string
          readonly models: readonly {
            readonly id: string
            readonly name?: string
            readonly reasoning?: {
              readonly efforts?: readonly { readonly id: string; readonly name: string }[]
              readonly defaultEffort?: string
            }
          }[]
        }[]
        readonly current?: { readonly provider: string; readonly model: string } | null
      }>
      select(selection: { readonly provider: string; readonly model: string }): unknown
      load?(): Promise<unknown>
    }
  }
  readonly slots?: {
    entriesOfSlot(key: string): readonly {
      readonly options: {
        readonly id?: string
        readonly order?: number
        readonly label?: string | (() => string)
      }
    }[]
    subscribe(key: string, listener: () => void): () => void
  }
}

function createSettingsPort(form: ConfigFormPort): SettingsPort {
  let cache: { source: unknown; value: SettingsSnapshot } | null = null
  const read = (): SettingsSnapshot => {
    const source = form.getSnapshot()
    if (cache !== null && cache.source === source) return cache.value
    const value = (source.value ?? {}) as {
      enabled?: unknown
      density?: unknown
      features?: Record<string, unknown>
      accent?: unknown
      radius?: unknown
      font?: unknown
    }
    const next: SettingsSnapshot = {
      enabled: value.enabled !== false,
      density: value.density === 'compact' ? 'compact' : 'comfortable',
      features: Object.fromEntries(FEATURE_TOGGLES.map(toggle => [toggle.id, value.features?.[toggle.id] !== false])),
      accent: typeof value.accent === 'string' && /^#[0-9a-f]{6}$/i.test(value.accent)
        ? value.accent : DEFAULT_APPEARANCE.accent,
      radius: typeof value.radius === 'number' && Number.isFinite(value.radius)
        ? Math.max(0, Math.min(16, value.radius)) : DEFAULT_APPEARANCE.radius,
      font: typeof value.font === 'string' ? value.font.slice(0, 64) : DEFAULT_APPEARANCE.font,
    }
    cache = { source, value: next }
    return next
  }
  return {
    getSnapshot: read,
    subscribe: listener => form.subscribe(listener),
    write(patch) {
      if (patch.enabled !== undefined) void form.set('enabled', patch.enabled)
      if (patch.density !== undefined) void form.set('density', patch.density)
      if (patch.features !== undefined) void form.set('features', patch.features)
      if (patch.accent !== undefined) void form.set('accent', patch.accent)
      if (patch.radius !== undefined) void form.set('radius', patch.radius)
      if (patch.font !== undefined) void form.set('font', patch.font)
    },
  }
}

function createSearchPort(
  sessions: ListStore<SessionList>,
  workspaces: ListStore<WorkspaceList>,
  context: RuntimeHostContext,
): SearchPort {
  let cache: { sessions: SessionList; workspaces: WorkspaceList; value: SearchSnapshot } | null = null
  const read = (): SearchSnapshot => {
    const sessionList = sessions.getSnapshot()
    const workspaceList = workspaces.getSnapshot()
    if (cache !== null && cache.sessions === sessionList && cache.workspaces === workspaceList) return cache.value
    const sessionsItems: SearchItem[] = []
    for (const id of sessionList.ids) {
      const row = sessionList.byId[id]
      if (row === undefined || row.blank === true || row.origin === 'subagent') continue
      const title = row.displayTitle ?? row.title ?? id
      sessionsItems.push(row.running === true
        ? { id, kind: 'session', title, subtitle: 'Running' }
        : { id, kind: 'session', title })
    }
    const projects: SearchItem[] = workspaceList.items.map(item => ({
      id: item.workspaceId,
      kind: 'project',
      title: item.title,
      subtitle: item.path,
    }))
    const all = [...sessionsItems, ...projects]
    const recent = [...sessionsItems]
      .sort((left, right) => {
        const a = sessionList.byId[left.id]?.updatedAt ?? 0
        const b = sessionList.byId[right.id]?.updatedAt ?? 0
        return b - a
      })
      .slice(0, 8)
    const value: SearchSnapshot = { recent, items: all }
    cache = { sessions: sessionList, workspaces: workspaceList, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe(listener) {
      const offSessions = sessions.subscribe(listener)
      const offWorkspaces = workspaces.subscribe(listener)
      return () => {
        offWorkspaces()
        offSessions()
      }
    },
    open(item) {
      context.layout?.beginNavigation?.()
      if (item.kind === 'session') context.uiWorkspace?.openSession?.(item.id)
      else if (item.kind === 'project') context.uiWorkspace?.openWorkspace?.(item.id)
      else context.layout?.selectPanel?.('schedules')
    },
  }
}


function createSidebarGroupsPort(
  sessions: ListStore<SessionList>,
  workspaces: ListStore<WorkspaceList>,
  context: RuntimeHostContext,
): SidebarGroupsPort {
  let cache: {
    sessions: SessionList
    workspaces: WorkspaceList
    statuses: ReadonlyMap<string, SessionStatus> | undefined
    value: SidebarGroupsSnapshot
  } | null = null
  const statuses = context.uiSession?.sessionStatus
  const read = (): SidebarGroupsSnapshot => {
    const sessionList = sessions.getSnapshot()
    const workspaceList = workspaces.getSnapshot()
    const statusMap = statuses?.getSnapshot()
    if (cache !== null
      && cache.sessions === sessionList
      && cache.workspaces === workspaceList
      && cache.statuses === statusMap) return cache.value
    const pinned = new Set(workspaceList.pinnedSessionIds ?? [])
    const owner = new Map<string, string>()
    for (const item of workspaceList.items) for (const id of item.sessionIds) owner.set(id, item.workspaceId)
    const groups = []
    for (const id of sessionList.ids) {
      const row = sessionList.byId[id]
      if (row === undefined || row.blank === true || row.origin === 'subagent') continue
      const status = statusMap?.get(id)
      const group: SessionGroup = status?.pendingInteraction !== undefined
        ? 'input'
        : (status?.running ?? row.running) === true ? 'working' : 'ended'
      const workspaceId = owner.get(id)
      groups.push(workspaceId === undefined
        ? { id, status: group, pinned: pinned.has(id) }
        : { id, status: group, pinned: pinned.has(id), workspaceId })
    }
    const value: SidebarGroupsSnapshot = {
      sessions: groups,
      currentId: context.uiSession?.currentSessionId ?? null,
    }
    cache = { sessions: sessionList, workspaces: workspaceList, statuses: statusMap, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe(listener) {
      const offSessions = sessions.subscribe(listener)
      const offWorkspaces = workspaces.subscribe(listener)
      const offStatuses = statuses?.subscribe(listener)
      return () => {
        offStatuses?.()
        offWorkspaces()
        offSessions()
      }
    },
  }
}

function createSidebarGroupsSurface(document: Document): SidebarGroupsSurfacePort {
  const root = document.querySelector<HTMLElement>('[data-slot="sidebar"]')
  const view = document.defaultView
  const listeners = new Set<() => void>()
  let observer: MutationObserver | null = null
  const ensureObserver = () => {
    if (observer !== null || root === null || view === null) return
    observer = new view.MutationObserver(() => {
      for (const listener of listeners) listener()
    })
    observer.observe(root, { childList: true, subtree: true })
  }
  return {
    list() {
      if (root === null) return null
      const row = root.querySelector<HTMLElement>('[data-row-key^="session:"]')
      return row?.parentElement ?? null
    },
    subscribe(listener) {
      ensureObserver()
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) {
          observer?.disconnect()
          observer = null
        }
      }
    },
  }
}


const HIDDEN_PANELS_KEY = 'dsh-deepclaude.sidebar-hidden'

function readHiddenPanels(document: Document): ReadonlySet<string> {
  try {
    const value: unknown = JSON.parse(document.defaultView?.localStorage.getItem(HIDDEN_PANELS_KEY) ?? '[]')
    return new Set(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [])
  } catch {
    return new Set()
  }
}

function writeHiddenPanels(document: Document, hidden: ReadonlySet<string>) {
  try {
    const storage = document.defaultView?.localStorage
    if (storage === null || storage === undefined) return
    if (hidden.size === 0) storage.removeItem(HIDDEN_PANELS_KEY)
    else storage.setItem(HIDDEN_PANELS_KEY, JSON.stringify([...hidden]))
  } catch {
    // Storage is a preference enhancement; the mounted column still follows the set.
  }
}

function panelRows(document: Document): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="sidebar"] button, [data-slot="sidebar"] a')]
}

function rowForLabel(document: Document, label: string): HTMLElement | null {
  return panelRows(document).find(row => (row.textContent ?? '').trim() === label)
    ?? panelRows(document).find(row => (row.textContent ?? '').includes(label))
    ?? null
}

function createSidebarPanelsPort(context: RuntimeHostContext, document: Document): SidebarPanelsPort | null {
  const slots = context.slots
  if (slots === undefined) return null
  const readPanels = (): SidebarPanel[] => slots.entriesOfSlot('sidebar.panellist').flatMap(entry => {
    const options = entry.options
    if (typeof options.id !== 'string') return []
    const label = typeof options.label === 'function' ? options.label() : options.label
    return [{ id: options.id, label: label ?? options.id }]
  })
  let hidden = readHiddenPanels(document)
  let snapshot: SidebarPanelsSnapshot = { panels: readPanels(), hidden }
  const listeners = new Set<() => void>()
  const notify = () => {
    for (const listener of listeners) listener()
  }
  const refresh = () => {
    snapshot = { panels: readPanels(), hidden }
    notify()
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size > 1) return () => { listeners.delete(listener) }
      const offSlots = slots.subscribe('sidebar.panellist', refresh)
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) offSlots()
      }
    },
    setHidden(id, hide) {
      if (hidden.has(id) === hide) return
      const next = new Set(hidden)
      if (hide) next.add(id)
      else next.delete(id)
      hidden = next
      snapshot = { panels: snapshot.panels, hidden }
      writeHiddenPanels(document, hidden)
      notify()
    },
  }
}

function createSidebarPanelsSurface(document: Document): SidebarPanelsSurfacePort {
  return {
    mountEntry(open) {
      const sidebar = document.querySelector<HTMLElement>('[data-slot="sidebar"]')
      if (sidebar === null) return () => {}
      const button = document.createElement('button')
      button.type = 'button'
      button.setAttribute('data-dsc-edit-sidebar', 'true')
      button.textContent = 'Edit sidebar'
      button.addEventListener('click', open)
      sidebar.append(button)
      return () => button.remove()
    },
    applyHidden(hidden, panels) {
      const rows = panelRows(document)
      for (const row of rows) row.removeAttribute('data-dsc-panel-hidden')
      for (const panel of panels) {
        if (!hidden.has(panel.id)) continue
        const row = rowForLabel(document, panel.label)
        row?.setAttribute('data-dsc-panel-hidden', 'true')
      }
    },
    glyph(panel) {
      const row = rowForLabel(document, panel.label)
      return row?.querySelector('svg, img') ?? null
    },
  }
}


function readHeaderSnapshot(document: Document): HeaderSnapshot {
  const body = document.body
  return {
    build: body?.getAttribute('data-dsc-host-build') ?? 'pending',
    support: body?.getAttribute('data-dsc-host-support') ?? 'unknown',
    platform: document.documentElement.dataset.platform ?? 'web',
  }
}

function createConversationHeaderPort(document: Document): ConversationHeaderPort {
  let snapshot = readHeaderSnapshot(document)
  const listeners = new Set<() => void>()
  let observer: MutationObserver | null = null
  const view = document.defaultView
  const refresh = () => {
    const next = readHeaderSnapshot(document)
    if (next.build === snapshot.build && next.support === snapshot.support && next.platform === snapshot.platform) return
    snapshot = next
    for (const listener of listeners) listener()
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1 && view !== null) {
        observer = new view.MutationObserver(refresh)
        observer.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['data-platform', 'data-dsc-host-build', 'data-dsc-host-support'],
        })
        observer.observe(document.body, {
          attributes: true,
          attributeFilter: ['data-dsc-host-build', 'data-dsc-host-support'],
        })
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) {
          observer?.disconnect()
          observer = null
        }
      }
    },
  }
}

function createConversationHeaderSurface(document: Document): ConversationHeaderSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector<HTMLElement>('[data-slot="conversation.session.header.utilities"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.header"]')
      if (host === null) return () => {}
      host.append(element)
      return () => element.remove()
    },
  }
}


function createConversationProcessSurface(document: Document): ConversationProcessSurfacePort {
  const root = document.querySelector<HTMLElement>('[data-slot="main.conversation"]') ?? document.body
  const view = document.defaultView
  const listeners = new Set<() => void>()
  let observer: MutationObserver | null = null
  return {
    groups() {
      return [...root.querySelectorAll<HTMLElement>('[data-turn-process], [data-step-process]')]
    },
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1 && view !== null) {
        observer = new view.MutationObserver(() => {
          for (const item of listeners) item()
        })
        observer.observe(root, { childList: true, subtree: true })
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) {
          observer?.disconnect()
          observer = null
        }
      }
    },
  }
}


function createConversationNoticesSurface(document: Document): ConversationNoticesSurfacePort {
  const root = document.querySelector<HTMLElement>('[data-slot="main.conversation"]') ?? document.body
  const view = document.defaultView
  const listeners = new Set<() => void>()
  let observer: MutationObserver | null = null
  return {
    toolCalls() {
      return [...root.querySelectorAll<HTMLElement>('[data-chat-flow-kind="tool-call"], [data-chat-call-id]')]
    },
    notices() {
      return [...root.querySelectorAll<HTMLElement>('[data-plan-notice], [data-plan], [data-task-notice]')]
    },
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1 && view !== null) {
        observer = new view.MutationObserver(() => {
          for (const item of listeners) item()
        })
        observer.observe(root, { childList: true, subtree: true })
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) {
          observer?.disconnect()
          observer = null
        }
      }
    },
  }
}

function createConversationScrollSurface(document: Document): ConversationScrollSurfacePort {
  const root = document.querySelector<HTMLElement>('[data-slot="main.conversation"]') ?? document.body
  const view = document.defaultView
  const listeners = new Set<() => void>()
  let observer: MutationObserver | null = null
  return {
    scrollers() {
      return [...root.querySelectorAll<HTMLElement>('[data-conversation-scroll]')]
    },
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1 && view !== null) {
        observer = new view.MutationObserver(() => {
          for (const item of listeners) item()
        })
        observer.observe(root, { childList: true, subtree: true })
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) {
          observer?.disconnect()
          observer = null
        }
      }
    },
  }
}


function createComposerModelPort(context: RuntimeHostContext): ComposerModelPort | null {
  const sessionId = context.uiSession?.currentSessionId
  const directories = context.modelDirectories
  if (sessionId === undefined || sessionId === null || directories === undefined) return null
  const directory = directories.directoryFor(sessionId)
  let cache: { source: unknown; value: ModelSnapshot } | null = null
  const read = (): ModelSnapshot => {
    const source = directory.store.getSnapshot()
    if (cache !== null && cache.source === source) return cache.value
    const providers = (source.groups ?? []).map(group => ({
      id: group.id,
      name: group.name ?? group.id,
      models: group.models.map(model => ({ id: model.id, provider: group.id, name: model.name ?? model.id })),
    }))
    const current = source.current
    const selected: ModelEntry | null = current === null || current === undefined
      ? null
      : providers.flatMap(provider => provider.models)
        .find(model => model.provider === current.provider && model.id === current.model) ?? null
    const value: ModelSnapshot = { providers, selected }
    cache = { source, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe: listener => directory.store.subscribe(listener),
    select(model) {
      void directory.select({ provider: model.provider, model: model.id })
    },
    ...(directory.load === undefined ? {} : { load: () => { void directory.load?.() } }),
  }
}

function createComposerModelSurface(document: Document): ComposerModelSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector<HTMLElement>('[data-slot="conversation.input.model"]')
      if (host === null) return () => {}
      const previous = [...host.children].map(child => ({
        child: child as HTMLElement,
        hidden: (child as HTMLElement).hidden,
      }))
      for (const entry of previous) entry.child.hidden = true
      host.append(element)
      return () => {
        element.remove()
        for (const entry of previous) entry.child.hidden = entry.hidden
      }
    },
  }
}


function createComposerEffortPort(context: RuntimeHostContext): ComposerEffortPort | null {
  const sessionId = context.uiSession?.currentSessionId
  const directories = context.modelDirectories
  if (sessionId === undefined || sessionId === null || directories === undefined) return null
  const directory = directories.directoryFor(sessionId)
  let cache: { source: unknown; value: EffortSnapshot } | null = null
  const read = (): EffortSnapshot => {
    const source = directory.store.getSnapshot()
    if (cache !== null && cache.source === source) return cache.value
    const current = source.current
    const model = current === null || current === undefined
      ? undefined
      : (source.groups ?? []).find(group => group.id === current.provider)
        ?.models.find(entry => entry.id === current.model)
    const options: EffortOption[] = (model?.reasoning?.efforts ?? []).map(effort => ({
      id: effort.id,
      name: effort.name,
    }))
    const selected = current === null || current === undefined
      ? undefined
      : (source as { readonly currentReasoningEffort?: string }).currentReasoningEffort
        ?? model?.reasoning?.defaultEffort
    const value: EffortSnapshot = { options, selected }
    cache = { source, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe: listener => directory.store.subscribe(listener),
    select(effort) {
      const state = directory.store.getSnapshot()
      const current = state.current
      if (current === null || current === undefined) return
      void directory.select({
        provider: current.provider,
        model: current.model,
        ...(effort === undefined ? {} : { reasoningEffort: effort }),
      })
    },
    ...(directory.load === undefined ? {} : { load: () => { void directory.load?.() } }),
  }
}

function createComposerEffortSurface(document: Document): ComposerEffortSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector<HTMLElement>('[data-slot="conversation.input.effort"]')
      if (host === null) return () => {}
      const previous = [...host.children].map(child => ({
        child: child as HTMLElement,
        hidden: (child as HTMLElement).hidden,
      }))
      for (const entry of previous) entry.child.hidden = true
      host.append(element)
      return () => {
        element.remove()
        for (const entry of previous) entry.child.hidden = entry.hidden
      }
    },
  }
}


function createComposerPermissionPort(context: RuntimeHostContext): ComposerPermissionPort | null {
  const presets = context.permissionPresets
  if (presets === undefined || presets.select === undefined) return null
  let cache: { source: unknown; value: PermissionSnapshot } | null = null
  const read = (): PermissionSnapshot => {
    const source = presets.getSnapshot()
    if (cache !== null && cache.source === source) return cache.value
    const options: PermissionOption[] = (source.options ?? []).map(option => ({
      id: option.id,
      label: option.label ?? option.id,
      risk: option.risk ?? 'medium',
      ...(option.description === undefined ? {} : { description: option.description }),
    }))
    const selected = options.find(option => option.id === source.selected) ?? null
    const value: PermissionSnapshot = { options, selected }
    cache = { source, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe: listener => presets.subscribe(listener),
    select(option) {
      void presets.select?.(option.id)
    },
  }
}

function createComposerPermissionSurface(document: Document): ComposerPermissionSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector<HTMLElement>('[data-slot="conversation.input.permission"]')
      if (host === null) return () => {}
      const previous = [...host.children].map(child => ({
        child: child as HTMLElement,
        hidden: (child as HTMLElement).hidden,
      }))
      for (const entry of previous) entry.child.hidden = true
      host.append(element)
      return () => {
        element.remove()
        for (const entry of previous) entry.child.hidden = entry.hidden
      }
    },
  }
}


function createComposerContextPort(context: RuntimeHostContext): ComposerContextPort | null {
  const sessionId = context.uiSession?.currentSessionId
  const sessions = context.sessions?.list
  if (sessionId === undefined || sessionId === null || sessions === undefined) return null
  let cache: { source: unknown; value: ContextRingSnapshot | null } | null = null
  const read = (): ContextRingSnapshot | null => {
    const source = sessions.getSnapshot()
    if (cache !== null && cache.source === source) return cache.value
    const pressure = source.projectionsBySession?.[sessionId]?.values?.contextPressure
    const window = pressure?.contextWindow
    const value = window === undefined || window <= 0
      ? null
      : { used: Math.max(0, pressure?.pressureTokens ?? 0), window }
    cache = { source, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe: listener => sessions.subscribe(listener),
  }
}

function createComposerContextSurface(document: Document): ComposerContextSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector<HTMLElement>('[data-slot="conversation.input.context"]')
      if (host === null) return () => {}
      const previous = [...host.children].map(child => ({
        child: child as HTMLElement,
        hidden: (child as HTMLElement).hidden,
      }))
      for (const entry of previous) entry.child.hidden = true
      host.append(element)
      return () => {
        element.remove()
        for (const entry of previous) entry.child.hidden = entry.hidden
      }
    },
  }
}


function createComposerHostSurfaces(document: Document): ComposerHostSurfacesPort {
  const root = document.querySelector<HTMLElement>('[data-slot="main.conversation"]') ?? document.body
  const view = document.defaultView
  const listeners = new Set<() => void>()
  let observer: MutationObserver | null = null
  return {
    attachments() {
      return [...root.querySelectorAll<HTMLElement>('[data-slot="conversation.input.attachments"], [data-composer-attachment]')]
    },
    questionCards() {
      return [...root.querySelectorAll<HTMLElement>('[data-question-key]')]
    },
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1 && view !== null) {
        observer = new view.MutationObserver(() => {
          for (const item of listeners) item()
        })
        observer.observe(root, { childList: true, subtree: true })
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) {
          observer?.disconnect()
          observer = null
        }
      }
    },
  }
}


function createRightSidebarStatusPort(context: RuntimeHostContext): RightSidebarStatusPort {
  const sidebar = context.sidebarRight
  const tabs = context.sidebarRightTabs
  const available = typeof sidebar?.openTab === 'function'
  return {
    getSnapshot: () => ({
      available,
      tabs: available && typeof tabs?.get === 'function'
        ? ['files', 'terminal', 'browser', 'dsh-context'].filter(kind => tabs.get?.(kind) !== undefined)
        : [],
    }),
  }
}

function createBottomWorkbenchPort(context: RuntimeHostContext): BottomWorkbenchPort {
  const service = (context.betterSidebar
    ?? (typeof context.get === 'function' ? context.get('betterSidebar') : undefined)) as
    | { readonly version?: string; readonly features?: readonly string[] }
    | undefined
  const available = service !== undefined && service !== null
  const features = Array.isArray(service?.features)
    ? service.features.filter((item): item is string => typeof item === 'string')
    : []
  return { getSnapshot: () => ({ available, features }) }
}

function createBrowserEntryPort(context: RuntimeHostContext): BrowserEntryPort {
  const tabs = context.sidebarRightTabs
  const sidebar = context.sidebarRight
  const available = typeof tabs?.get === 'function'
    && tabs.get('browser') !== undefined
    && typeof sidebar?.openTab === 'function'
  return {
    available,
    open() {
      if (available) sidebar?.openTab?.('browser')
    },
  }
}

function createSearchSurface(document: Document): SearchSurfacePort {
  return {
    mountEntry(open) {
      const sidebar = document.querySelector<HTMLElement>('[data-slot="sidebar"]')
      if (sidebar === null) return () => {}
      const button = document.createElement('button')
      button.type = 'button'
      button.setAttribute('data-dsc-search-entry', 'true')
      button.setAttribute('aria-haspopup', 'dialog')
      button.textContent = 'Search'
      button.addEventListener('click', open)
      sidebar.prepend(button)
      return () => button.remove()
    },
  }
}

function createSettingsSurface(document: Document): SettingsSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector<HTMLElement>('[data-slot="settings.section"]')
        ?? document.querySelector<HTMLElement>('[data-slot="settings"]')
      if (host === null) return () => {}
      host.append(element)
      return () => element.remove()
    },
  }
}

/**
 * Build the optional host ports from the running DSH context. A missing
 * service means the matching feature simply does not mount; the stock host
 * surface remains in charge.
 */
export function createHostServices(context: RuntimeHostContext, document: Document): HostServices {
  const services: {
    settings?: SettingsPort
    settingsSurface?: SettingsSurfacePort
    search?: SearchPort
    searchSurface?: SearchSurfacePort
    sidebarGroups?: SidebarGroupsPort
    sidebarGroupsSurface?: SidebarGroupsSurfacePort
    sidebarPanels?: SidebarPanelsPort
    sidebarPanelsSurface?: SidebarPanelsSurfacePort
    conversationHeader?: ConversationHeaderPort
    conversationHeaderSurface?: ConversationHeaderSurfacePort
    conversationProcess?: ConversationProcessSurfacePort
    conversationNotices?: ConversationNoticesSurfacePort
    conversationScroll?: ConversationScrollSurfacePort
    composerModel?: ComposerModelPort
    composerModelSurface?: ComposerModelSurfacePort
    composerEffort?: ComposerEffortPort
    composerEffortSurface?: ComposerEffortSurfacePort
    composerPermission?: ComposerPermissionPort
    composerPermissionSurface?: ComposerPermissionSurfacePort
    composerContext?: ComposerContextPort
    composerContextSurface?: ComposerContextSurfacePort
    composerHostSurfaces?: ComposerHostSurfacesPort
    rightSidebarStatus?: RightSidebarStatusPort
    bottomWorkbench?: BottomWorkbenchPort
    browserEntry?: BrowserEntryPort
  } = {}

  try {
    const form = context.configForms?.get(SETTINGS_ENTRY)
    if (form !== undefined) {
      services.settings = createSettingsPort(form)
      services.settingsSurface = createSettingsSurface(document)
    }
  } catch {
    // A missing settings transport is a normal degraded host.
  }

  try {
    const sessions = context.sessions?.list
    const workspaces = context.workspaces?.list
    if (sessions !== undefined && workspaces !== undefined) {
      services.search = createSearchPort(sessions, workspaces, context)
      services.searchSurface = createSearchSurface(document)
      services.sidebarGroups = createSidebarGroupsPort(sessions, workspaces, context)
      services.sidebarGroupsSurface = createSidebarGroupsSurface(document)
    }
  } catch {
    // A missing session/workspace catalog is a normal degraded host.
  }

  if (document.querySelector('[data-slot="conversation.session.header.utilities"], [data-slot="conversation.header"]') !== null) {
    services.conversationHeader = createConversationHeaderPort(document)
    services.conversationHeaderSurface = createConversationHeaderSurface(document)
  }
  services.conversationProcess = createConversationProcessSurface(document)
  services.conversationNotices = createConversationNoticesSurface(document)
  services.conversationScroll = createConversationScrollSurface(document)
  const composerModel = createComposerModelPort(context)
  if (composerModel !== null && document.querySelector('[data-slot="conversation.input.model"]') !== null) {
    services.composerModel = composerModel
    services.composerModelSurface = createComposerModelSurface(document)
  }
  const composerEffort = createComposerEffortPort(context)
  if (composerEffort !== null && document.querySelector('[data-slot="conversation.input.effort"]') !== null) {
    services.composerEffort = composerEffort
    services.composerEffortSurface = createComposerEffortSurface(document)
  }
  const composerPermission = createComposerPermissionPort(context)
  if (composerPermission !== null && document.querySelector('[data-slot="conversation.input.permission"]') !== null) {
    services.composerPermission = composerPermission
    services.composerPermissionSurface = createComposerPermissionSurface(document)
  }
  const composerContext = createComposerContextPort(context)
  if (composerContext !== null && composerContext.getSnapshot() !== null && document.querySelector('[data-slot="conversation.input.context"]') !== null) {
    services.composerContext = composerContext
    services.composerContextSurface = createComposerContextSurface(document)
  }
  services.composerHostSurfaces = createComposerHostSurfaces(document)
  services.rightSidebarStatus = createRightSidebarStatusPort(context)
  services.bottomWorkbench = createBottomWorkbenchPort(context)
  services.browserEntry = createBrowserEntryPort(context)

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
