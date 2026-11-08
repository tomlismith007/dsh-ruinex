import type { HostServices } from '../contracts/host.ts'
import type { SearchItem, SearchPort, SearchSnapshot, SearchSurfacePort } from '../contracts/search.ts'
import type {
  SettingsLauncherPort, SettingsPort, SettingsSectionPort, SettingsSnapshot, SettingsSurfacePort,
} from '../contracts/settings.ts'
import { DEFAULT_APPEARANCE, DEFAULT_FEATURE_FLAGS, FEATURE_TOGGLES } from '../contracts/settings.ts'
import { persistMount } from '../core/persistent.ts'
import { themeLanguageOf } from '../core/locale.ts'
import type {
  SessionGroup, SidebarFooterActionProps, SidebarFooterActionsPort,
  SidebarGroupsPort, SidebarGroupsSnapshot, SidebarGroupsSurfacePort,
} from '../contracts/sidebar.ts'
import type {
  SidebarActionProps, SidebarActionsPort, SidebarPanel, SidebarPanelsPort, SidebarPanelsSnapshot, SidebarPanelsSurfacePort,
} from '../contracts/sidebar-panels.ts'
import type {
  ConversationHeaderPort, ConversationHeaderSurfacePort, HeaderSnapshot,
} from '../contracts/conversation-header.ts'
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
import type { RightPanelRect, SidebarRightPort, SidebarTabRecord } from '../contracts/right-panel.ts'
import type { BottomWorkbenchPort } from '../contracts/bottom-workbench.ts'
import type { BrowserEntryPort } from '../contracts/browser-entry.ts'
import type { FileActionOutcome, FileActionsPort } from '../contracts/file-actions.ts'
import type { MascotSignalsPort } from '../contracts/mascot.ts'
import { createMascotSignals } from './mascot-signals.ts'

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
  /** The host's active session id; changes when the reader switches sessions. */
  readonly current?: string | null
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

/** The live event feed a session binding exposes; only `subscribe` is used. */
interface SessionBindingLike {
  readonly eventSource?: ListStore<unknown>
}

/** The chat target a conversation binding exposes; read-only structural view. */
interface ChatTargetLike {
  getSnapshot(): unknown
  subscribe(listener: () => void): () => void
}

/** One entry of the host's open-tab list; every field is read defensively. */
interface RawSidebarTab {
  readonly sessionId?: string
  readonly tabId?: string
  readonly kind?: string
  readonly contentId?: string
}

/** The host's right-sidebar controller; only `openTab` is guaranteed. */
interface RawSidebarRight {
  openTab?(kind: string, options?: unknown): void
  readonly openTabs?: ListStore<readonly RawSidebarTab[]>
  focus?(tabId: string): void
  close?(tabId: string): void
  toggleExpanded?(): void
  isExpanded?(): boolean
  float?(tabId: string, rect?: unknown): void
  dock?(paneId: string): void
}

/** The two `remote.session` calls `dsh-client-ui-open-in-app` drives. */
interface RemoteWorkspacePaths {
  openWorkspacePath(request: {
    readonly path: string
    readonly action?: 'reveal'
  }): Promise<{ readonly ok?: boolean } | undefined>
  canOpenWorkspacePath?(): Promise<{ readonly ok?: boolean; readonly value?: boolean } | undefined>
}

/** The subset of the DSH/Cordis context the theme's host adapter reads. */
export interface RuntimeHostContext {
  readonly configForms?: { get(id: string): ConfigFormPort | undefined }
  readonly sessions?: {
    readonly list?: ListStore<SessionList>
    binding?(id: string): SessionBindingLike | null
  }
  readonly uiConversation?: {
    binding(id: string): {
      target(name: string): ChatTargetLike | null
    } | null
  }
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
  readonly remote?: { readonly session?: RemoteWorkspacePaths }
  readonly sidebarRight?: RawSidebarRight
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
        readonly current?: {
          readonly provider: string
          readonly model: string
          readonly reasoningEffort?: string
        } | null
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
    entries?(key: string): readonly {
      readonly options: {
        readonly id?: string
        readonly order?: number
      }
      /** Owners may attach a shared store; the settings shell publishes its dialog. */
      readonly store?: SettingsShellStoreDecl
    }[]
    subscribe(key: string, listener: () => void): () => void
    inject?(name: string, register: () => unknown): unknown
    register?(options: Record<string, unknown>, component: unknown): unknown
  }
}

