export interface BottomWorkbenchStatus {
  readonly available: boolean
  readonly features: readonly string[]
}

/** Read-only presence/capability of the optional bottom workbench. */
export interface BottomWorkbenchPort {
  getSnapshot(): BottomWorkbenchStatus
}
