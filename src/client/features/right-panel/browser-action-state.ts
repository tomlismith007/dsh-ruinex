/** The browser toolbar's operation-derived state. */
export const BROWSER_ACTION_STATE_ATTRIBUTE = 'data-dsc-browser-action-state';
export const BROWSER_ACTION_REASON_ATTRIBUTE = 'data-dsc-browser-action-reason';

export type BrowserAction = 'newTab' | 'back' | 'forward' | 'reload';

export type BrowserActionState =
  | { phase: 'idle'; attempt: number }
  | { phase: 'waiting'; action: BrowserAction; attempt: number }
  | { phase: 'unavailable'; action: BrowserAction; reason: 'noPort' | 'refused'; attempt: number };

export type BrowserActionEvent =
  | { type: 'started'; action: BrowserAction; attempt: number }
  | { type: 'completed'; attempt: number }
  | { type: 'failed'; attempt: number; reason: 'noPort' | 'refused'; action?: BrowserAction };

/** A late completion or failure can only settle the attempt that started it. */
export function reduceBrowserActionState(state: BrowserActionState, event: BrowserActionEvent): BrowserActionState {
  switch (event.type) {
    case 'started':
      return { phase: 'waiting', action: event.action, attempt: event.attempt };
    case 'completed':
      return state.phase === 'waiting' && state.attempt === event.attempt
        ? { phase: 'idle', attempt: event.attempt }
        : state;
    case 'failed':
      if (state.phase === 'waiting' && state.attempt !== event.attempt) return state;
      if (state.phase === 'idle' && event.attempt <= state.attempt) return state;
      if (state.phase === 'unavailable' && event.attempt < state.attempt) return state;
      return {
        phase: 'unavailable',
        action: event.action ?? (state.phase === 'idle' ? 'newTab' : state.action),
        reason: event.reason,
        attempt: event.attempt,
      };
  }
}