/** Structural view of the settings shell store `ui-settings-general` owns. */
interface SettingsShellInstance {
  readonly actions?: { open?: () => void }
}
interface SettingsShellHandle {
  create?(scopeKey?: string): SettingsShellInstance
}
type SettingsShellStoreDecl = SettingsShellHandle | (() => SettingsShellHandle)

/** Read a Cordis service without requiring it in the client fiber's inject list. */
type ServiceName = Exclude<keyof RuntimeHostContext, 'get'>
function service<K extends ServiceName>(context: RuntimeHostContext, name: K): RuntimeHostContext[K] | undefined {
  try {
    const get = context.get
    if (typeof get === 'function') {
      const value = get(name)
      if (value !== undefined) return value as RuntimeHostContext[K]
    }
    return context[name]
  } catch {
    return undefined
  }
}

function normalizeSettings(source: unknown): SettingsSnapshot {
  const value = (source ?? {}) as {
    enabled?: unknown
    density?: unknown
    features?: Record<string, unknown>
    accent?: unknown
    radius?: unknown
    font?: unknown
  }
  return {
    enabled: value.enabled !== false,
    density: value.density === 'compact' ? 'compact' : 'comfortable',
    features: Object.fromEntries(FEATURE_TOGGLES.map(toggle => [toggle.id, value.features?.[toggle.id] === undefined ? DEFAULT_FEATURE_FLAGS[toggle.id] : value.features[toggle.id] !== false])),
    accent: typeof value.accent === 'string' && /^#[0-9a-f]{6}$/i.test(value.accent)
      ? value.accent : DEFAULT_APPEARANCE.accent,
    radius: typeof value.radius === 'number' && Number.isFinite(value.radius)
      ? Math.max(0, Math.min(16, value.radius)) : DEFAULT_APPEARANCE.radius,
    font: typeof value.font === 'string' ? value.font.slice(0, 64) : DEFAULT_APPEARANCE.font,
  }
}

function sameSettings(left: SettingsSnapshot, right: SettingsSnapshot): boolean {
  return left.enabled === right.enabled
    && left.density === right.density
    && left.accent === right.accent
    && left.radius === right.radius
    && left.font === right.font
    && FEATURE_TOGGLES.every(toggle => left.features[toggle.id] === right.features[toggle.id])
}

function createSettingsPort(form: ConfigFormPort): SettingsPort {
  let current = normalizeSettings(form.getSnapshot().value)
  const listeners = new Set<() => void>()
  let applying = 0
  let reported = false

  const notify = () => {
    for (const listener of listeners) listener()
  }
  const report = (failure: unknown) => {
    if (reported) return
    reported = true
    console.error('dsh-deepclaude: settings write failed', failure)
  }
  const commit = (next: SettingsSnapshot) => {
    if (sameSettings(current, next)) return
    current = next
    notify()
  }
  const syncFromForm = () => {
    if (applying > 0) return
    commit(normalizeSettings(form.getSnapshot().value))
  }
  form.subscribe(syncFromForm)

  return {
    getSnapshot: () => current,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    write(patch) {
      const next: SettingsSnapshot = {
        ...current,
        ...patch,
        features: patch.features === undefined ? current.features : { ...current.features, ...patch.features },
      }
      const fields: [string, unknown][] = []
      if (patch.enabled !== undefined) fields.push(['enabled', patch.enabled])
      if (patch.density !== undefined) fields.push(['density', patch.density])
      if (patch.features !== undefined) fields.push(['features', patch.features])
      if (patch.accent !== undefined) fields.push(['accent', patch.accent])
      if (patch.radius !== undefined) fields.push(['radius', patch.radius])
      if (patch.font !== undefined) fields.push(['font', patch.font])

      const pending: Promise<unknown>[] = []
      let failed = false
      let failure: unknown = new Error('the host settings form rejected a field')
      applying += 1
      try {
        for (const [field, value] of fields) {
          let result: unknown
          try {
            result = form.set(field, value)
          } catch (error) {
            failed = true
            failure = error
            break
          }
          if (result === false) {
            failed = true
            break
          }
          if (result !== null && typeof result === 'object' && 'then' in result) {
            pending.push(Promise.resolve(result as PromiseLike<unknown>).then(resolved => {
              if (resolved === false) throw failure
              return resolved
            }))
          }
        }
      } finally {
        applying -= 1
      }

      if (failed) {
        report(failure)
        return
      }
      if (pending.length === 0) {
        commit(next)
        return
      }
      applying += 1
      void Promise.all(pending).then(
        () => {
          applying -= 1
          commit(next)
        },
        error => {
          applying -= 1
          report(error)
        },
      )
    },
  }
}

