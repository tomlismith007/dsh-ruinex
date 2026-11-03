import type { ReactElement } from 'react'
import type { Disposer } from '../core/cleanup.ts'

export interface SidebarPanel {
  readonly id: string
  readonly label: string
  readonly glyph?: Element | null
}

export interface SidebarPanelsSnapshot {
  readonly panels: readonly SidebarPanel[]
  readonly hidden: ReadonlySet<string>
}

/** Host panel registry plus the window-local hidden set. */
export interface SidebarPanelsPort {
  getSnapshot(): SidebarPanelsSnapshot
  subscribe(listener: () => void): Disposer
  setHidden(id: string, hidden: boolean): void
}

/** The sidebar entry and host-row hiding seam. */
export interface SidebarPanelsSurfacePort {
  mountEntry(open: () => void): Disposer
  applyHidden(hidden: ReadonlySet<string>, panels: readonly SidebarPanel[]): void
  glyph(panel: SidebarPanel): Element | null
}

export interface SidebarActionProps {
  readonly onDismiss?: () => void
}

/** A row in the host panel list's More menu (`sidebar.panellist.actions`). */
export interface SidebarActionsPort {
  register(options: {
    readonly id: string
    readonly order: number
    readonly component: (props: SidebarActionProps) => ReactElement | null
  }): Disposer
}
