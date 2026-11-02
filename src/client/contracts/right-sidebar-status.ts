export interface RightSidebarStatus {
  readonly available: boolean
  /** Optional tab kinds the host publishes; the theme never registers new ones. */
  readonly tabs: readonly string[]
}

/** Read-only host right-sidebar availability. */
export interface RightSidebarStatusPort {
  getSnapshot(): RightSidebarStatus
}