function createSearchPort(context: RuntimeHostContext, document: Document): SearchPort {
  const empty: SearchSnapshot = { recent: [], items: [] }
  let cache: { sessions: SessionList; workspaces: WorkspaceList; value: SearchSnapshot } | null = null
  const read = (): SearchSnapshot => {
    const sessions = service(context, 'sessions')?.list
    const workspaces = service(context, 'workspaces')?.list
    if (sessions === undefined || workspaces === undefined) return empty
    const sessionList = sessions.getSnapshot()
    const workspaceList = workspaces.getSnapshot()
    if (cache !== null && cache.sessions === sessionList && cache.workspaces === workspaceList) return cache.value
    const sessionsItems: SearchItem[] = []
    for (const id of sessionList.ids) {
      const row = sessionList.byId[id]
      if (row === undefined || row.blank === true || row.origin === 'subagent') continue
      const title = row.displayTitle ?? row.title ?? id
      sessionsItems.push(row.running === true
        ? { id, kind: 'session', title, subtitle: themeLanguageOf(document) === 'zh' ? '运行中' : 'Running' }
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
      const sessions = service(context, 'sessions')?.list
      const workspaces = service(context, 'workspaces')?.list
      const offSessions = sessions?.subscribe(listener)
      const offWorkspaces = workspaces?.subscribe(listener)
      return () => {
        offWorkspaces?.()
        offSessions?.()
      }
    },
    open(item) {
      service(context, 'layout')?.beginNavigation?.()
      if (item.kind === 'session') service(context, 'uiWorkspace')?.openSession?.(item.id)
      else if (item.kind === 'project') service(context, 'uiWorkspace')?.openWorkspace?.(item.id)
      else service(context, 'layout')?.selectPanel?.('schedules')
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
  const statuses = service(context, 'uiSession')?.sessionStatus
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
      currentId: service(context, 'uiSession')?.currentSessionId ?? null,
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

/**
 * One lazy child-list observer per surface: the first subscriber starts it and
 * the last one disconnects it. Every surface shares this so the lifecycle
 * cannot drift between them.
 */
function createLazySurfaceObserver(
  root: HTMLElement | null,
  document: Document,
): { subscribe(listener: () => void): () => void } {
  const view = document.defaultView as (Window & typeof globalThis) | null
  const listeners = new Set<() => void>()
  let observer: MutationObserver | null = null
  return {
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1 && root !== null && view !== null) {
        const next = new view.MutationObserver(() => {
          for (const item of listeners) item()
        })
        next.observe(root, { childList: true, subtree: true })
        observer = next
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

function createSidebarGroupsSurface(document: Document): SidebarGroupsSurfacePort {
  const root = document.querySelector<HTMLElement>('[data-slot="sidebar"]')
  const surface = createLazySurfaceObserver(root, document)
  return {
    list() {
      if (root === null) return null
      const row = root.querySelector<HTMLElement>('[data-row-key^="session:"]')
      return row?.parentElement ?? null
    },
    subscribe: surface.subscribe,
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
  const slots = service(context, 'slots')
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
      button.textContent = themeLanguageOf(document) === 'zh' ? '编辑侧栏' : 'Edit sidebar'
      button.addEventListener('click', open)
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="sidebar"]'), button)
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
    platform: document.documentElement.dataset.platform ?? 'unknown',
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
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="conversation.session.header.corner"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.session.header.utilities"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.header"]'), element)
    },
  }
}


function createConversationNoticesSurface(document: Document): ConversationNoticesSurfacePort {
  const root = document.querySelector<HTMLElement>('[data-slot="main.conversation"]') ?? document.body
  const surface = createLazySurfaceObserver(root, document)
  return {
    toolCalls() {
      return [...root.querySelectorAll<HTMLElement>('[data-chat-flow-kind="tool-call"], [data-chat-call-id]')]
    },
    notices() {
      return [...root.querySelectorAll<HTMLElement>('[data-plan-notice], [data-plan], [data-task-notice]')]
    },
    subscribe: surface.subscribe,
  }
}

function createConversationScrollSurface(document: Document): ConversationScrollSurfacePort {
  const root = document.querySelector<HTMLElement>('[data-slot="main.conversation"]') ?? document.body
  const surface = createLazySurfaceObserver(root, document)
  return {
    scrollers() {
      return [...root.querySelectorAll<HTMLElement>('[data-conversation-scroll]')]
    },
    subscribe: surface.subscribe,
  }
}


function activeSessionId(context: RuntimeHostContext, document: Document): string | null {
  const fromDom = document.querySelector<HTMLElement>('[data-conversation-session]')
    ?.getAttribute('data-conversation-session')
  if (fromDom !== null && fromDom !== undefined && fromDom !== '') return fromDom
  return service(context, 'uiSession')?.currentSessionId ?? null
}

function nativeModelLabel(document: Document): string | null {
  const label = document.querySelector<HTMLElement>('[data-slot="conversation.input.model.label"]')
    ?.textContent?.trim()
  if (label !== undefined && label !== '') return label
  const slot = document.querySelector<HTMLElement>('[data-slot="conversation.input.model"]')
  if (slot === null) return null
  const native = [...slot.children].find(child => !child.hasAttribute('data-dsc-model-host'))
  const text = native?.textContent?.trim()
  return text === undefined || text === '' ? null : text
}

type ModelDirectory = ReturnType<NonNullable<RuntimeHostContext['modelDirectories']>['directoryFor']>

interface DirectoryPort {
  directoryFor(): { sessionId: string; directory: ModelDirectory } | null
  subscribe(listener: () => void): () => void
  load(): void
}

/**
 * The model and Effort ports read the same per-session directory. Resolving it,
 * following the active session and loading its catalog lives here once.
 */
function createDirectoryPort(context: RuntimeHostContext, document: Document): DirectoryPort | null {
  const directories = service(context, 'modelDirectories')
  if (directories === undefined) return null
  const sessions = service(context, 'sessions')?.list
  const directoryFor = (): { sessionId: string; directory: ModelDirectory } | null => {
    const sessionId = activeSessionId(context, document)
    if (sessionId === null) return null
    try {
      return { sessionId, directory: directories.directoryFor(sessionId) }
    } catch {
      return null
    }
  }
  return {
    directoryFor,
    subscribe(listener) {
      let offDirectory: (() => void) | undefined
      let store: { getSnapshot(): unknown; subscribe(listener: () => void): () => void } | null = null
      const bind = () => {
        const next = directoryFor()?.directory.store ?? null
        if (next === store) return
        offDirectory?.()
        store = next
        offDirectory = next?.subscribe(listener)
      }
      bind()
      const offSessions = sessions?.subscribe(() => {
        bind()
        listener()
      })
      return () => {
        offSessions?.()
        offDirectory?.()
      }
    },
    load() {
      const directory = directoryFor()?.directory
      if (directory?.load !== undefined) void directory.load()
    },
  }
}

function createComposerModelPort(context: RuntimeHostContext, document: Document): ComposerModelPort | null {
  const port = createDirectoryPort(context, document)
  if (port === null) return null
  const { directoryFor } = port
  const empty: ModelSnapshot = { providers: [], selected: null }
  const selectedBySession = new Map<string, ModelEntry>()
  let cache: { sessionId: string; source: unknown; value: ModelSnapshot } | null = null
  const read = (): ModelSnapshot => {
    const active = directoryFor()
    if (active === null) return empty
    const { sessionId, directory } = active
    const source = directory.store.getSnapshot()
    if (cache !== null && cache.sessionId === sessionId && cache.source === source) return cache.value
    const providers = (source.groups ?? []).map(group => ({
      id: group.id,
      name: group.name ?? group.id,
      models: group.models.map(model => ({ id: model.id, provider: group.id, name: model.name ?? model.id })),
    }))
    const current = source.current
    const listed: ModelEntry | null = current === null || current === undefined
      ? null
      : providers.flatMap(provider => provider.models)
        .find(model => model.provider === current.provider && model.id === current.model) ?? null
    const fallbackLabel = current === null || current === undefined
      ? nativeModelLabel(document)
      : null
    const selected: ModelEntry | null = listed
      ?? (current === null || current === undefined
        ? selectedBySession.get(sessionId)
          ?? (fallbackLabel === null ? null : { id: fallbackLabel, provider: '', name: fallbackLabel })
        : {
            id: current.model,
            provider: current.provider,
            name: current.model,
          })
    if (selected !== null) selectedBySession.set(sessionId, selected)
    const value: ModelSnapshot = { providers, selected }
    cache = { sessionId, source, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe: port.subscribe,
    select(model) {
      void directoryFor()?.directory.select({ provider: model.provider, model: model.id })
    },
    load: port.load,
  }
}

function createComposerModelSurface(document: Document): ComposerModelSurfacePort {
  return {
    mount(element) {
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="conversation.input.model"]'), element, { hideNative: true })
    },
  }
}


function createComposerEffortPort(context: RuntimeHostContext, document: Document): ComposerEffortPort | null {
  const port = createDirectoryPort(context, document)
  if (port === null) return null
  const { directoryFor } = port
  const empty: EffortSnapshot = { options: [], selected: undefined }
  let cache: { source: unknown; value: EffortSnapshot } | null = null
  const read = (): EffortSnapshot => {
    const active = directoryFor()
    if (active === null) return empty
    const directory = active.directory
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
      : current.reasoningEffort ?? model?.reasoning?.defaultEffort
    const value: EffortSnapshot = { options, selected }
    cache = { source, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe: port.subscribe,
    select(effort) {
      const directory = directoryFor()?.directory
      if (directory === undefined) return
      const state = directory.store.getSnapshot()
      const current = state.current
      if (current === null || current === undefined) return
      void directory.select({
        provider: current.provider,
        model: current.model,
        ...(effort === undefined ? {} : { reasoningEffort: effort }),
      })
    },
    load: port.load,
  }
}

function createComposerEffortSurface(document: Document): ComposerEffortSurfacePort {
  return {
    mount(element) {
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="conversation.input.effort"]'), element, { hideNative: true })
    },
  }
}


function createComposerPermissionPort(context: RuntimeHostContext): ComposerPermissionPort | null {
  const presets = service(context, 'permissionPresets')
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
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="conversation.input.permission"]'), element, { hideNative: true })
    },
  }
}


