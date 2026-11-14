/** The single state enum projected onto each pane node. */
export const PANE_STATE_ATTRIBUTE = 'data-dsc-pane-state';

export type Surface = string;

export type PaneState =
  | { status: 'idle' }
  | { status: 'opening'; surface: Surface; token: number }
  | { status: 'open'; surface: Surface }
  | { status: 'closing'; surface: Surface; token: number }
  | { status: 'floating'; surface: Surface }
  | { status: 'docked'; surface: Surface }
  | { status: 'unavailable'; surface: Surface; reason: 'noPort' | 'refused' };

export type PaneEvent =
  | { type: 'navigatorSeen'; mode: 'host' | 'theme' | 'absent' }
  | { type: 'opened'; surface: Surface; token?: number }
  | { type: 'closeRequested'; surface: Surface; token: number }
  | { type: 'closed'; token?: number }
  | { type: 'hostFloated'; token?: number }
  | { type: 'hostDocked' }
  | { type: 'timerFired'; token: number }
  | { type: 'portRefused'; reason: 'noPort' | 'refused'; surface?: Surface; token?: number }
  | { type: 'sessionChanged'; sessionId: string };

const surfaceOf = (state: PaneState): Surface | null => state.status === 'idle' ? null : state.surface;

const derivedToken = (state: PaneState): number =>
  state.status === 'opening' || state.status === 'closing' ? state.token + 1 : 1;

/** Pure float / surface / dock / close transitions for one pane group. */
export function reducePaneState(state: PaneState, event: PaneEvent): PaneState {
  switch (event.type) {
    case 'opened':
      return {
        status: 'opening',
        surface: event.surface,
        token: event.token ?? derivedToken(state),
      };
    case 'closeRequested':
      return { status: 'closing', surface: event.surface, token: event.token };
    case 'closed':
      if (event.token !== undefined
        && (state.status !== 'closing' || state.token !== event.token)) return state;
      return { status: 'idle' };
    case 'hostFloated': {
      if (state.status === 'opening' && event.token !== undefined && state.token !== event.token) return state;
      if (state.status === 'closing' || state.status === 'idle') return state;
      if (state.status === 'opening') return { status: 'open', surface: state.surface };
      return { status: 'floating', surface: state.surface };
    }
    case 'hostDocked':
      if (state.status === 'idle' || state.status === 'closing') return state;
      return { status: 'docked', surface: state.surface };
    case 'navigatorSeen': {
      if (event.mode === 'host') {
        if (state.status === 'idle' || state.status === 'closing') return state;
        return { status: 'docked', surface: state.surface };
      }
      return state.status === 'docked' ? { status: 'idle' } : state;
    }
    case 'timerFired':
      if ((state.status === 'opening' || state.status === 'closing') && state.token === event.token) {
        return { status: 'idle' };
      }
      return state;
    case 'portRefused': {
      if (event.token !== undefined
        && (state.status !== 'opening' || state.token !== event.token)) return state;
      const surface = event.surface ?? surfaceOf(state);
      return surface === null ? state : { status: 'unavailable', surface, reason: event.reason };
    }
    case 'sessionChanged':
      return { status: 'idle' };
  }
}
