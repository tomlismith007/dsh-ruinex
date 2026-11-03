import type { ThemeFeature } from '../../activation.ts'
import type {
  SidebarGroupSession, SidebarGroupsPort, SidebarGroupsSnapshot, SidebarGroupsSurfacePort,
} from '../../contracts/sidebar.ts'

interface GroupDef {
  readonly id: string
  readonly label: string
}

const STATUS_GROUPS: readonly GroupDef[] = [
  { id: 'pinned', label: 'Pinned' },
  { id: 'input', label: 'Needs input' },
  { id: 'working', label: 'Working' },
  { id: 'ended', label: 'Idle' },
]

const STYLE = `
.dsc-status-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  border: 0;
  padding: 8px 10px 4px;
  background: transparent;
  color: var(--dsc-muted);
  font: inherit;
  font-size: 11px;
  text-transform: uppercase;
  order: var(--dsc-group-order);
  cursor: pointer;
}

.dsc-status-heading[aria-expanded="false"]::after {
  content: "+";
}

.dsc-status-heading[aria-expanded="true"]::after {
  content: "−";
}

[data-dsc-grouped="true"] [data-row-key^="session:"] {
  order: var(--dsc-group-order);
}

[data-dsc-grouped="true"] [data-dsc-group-hidden] {
  display: none;
}
`

const HEADING_ATTR = 'data-dsc-group-heading'
const GROUP_ATTR = 'data-dsc-group'
const HIDDEN_ATTR = 'data-dsc-group-hidden'

function groupDefs(snapshot: SidebarGroupsSnapshot): readonly GroupDef[] {
  if (snapshot.mode !== 'workspace') return STATUS_GROUPS
  const workspaces = snapshot.workspaces ?? []
  return [
    { id: 'pinned', label: 'Pinned' },
    ...workspaces.map(workspace => ({ id: `workspace:${workspace.id}`, label: workspace.title })),
    { id: 'ungrouped', label: 'Other' },
  ]
}

function groupOf(session: SidebarGroupSession, snapshot: SidebarGroupsSnapshot): string {
  if (session.pinned) return 'pinned'
  if (snapshot.mode === 'workspace') {
    return session.workspaceId === undefined ? 'ungrouped' : `workspace:${session.workspaceId}`
  }
  return session.status
}

export const sidebarGroupsFeature: ThemeFeature = {
  id: 'sidebar-groups',
  install(env) {
    const port: SidebarGroupsPort | undefined = env.host.sidebarGroups
    const surface: SidebarGroupsSurfacePort | undefined = env.host.sidebarGroupsSurface
    if (port === undefined || surface === undefined) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-sidebar-groups', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    const collapsed = new Set<string>()
    const headings = new Map<string, HTMLButtonElement>()
    let list: HTMLElement | null = null

    const clearMarks = () => {
      for (const heading of env.document.querySelectorAll<HTMLElement>(`[${HEADING_ATTR}]`)) heading.remove()
      for (const container of env.document.querySelectorAll<HTMLElement>('[data-dsc-grouped="true"]')) {
        container.removeAttribute('data-dsc-grouped')
      }
      for (const row of env.document.querySelectorAll<HTMLElement>(`[${GROUP_ATTR}], [${HIDDEN_ATTR}]`)) {
        row.removeAttribute(GROUP_ATTR)
        row.removeAttribute(HIDDEN_ATTR)
        row.style.removeProperty('--dsc-group-order')
      }
      headings.clear()
      list = null
    }

    const sync = () => {
      const next = surface.list()
      if (next !== list) {
        clearMarks()
        list = next
      }
      if (list === null) return

      const snapshot = port.getSnapshot()
      const sessions = new Map(snapshot.sessions.map(session => [session.id, session]))
      const groups = groupDefs(snapshot)
      const rows = [...list.querySelectorAll<HTMLElement>('[data-row-key^="session:"]')]
      const counts = new Map<string, number>(groups.map(group => [group.id, 0]))
      const stride = (rows.length + 1) * 2

      list.setAttribute('data-dsc-grouped', 'true')
      for (const row of rows) {
        const id = row.dataset.rowKey?.slice('session:'.length)
        const session = id === undefined ? undefined : sessions.get(id)
        const group = session === undefined ? 'ended' : groupOf(session, snapshot)
        const groupIndex = groups.findIndex(entry => entry.id === group)
        const count = (counts.get(group) ?? 0) + 1
        counts.set(group, count)
        row.setAttribute(GROUP_ATTR, group)
        row.style.setProperty('--dsc-group-order', String(groupIndex * stride + count * 2))
        if (collapsed.has(group) && snapshot.currentId !== id) row.setAttribute(HIDDEN_ATTR, '')
        else row.removeAttribute(HIDDEN_ATTR)
      }

      for (const [index, group] of groups.entries()) {
        const count = counts.get(group.id) ?? 0
        const existing = headings.get(group.id)
        const visible = group.id === 'pinned'
          ? count > 0
          : snapshot.showEmpty === true || count > 0
        if (!visible) {
          existing?.remove()
          headings.delete(group.id)
          continue
        }
        const heading = existing ?? env.document.createElement('button')
        if (existing === undefined) {
          heading.type = 'button'
          heading.className = 'dsc-status-heading'
          heading.setAttribute(HEADING_ATTR, group.id)
          heading.addEventListener('click', () => {
            if (collapsed.has(group.id)) collapsed.delete(group.id)
            else collapsed.add(group.id)
            sync()
          })
          headings.set(group.id, heading)
          list.append(heading)
        }
        if (heading.textContent !== group.label) heading.textContent = group.label
        heading.setAttribute('aria-expanded', String(!collapsed.has(group.id)))
        heading.style.setProperty('--dsc-group-order', String(index * stride - 1))
      }
    }

    const offPort = port.subscribe(sync)
    const offSurface = surface.subscribe(sync)
    sync()

    env.cleanup.add(() => {
      try {
        offPort()
        offSurface()
      } finally {
        clearMarks()
        style.remove()
      }
    })
  },
}