function createComposerContextPort(context: RuntimeHostContext, document: Document): ComposerContextPort | null {
  const sessions = service(context, 'sessions')?.list
  if (sessions === undefined) return null
  const uiSession = service(context, 'uiSession') as
    | { currentSessionId?: string | null; subscribe?: (listener: () => void) => () => void }
    | undefined
  let cache: { sessionId: string; source: unknown; value: ContextRingSnapshot | null } | null = null
  const read = (): ContextRingSnapshot | null => {
    const source = sessions.getSnapshot()
    /* The DOM attribute wins, then uiSession, then the list's own current id.
       The list snapshot is also the subscription, so a switch that changes
       either id invalidates the cache. */
    const sessionId = activeSessionId(context, document) ?? source.current ?? null
    if (sessionId === null) return null
    if (cache !== null && cache.sessionId === sessionId && cache.source === source) return cache.value
    const pressure = source.projectionsBySession?.[sessionId]?.values?.contextPressure
    const window = pressure?.contextWindow
    const value = window === undefined || window <= 0
      ? null
      : { used: Math.max(0, pressure?.pressureTokens ?? 0), window }
    cache = { sessionId, source, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe(listener) {
      const offSessions = sessions.subscribe(listener)
      const offSession = uiSession?.subscribe?.(listener)
      return () => {
        offSession?.()
        offSessions()
      }
    },
  }
}

function createComposerContextSurface(document: Document): ComposerContextSurfacePort {
  return {
    mount(element) {
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="conversation.input.context"]'), element, { hideNative: true })
    },
  }
}


