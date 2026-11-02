import type { HostServices } from '../contracts/host.ts'
import type { SearchItem, SearchPort, SearchSnapshot, SearchSurfacePort } from '../contracts/search.ts'
import type { SettingsPort, SettingsSnapshot, SettingsSurfacePort } from '../contracts/settings.ts'
import type {
  SessionGroup, SidebarGroupsPort, SidebarGroupsSnapshot, SidebarGroupsSurfacePort,
} from '../contracts/sidebar.ts'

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
  readonly uiSession?: {
    readonly sessionStatus?: ListStore<ReadonlyMap<string, SessionStatus>>
    readonly currentSessionId?: string | null
  }
}

function createSettingsPort(form: ConfigFormPort): SettingsPort {
  let cache: { source: unknown; value: SettingsSnapshot } | null = null
  const read = (): SettingsSnapshot => {
    const source = form.getSnapshot()
    if (cache !== null && cache.source === source) return cache.value
    const value = (source.value ?? {}) as { enabled?: unknown; density?: unknown }
    const next: SettingsSnapshot = {
      enabled: value.enabled !== false,
      density: value.density === 'compact' ? 'compact' : 'comfortable',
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

  return services
}
