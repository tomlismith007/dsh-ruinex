import test from 'node:test'
import { reducePreviewTreeState, type PreviewTreeEvent, type PreviewTreeState } from '../src/client/features/right-panel/preview-tree-state.ts'
import { assertTransitions } from './support/transitions.ts'

const initial: PreviewTreeState = { phase: 'initial' }
const opening: PreviewTreeState = { phase: 'opening' }
const open: PreviewTreeState = { phase: 'open' }
const closing: PreviewTreeState = { phase: 'closing' }
const closed: PreviewTreeState = { phase: 'closed' }

test('click, keyboard and drag share one preview-tree transition', () => {
  assertTransitions<PreviewTreeState, PreviewTreeEvent>(reducePreviewTreeState, [
    {
      name: 'a click opens a closed tree',
      from: closed,
      events: [{ type: 'toggleRequested' }, { type: 'hostOpened' }],
      expected: [opening, open],
    },
    {
      name: 'Escape closes the same state',
      from: open,
      events: [{ type: 'toggleRequested' }, { type: 'hostClosed' }],
      expected: [closing, closed],
    },
    {
      name: 'a drag past the floor closes and stays closed across a remount',
      from: open,
      events: [
        { type: 'toggleRequested' },
        { type: 'remounted', hostOpen: true },
        { type: 'hostClosed' },
      ],
      expected: [closing, closing, closed],
    },
    {
      name: 'the same switch reopens from closed',
      from: closed,
      events: [{ type: 'toggleRequested' }, { type: 'hostOpened' }],
      expected: [opening, open],
    },
  ])
})

test('a closed tree survives a host remount without deriving open from the DOM', () => {
  assertTransitions<PreviewTreeState, PreviewTreeEvent>(reducePreviewTreeState, [
    {
      name: 'remount stays closed when the host also remounts closed',
      from: closed,
      events: [{ type: 'remounted', hostOpen: false }],
      expected: [closed],
    },
    {
      name: 'remount reasserts a closed tree when the host comes back open',
      from: closed,
      events: [
        { type: 'remounted', hostOpen: true },
        { type: 'hostClosed' },
      ],
      expected: [closing, closed],
    },
    {
      name: 'a new file gives the preview tree its first-open chance again',
      from: closed,
      events: [
        { type: 'fileOpened' },
        { type: 'toggleRequested' },
        { type: 'hostOpened' },
      ],
      expected: [initial, opening, open],
    },
    {
      name: 'a remount during opening waits for the host',
      from: opening,
      events: [{ type: 'remounted', hostOpen: true }],
      expected: [open],
    },
  ])
})