function createComposerHostSurfaces(document: Document): ComposerHostSurfacesPort {
  const root = document.querySelector<HTMLElement>('[data-slot="main.conversation"]') ?? document.body
  const surface = createLazySurfaceObserver(root, document)
  return {
    attachments() {
      return [...root.querySelectorAll<HTMLElement>('[data-slot="conversation.input.attachments"], [data-composer-attachment]')]
    },
    questionCards() {
      return [...root.querySelectorAll<HTMLElement>('[data-question-key]')]
    },
    subscribe: surface.subscribe,
  }
}


function createRightSidebarStatusPort(context: RuntimeHostContext): RightSidebarStatusPort {
  const sidebar = service(context, 'sidebarRight')
  const tabs = service(context, 'sidebarRightTabs')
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
  const sidebarPlugin = service(context, 'betterSidebar')
  const available = sidebarPlugin !== undefined && sidebarPlugin !== null
  const features = Array.isArray(sidebarPlugin?.features)
    ? sidebarPlugin.features.filter((item): item is string => typeof item === 'string')
    : []
  return { getSnapshot: () => ({ available, features }) }
}

/**
 * Reach the workspace-path remote without naming `remote.session` in the client
 * fiber's inject list: a host build without that service would fail the whole
 * plugin's activation, and the Files menu only wants it for two optional items.
 */
