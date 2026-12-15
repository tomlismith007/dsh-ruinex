import type { ReactElement } from 'react'
import type { Disposer } from '../core/cleanup.ts'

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
