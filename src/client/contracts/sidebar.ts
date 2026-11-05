import type { ReactElement } from 'react'
import type { Disposer } from '../core/cleanup.ts'

export type SessionGroup = 'input' | 'working' | 'ended'

export interface SidebarGroupSession {
  readonly id: string
  readonly status: SessionGroup
  readonly pinned: boolean
  readonly workspaceId?: string
}

export interface SidebarWorkspace {
  readonly id: string
  readonly title: string
}

export interface SidebarGroupsSnapshot {
  readonly sessions: readonly SidebarGroupSession[]
  readonly currentId: string | null
  /** `status` is the default; `workspace` groups by the host's project list. */
  readonly mode?: 'status' | 'workspace'
  readonly workspaces?: readonly SidebarWorkspace[]
  /** Show empty status/workspace sections; the pinned section stays conditional. */
  readonly showEmpty?: boolean
}

/** Host session/pin/status catalogs; the theme only reads and annotates rows. */
export interface SidebarGroupsPort {
  getSnapshot(): SidebarGroupsSnapshot
  subscribe(listener: () => void): Disposer
}

/** The host's flat session list; rows stay where React put them. */
export interface SidebarGroupsSurfacePort {
  list(): HTMLElement | null
  subscribe(listener: () => void): Disposer
}

/** Props every `sidebar.footer.action` entry receives from the host. */
export interface SidebarFooterActionProps {
  /** Sidebar column state: true when the sidebar shows labels. */
  readonly wide?: boolean
}

export interface SidebarFooterActionOptions {
  readonly id: string
  readonly order?: number
  readonly locale?: string
  readonly component: (props: SidebarFooterActionProps) => ReactElement | null
}

/** Register a control beside the host's settings trigger at the sidebar foot. */
export interface SidebarFooterActionsPort {
  register(options: SidebarFooterActionOptions): Disposer
}