function remoteWorkspacePaths(context: RuntimeHostContext): RemoteWorkspacePaths | undefined {
  try {
    const direct = context.get?.('remote.session') as RemoteWorkspacePaths | undefined
    if (typeof direct?.openWorkspacePath === 'function') return direct
  } catch {
    // A host without the namespaced lookup falls through to the parent service.
  }
  return service(context, 'remote')?.session
}

function createFileActionsPort(context: RuntimeHostContext): FileActionsPort {
  const session = remoteWorkspacePaths(context)
  const reachable = typeof session?.openWorkspacePath === 'function'
  /* The host answers this once, and the answer can only narrow the menu: a probe
     that fails says nothing about the call the reader is about to make, so an
     unanswered probe leaves the items in place. */
  let probed: boolean | undefined
  let probing = false
  const probe = () => {
    if (probing) return
    probing = true
    void Promise.resolve(session?.canOpenWorkspacePath?.())
      .then(result => { probed = result?.ok === true ? result.value !== false : undefined })
      .catch(() => { probing = false })
  }
  const call = async (path: string, action?: 'reveal'): Promise<FileActionOutcome> => {
    try {
      const result = await session?.openWorkspacePath(action === undefined ? { path } : { path, action })
      return result?.ok === true ? 'ok' : 'unavailable'
    } catch {
      return 'unavailable'
    }
  }
  return {
    available() {
      probe()
      return probed ?? reachable
    },
    open: path => call(path),
    reveal: path => call(path, 'reveal'),
  }
}

