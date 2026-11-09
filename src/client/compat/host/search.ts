import type { RuntimeHostContext, SessionList, WorkspaceList } from './context.ts'
import { service } from './context.ts'
import type { SearchItem, SearchPort, SearchSnapshot, SearchSurfacePort } from '../../contracts/search.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { persistMount } from '../../core/persistent.ts'

export function createSearchPort(context: RuntimeHostContext, document: Document): SearchPort {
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


export function createSearchSurface(document: Document): SearchSurfacePort {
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



