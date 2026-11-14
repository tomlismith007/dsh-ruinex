import test from 'node:test'
import { reducePaneState, type PaneEvent, type PaneState } from '../src/client/features/right-panel/pane-state.ts'
import { assertTransitions } from './support/transitions.ts'

const idle: PaneState = { status: 'idle' }
const opening = (surface: string, token: number): PaneState => ({ status: 'opening', surface, token })
const open = (surface: string): PaneState => ({ status: 'open', surface })
const floating = (surface: string): PaneState => ({ status: 'floating', surface })
const docked = (surface: string): PaneState => ({ status: 'docked', surface })
const closing = (surface: string, token: number): PaneState => ({ status: 'closing', surface, token })
const unavailable = (surface: string): PaneState => ({ status: 'unavailable', surface, reason: 'refused' })

test('the pane state table covers float, surface, dock and close', () => {
  assertTransitions<PaneState, PaneEvent>(reducePaneState, [
    {
      name: 'open, float, close and finish',
      from: idle,
      events: [
        { type: 'opened', surface: 'files', token: 1 },
        { type: 'hostFloated', token: 1 },
        { type: 'hostFloated' },
        { type: 'closeRequested', surface: 'files', token: 2 },
        { type: 'timerFired', token: 2 },
      ],
      expected: [opening('files', 1), open('files'), floating('files'), closing('files', 2), idle],
    },
    {
      name: 'the host surface docks and the theme surface opens it again',
      from: floating('files'),
      events: [
        { type: 'navigatorSeen', mode: 'host' },
        { type: 'navigatorSeen', mode: 'theme' },
        { type: 'opened', surface: 'files', token: 4 },
        { type: 'hostFloated', token: 4 },
        { type: 'hostFloated' },
      ],
      expected: [docked('files'), idle, opening('files', 4), open('files'), floating('files')],
    },
    {
      name: 'a closed group can open again in the same state',
      from: floating('terminals'),
      events: [
        { type: 'closed' },
        { type: 'opened', surface: 'terminals', token: 5 },
        { type: 'hostFloated', token: 5 },
        { type: 'hostFloated' },
      ],
      expected: [idle, opening('terminals', 5), open('terminals'), floating('terminals')],
    },
    {
      name: 'a refused port is visible',
      from: opening('browsers', 6),
      events: [{ type: 'portRefused', reason: 'refused' }],
      expected: [unavailable('browsers')],
    },
    {
      name: 'a closing surface can be addressed from open',
      from: open('preview'),
      events: [{ type: 'closeRequested', surface: 'preview', token: 8 }],
      expected: [closing('preview', 8)],
    },
  ])
})

test('stale replies cannot leave an opening or closing state', () => {
  assertTransitions<PaneState, PaneEvent>(reducePaneState, [
    {
      name: 'a late float reply is dropped',
      from: opening('files', 10),
      events: [
        { type: 'hostFloated', token: 9 },
        { type: 'hostFloated', token: 10 },
        { type: 'hostFloated' },
      ],
      expected: [opening('files', 10), open('files'), floating('files')],
    },
    {
      name: 'a late close timer is dropped',
      from: closing('files', 11),
      events: [
        { type: 'timerFired', token: 10 },
        { type: 'closed', token: 10 },
      ],
      expected: [closing('files', 11), closing('files', 11)],
    },
    {
      name: 'a newer open supersedes closing',
      from: closing('files', 12),
      events: [
        { type: 'opened', surface: 'files', token: 13 },
        { type: 'timerFired', token: 12 },
        { type: 'closed', token: 12 },
      ],
      expected: [opening('files', 13), opening('files', 13), opening('files', 13)],
    },
    {
      name: 'a late close reply cannot close the newer float',
      from: closing('files', 14),
      events: [
        { type: 'opened', surface: 'files', token: 15 },
        { type: 'hostFloated', token: 15 },
        { type: 'hostFloated' },
        { type: 'closed', token: 14 },
        { type: 'timerFired', token: 14 },
      ],
      expected: [opening('files', 15), open('files'), floating('files'), floating('files'), floating('files')],
    },
    {
      name: 'a session change resets every surface',
      from: floating('terminals'),
      events: [{ type: 'sessionChanged', sessionId: 's2' }],
      expected: [idle],
    },
  ])
})

test('a missing token is derived from the state that already owns one', () => {
  assertTransitions<PaneState, PaneEvent>(reducePaneState, [
    {
      name: 'first open',
      from: idle,
      events: [{ type: 'opened', surface: 'files' }],
      expected: [opening('files', 1)],
    },
    {
      name: 'an open that supersedes close',
      from: closing('files', 7),
      events: [{ type: 'opened', surface: 'files' }],
      expected: [opening('files', 8)],
    },
  ])
})
