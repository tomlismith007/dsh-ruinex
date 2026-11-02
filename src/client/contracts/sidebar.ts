import type { Disposer } from '../core/cleanup.ts'

export type SessionGroup = 'input' | 'working' | 'ended'

export interface SidebarGroupSession {
  readonly id: string
  readonly status: SessionGroup
  readonly pinned: boolean
}

export interface SidebarGroupsSnapshot {
  readonly sessions: readonly SidebarGroupSession[]
  readonly currentId: string | null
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
