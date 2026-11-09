import type { RawSidebarTab, RemoteWorkspacePaths, RuntimeHostContext } from './context.ts'
import { service } from './context.ts'
import type { RightPanelRect, SidebarRightPort, SidebarTabRecord } from '../../contracts/right-panel.ts'
import type { BottomWorkbenchPort } from '../../contracts/bottom-workbench.ts'
import type { BrowserEntryPort } from '../../contracts/browser-entry.ts'
import type { FileActionOutcome, FileActionsPort } from '../../contracts/file-actions.ts'

export function createBottomWorkbenchPort(context: RuntimeHostContext): BottomWorkbenchPort {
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

export function createFileActionsPort(context: RuntimeHostContext): FileActionsPort {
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

export function createBrowserEntryPort(context: RuntimeHostContext): BrowserEntryPort {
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
export function createRightPanelPort(context: RuntimeHostContext): SidebarRightPort | null {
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

