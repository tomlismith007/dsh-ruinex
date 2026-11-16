import test from 'node:test'
import {
  INITIAL_CAPTION_SETTLE_STATE,
  reduceCaptionSettleState,
} from '../src/client/features/header-band/settle-state.ts'
import { assertTransitions } from './support/transitions.ts'

test('caption settling is bounded and ends in a named state', () => {
  assertTransitions(reduceCaptionSettleState, [{
    name: 'a changing layout settles two passes after it starts',
    from: INITIAL_CAPTION_SETTLE_STATE,
    events: [
      { type: 'inputsChanged', signature: 'wide' },
      { type: 'placed', changed: true, signature: 'wide' },
      { type: 'placed', changed: false, signature: 'wide' },
    ],
    expected: [
      { status: 'placing', passes: 0, signature: 'wide' },
      { status: 'placing', passes: 1, signature: 'wide' },
      { status: 'settled', signature: 'wide' },
    ],
  }, {
    name: 'a layout that never stops changing is capped after five passes',
    from: INITIAL_CAPTION_SETTLE_STATE,
    events: [
      { type: 'inputsChanged', signature: 'moving' },
      { type: 'placed', changed: true, signature: 'moving' },
      { type: 'placed', changed: true, signature: 'moving' },
      { type: 'placed', changed: true, signature: 'moving' },
      { type: 'placed', changed: true, signature: 'moving' },
      { type: 'placed', changed: true, signature: 'moving' },
    ],
    expected: [
      { status: 'placing', passes: 0, signature: 'moving' },
      { status: 'placing', passes: 1, signature: 'moving' },
      { status: 'placing', passes: 2, signature: 'moving' },
      { status: 'placing', passes: 3, signature: 'moving' },
      { status: 'placing', passes: 4, signature: 'moving' },
      { status: 'capped', signature: 'moving' },
    ],
  }, {
    name: 'no caption row is a terminal fallback until inputs change',
    from: INITIAL_CAPTION_SETTLE_STATE,
    events: [
      { type: 'inputsChanged', signature: 'none' },
      { type: 'fallback', signature: 'none' },
      { type: 'placed', changed: false, signature: 'none' },
      { type: 'inputsChanged', signature: 'wide' },
    ],
    expected: [
      { status: 'placing', passes: 0, signature: 'none' },
      { status: 'fallback' },
      { status: 'fallback' },
      { status: 'placing', passes: 0, signature: 'wide' },
    ],
  }, {
    name: 'a stale placement cannot settle the current inputs',
    from: { status: 'placing', passes: 1, signature: 'current' },
    events: [
      { type: 'placed', changed: false, signature: 'old' },
      { type: 'fallback', signature: 'old' },
      { type: 'placed', changed: false, signature: 'current' },
    ],
    expected: [
      { status: 'placing', passes: 1, signature: 'current' },
      { status: 'placing', passes: 1, signature: 'current' },
      { status: 'settled', signature: 'current' },
    ],
  }])
})