function createBrowserEntryPort(context: RuntimeHostContext): BrowserEntryPort {
  const tabs = service(context, 'sidebarRightTabs')
  const sidebar = service(context, 'sidebarRight')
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

/**
 * The right-panel port. `openTab` alone is not enough: the pane layer needs the
 * open-tab store to know what to tile and the float/dock primitives to place
 * it. A host that lacks either degrades to the CSS-only panel.
 */
function createRightPanelPort(context: RuntimeHostContext): SidebarRightPort | null {
  const sidebar = service(context, 'sidebarRight')
  if (sidebar === undefined || sidebar === null) return null
  const store = sidebar.openTabs
  if (store === undefined || typeof store.getSnapshot !== 'function') return null
  const openTab = typeof sidebar.openTab === 'function' ? sidebar.openTab.bind(sidebar) : null
  if (openTab === null) return null

  const read = (): SidebarTabRecord[] => {
    let raw: readonly RawSidebarTab[] = []
    try {
      raw = store.getSnapshot() ?? []
    } catch {
      raw = []
    }
    if (!Array.isArray(raw)) return []
    const records: SidebarTabRecord[] = []
    for (const item of raw) {
      if (item === null || typeof item !== 'object') continue
      const tabId = typeof item.tabId === 'string' ? item.tabId : null
      if (tabId === null || tabId.length === 0) continue
      records.push({
        sessionId: typeof item.sessionId === 'string' ? item.sessionId : '',
        tabId,
        kind: typeof item.kind === 'string' ? item.kind : '',
        ...(typeof item.contentId === 'string' ? { contentId: item.contentId } : {}),
      })
    }
    return records
  }

  const focus = typeof sidebar.focus === 'function' ? sidebar.focus.bind(sidebar) : null
  const close = typeof sidebar.close === 'function' ? sidebar.close.bind(sidebar) : null
  const toggleExpanded = typeof sidebar.toggleExpanded === 'function' ? sidebar.toggleExpanded.bind(sidebar) : null
  const isExpanded = typeof sidebar.isExpanded === 'function' ? sidebar.isExpanded.bind(sidebar) : null
  const float = typeof sidebar.float === 'function' ? sidebar.float.bind(sidebar) : null
  const dock = typeof sidebar.dock === 'function' ? sidebar.dock.bind(sidebar) : null

  return {
    openTabs: { getSnapshot: read, subscribe: listener => store.subscribe(listener) },
    openTab: (kind, options) => { openTab(kind, options) },
    focus: tabId => { focus?.(tabId) },
    ...(close === null ? {} : { close: (tabId: string) => { close(tabId) } }),
    ...(toggleExpanded === null ? {} : { toggleExpanded: () => { toggleExpanded() } }),
    ...(isExpanded === null ? {} : { isExpanded: () => isExpanded() }),
    ...(float === null ? {} : { float: (tabId: string, rect?: RightPanelRect) => { float(tabId, rect) } }),
    ...(dock === null ? {} : { dock: (paneId: string) => { dock(paneId) } }),
  }
}

function createSearchSurface(document: Document): SearchSurfacePort {
  return {
    mountEntry(open) {
      const zh = (document.documentElement.lang || '').toLowerCase().startsWith('zh')
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'dsc-sidebar-search-row'
      button.setAttribute('data-dsc-search-entry', 'true')
      button.setAttribute('aria-haspopup', 'dialog')
      button.setAttribute('aria-keyshortcuts', 'Control+K')
      button.setAttribute('aria-label', zh ? '搜索' : 'Search')
      const glyph = document.createElement('span')
      glyph.className = 'dsc-sidebar-search-glyph'
      glyph.setAttribute('aria-hidden', 'true')
      glyph.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>'
      const label = document.createElement('span')
      label.className = 'dsc-sidebar-search-label'
      label.textContent = zh ? '搜索' : 'Search'
      const keys = document.createElement('span')
      keys.className = 'dsc-sidebar-search-keys'
      keys.setAttribute('aria-hidden', 'true')
      keys.textContent = (document.defaultView?.navigator.userAgent ?? '').includes('Mac') ? '⌘ K' : 'Ctrl K'
      button.append(glyph, label, keys)
      button.addEventListener('click', open)
      const anchor = () => {
        const root = document.querySelector<HTMLElement>('[data-slot="sidebar"]')
        if (root === null) return null
        const logoRow = root.querySelector<HTMLElement>('[class*="_logoRow"]')
        if (logoRow !== null) {
          if (logoRow.closest<HTMLElement>('[class*="_collapsed"]') !== null) return logoRow
          const mark = logoRow.querySelector<HTMLElement>('[data-slot="sidebar.brand.mark"]')
          const brand = mark === null
            ? null
            : ([...logoRow.children].find(child => child.contains(mark)) ?? null)
          return brand ?? logoRow
        }
        return [...root.querySelectorAll<HTMLElement>('button')]
          .find(candidate => /新会话|New session/i.test(candidate.textContent ?? '')) ?? null
      }
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="sidebar"]'), button, { after: anchor })
    },
  }
}

function asDisposer(registration: unknown): () => void {
  if (typeof registration === 'function') return registration as () => void
  if (registration !== null && typeof registration === 'object' && typeof (registration as { dispose?: unknown }).dispose === 'function') {
    return () => { (registration as { dispose: () => void }).dispose() }
  }
  return () => {}
}

function createSettingsSectionPort(context: RuntimeHostContext): SettingsSectionPort | undefined {
  const slots = service(context, 'slots')
  if (slots === undefined || typeof slots.inject !== 'function' || typeof slots.register !== 'function') return undefined
  return {
    register(options) {
      return asDisposer(slots.inject?.('settings.section', () => slots.register?.({
        name: 'settings.section',
        id: options.id,
        order: options.order ?? 20,
        label: options.label,
        locale: options.locale ?? 'dsh-deepclaude',
      }, options.component)))
    },
  }
}

