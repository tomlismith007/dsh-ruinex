import type { Disposer } from '../core/cleanup.ts'

export type AccountMenuAction = 'feedback' | 'account'

/**
 * The host account row remains the source of identity and the account menu.
 * This port only mirrors the optional contact line and forwards the two icon
 * actions to that menu, so feedback and sign-out keep the host's own flows.
 */
export interface AccountCardPort {
  /** Keep the host trigger's contact marker in sync with the account profile. */
  syncContact(): Disposer
  /**
   * Open the host account menu and choose the feedback row (index 1) or the
   * final sign-in/sign-out row (index 2). Returns false when the trigger or a
   * usable menu is unavailable; the menu is left open for a manual choice.
   */
  openMenuAction(action: AccountMenuAction): Promise<boolean>
}
