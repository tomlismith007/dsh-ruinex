import type { Disposer } from '../core/cleanup.ts'

export type { Disposer }

/** A viewport rectangle; the shape the host's `float()` accepts. */
export interface RightPanelRect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** One open right-sidebar tab as the host reports it. */
export interface SidebarTabRecord {
  readonly sessionId: string
  readonly tabId: string
  readonly kind: string
  readonly contentId?: string
}

/** The host's open-tab store: a snapshot plus an optional change feed. */
export interface SidebarRightTabsSource {
  getSnapshot(): readonly SidebarTabRecord[]
  subscribe?(listener: () => void): Disposer
}

/**
 * The host's right-sidebar controller. Every capability past `openTab` is
 * optional: a host build without floating panes keeps the theme's CSS-only
 * right panel, and the pane layer never installs.
 */
export interface SidebarRightPort {
  readonly openTabs: SidebarRightTabsSource
  openTab(kind: string, options?: { params?: unknown; revealIfOpened?: boolean }): void
  focus(tabId: string): void
  close?(tabId: string): void
  toggleExpanded?(): void
  isExpanded?(): boolean
  float?(tabId: string, rect?: RightPanelRect): void
  dock?(paneId: string): void
}

/** True when the host can turn a tab into a positioned floating pane. */
export function supportsPanes(port: SidebarRightPort | undefined): port is SidebarRightPort & { float: NonNullable<SidebarRightPort['float']>; dock: NonNullable<SidebarRightPort['dock']> } {
  return typeof port?.float === 'function' && typeof port.dock === 'function'
}