function createSidebarActionsPort(context: RuntimeHostContext): SidebarActionsPort | undefined {
  const slots = service(context, 'slots')
  if (slots === undefined || typeof slots.inject !== 'function' || typeof slots.register !== 'function') return undefined
  return {
    register(options) {
      return asDisposer(slots.inject?.('sidebar.panellist.actions', () => slots.register?.({
        name: 'sidebar.panellist.actions',
        id: options.id,
        order: options.order,
      }, options.component as unknown as (props: SidebarActionProps) => unknown)))
    },
  }
}

function createSidebarFooterActionsPort(context: RuntimeHostContext): SidebarFooterActionsPort | undefined {
  const slots = service(context, 'slots')
  if (slots === undefined || typeof slots.inject !== 'function' || typeof slots.register !== 'function') return undefined
  return {
    register(options) {
      return asDisposer(slots.inject?.('sidebar.footer.action', () => slots.register?.({
        name: 'sidebar.footer.action',
        id: options.id,
        order: options.order ?? 10,
        locale: options.locale ?? 'dsh-deepclaude',
      }, options.component as unknown as (props: SidebarFooterActionProps) => unknown)))
    },
  }
}

/**
 * Reach the settings dialog the host already owns. `sidebar.settings` carries
 * the shell store whose `create()` returns the singleton instance, so opening
 * through it respects every close/select path the host wires up.
 */
function createSettingsLauncherPort(context: RuntimeHostContext): SettingsLauncherPort | undefined {
  const slots = service(context, 'slots')
  const entries = slots?.entries
  if (entries === undefined) return undefined
  return {
    open() {
      try {
        const declaration = entries.call(slots, 'sidebar.settings')[0]?.store
        if (declaration === undefined) return false
        const handle = typeof declaration === 'function' ? declaration() : declaration
        const actions = handle.create?.().actions
        if (actions === undefined || typeof actions.open !== 'function') return false
        actions.open()
        return true
      } catch {
        return false
      }
    },
  }
}

function visibleSettingsHost(document: Document): HTMLElement | null {
  const selectors = [
    '[data-slot="settings.section"]',
    '[role="dialog"][data-shortcut-modal="settings"] [data-slot="settings.section"]',
    '[role="dialog"][data-shortcut-modal="settings"] main',
    '[role="dialog"][data-shortcut-modal="settings"]',
  ]
  for (const selector of selectors) {
    const host = document.querySelector<HTMLElement>(selector)
    if (host === null || !host.isConnected) continue
    const view = document.defaultView
    if (view !== null) {
      const style = view.getComputedStyle(host)
      if (style.display === 'none' || style.visibility === 'hidden') continue
    }
    return host
  }
  return null
}

function createSettingsSurface(document: Document): SettingsSurfacePort {
  let reported = false
  return {
    mount(element) {
      if (visibleSettingsHost(document) === null) {
        if (!reported) {
          reported = true
          console.error('dsh-deepclaude: settings fallback has no visible host')
        }
        return () => {}
      }
      return persistMount(() => visibleSettingsHost(document), element)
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
    settingsSection?: SettingsSectionPort
    search?: SearchPort
    searchSurface?: SearchSurfacePort
    settingsLauncher?: SettingsLauncherPort
    sidebarFooterActions?: SidebarFooterActionsPort
    sidebarGroups?: SidebarGroupsPort
    sidebarGroupsSurface?: SidebarGroupsSurfacePort
    sidebarPanels?: SidebarPanelsPort
    sidebarPanelsSurface?: SidebarPanelsSurfacePort
    sidebarActions?: SidebarActionsPort
    conversationHeader?: ConversationHeaderPort
    conversationHeaderSurface?: ConversationHeaderSurfacePort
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
    rightPanel?: SidebarRightPort
    bottomWorkbench?: BottomWorkbenchPort
    browserEntry?: BrowserEntryPort
    fileActions?: FileActionsPort
    mascotSignals?: MascotSignalsPort
  } = {}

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
  services.rightSidebarStatus = createRightSidebarStatusPort(context)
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
