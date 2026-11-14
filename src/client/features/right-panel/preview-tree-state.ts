/** The preview tree's open/closed enum for one right-panel session. */
export const PREVIEW_TREE_STATE_ATTRIBUTE = 'data-dsc-preview-tree-state';

export type PreviewTreePhase = 'initial' | 'opening' | 'open' | 'closing' | 'closed';

export interface PreviewTreeState {
  readonly phase: PreviewTreePhase;
}

export type PreviewTreeEvent =
  | { type: 'fileOpened' }
  | { type: 'toggleRequested' }
  | { type: 'hostOpened' }
  | { type: 'hostClosed' }
  | { type: 'remounted'; hostOpen: boolean };

/** One owner for click, Escape, drag and host-render reconciliation. */
export function reducePreviewTreeState(state: PreviewTreeState, event: PreviewTreeEvent): PreviewTreeState {
  switch (event.type) {
    case 'fileOpened':
      return { phase: 'initial' };
    case 'toggleRequested':
      return { phase: state.phase === 'open' || state.phase === 'opening' ? 'closing' : 'opening' };
    case 'hostOpened':
      if (state.phase === 'closed') return { phase: 'closing' };
      if (state.phase === 'closing') return state;
      return { phase: 'open' };
    case 'hostClosed':
      return state.phase === 'initial' ? state : { phase: 'closed' };
    case 'remounted':
      if (event.hostOpen) {
        if (state.phase === 'closed') return { phase: 'closing' };
        if (state.phase === 'initial' || state.phase === 'opening') return { phase: 'open' };
        return state;
      }
      if (state.phase === 'initial') return state;
      if (state.phase === 'closing' || state.phase === 'closed') return { phase: 'closed' };
      return { phase: 'initial' };
  }
}
