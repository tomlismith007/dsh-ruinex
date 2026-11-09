import type { ListStore, RuntimeHostContext, SessionList, SessionStatus, WorkspaceList } from './context.ts'
import { asDisposer, createLazySurfaceObserver, service } from './context.ts'
import type {
  SidebarFooterActionProps,
  SidebarFooterActionsPort,
  SessionGroup,
  SidebarGroupsPort,
  SidebarGroupsSnapshot,
  SidebarGroupsSurfacePort,
} from '../../contracts/sidebar.ts'
import type {
  SidebarActionProps,
  SidebarActionsPort,
  SidebarPanel,
  SidebarPanelsPort,
  SidebarPanelsSnapshot,
  SidebarPanelsSurfacePort,
} from '../../contracts/sidebar-panels.ts'
import { persistMount } from '../../core/persistent.ts'
import { themeLanguageOf } from '../../core/locale.ts'

export function createSidebarGroupsPort(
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


export function createSidebarGroupsSurface(document: Document): SidebarGroupsSurfacePort {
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

export function createSidebarPanelsPort(context: RuntimeHostContext, document: Document): SidebarPanelsPort | null {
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

export function createSidebarPanelsSurface(document: Document): SidebarPanelsSurfacePort {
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


export function createSidebarActionsPort(context: RuntimeHostContext): SidebarActionsPort | undefined {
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

export function createSidebarFooterActionsPort(context: RuntimeHostContext): SidebarFooterActionsPort | undefined {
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
