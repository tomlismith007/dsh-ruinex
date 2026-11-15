import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_APPEARANCE, DEFAULT_FEATURE_FLAGS, DEFAULT_MODEL_SETTINGS } from '../src/client/contracts/settings.ts'
import type { SettingsSnapshot, SettingsTransaction } from '../src/client/contracts/settings.ts'
import {
  CLEAN_SETTINGS_TRANSACTION,
  reduceSettingsTransaction,
} from '../src/client/core/settings-transaction.ts'
import { assertTransitions } from './support/transitions.ts'

const before: SettingsSnapshot = {
  enabled: true,
  features: DEFAULT_FEATURE_FLAGS,
  ...DEFAULT_MODEL_SETTINGS,
  accent: DEFAULT_APPEARANCE.accent,
  radius: DEFAULT_APPEARANCE.radius,
  font: DEFAULT_APPEARANCE.font,
}
const after: SettingsSnapshot = {
  ...before,
  enabled: false,
  features: { ...DEFAULT_FEATURE_FLAGS, 'composer-memory': false },
}

test('a partial write can only end applied, rolled back or diverged', () => {
  const applying: SettingsTransaction = {
    status: 'applying',
    revision: 1,
    field: 'enabled',
    before,
    after,
    written: [],
  }
  const partial: SettingsTransaction = { ...applying, written: ['enabled'] }

  assertTransitions(reduceSettingsTransaction, [{
    name: 'third field fails and the first two are restored',
    from: CLEAN_SETTINGS_TRANSACTION,
    events: [
      { type: 'begin', revision: 1, field: 'enabled', before, after },
      { type: 'fieldWritten', field: 'enabled' },
      { type: 'rolledBack', revision: 1, field: 'features' },
    ],
    expected: [
      applying,
      partial,
      { status: 'rolledBack', revision: 1, field: 'features' },
    ],
  }, {
    name: 'a rollback the host refuses exposes both snapshots',
    from: CLEAN_SETTINGS_TRANSACTION,
    events: [
      { type: 'begin', revision: 2, field: 'enabled', before, after },
      { type: 'fieldWritten', field: 'enabled' },
      { type: 'diverged', revision: 2, field: 'features', host: after, port: before },
    ],
    expected: [
      { ...applying, revision: 2 },
      { ...partial, revision: 2 },
      { status: 'diverged', revision: 2, field: 'features', host: after, port: before },
    ],
  }])
})

test('a terminal transaction ignores a late event', () => {
  const applied: SettingsTransaction = { status: 'applied', revision: 3 }
  assert.deepEqual(
    reduceSettingsTransaction(applied, { type: 'rolledBack', revision: 4, field: 'features' }),
    applied,
  )
})

test('an older write outcome cannot settle a newer transaction', () => {
  const applying: SettingsTransaction = {
    status: 'applying',
    revision: 7,
    field: 'features',
    before,
    after,
    written: ['enabled'],
  }
  assertTransitions(reduceSettingsTransaction, [{
    name: 'revision mismatch is dropped before the matching outcome applies',
    from: applying,
    events: [
      { type: 'applied', revision: 6 },
      { type: 'rolledBack', revision: 6, field: 'features' },
      { type: 'diverged', revision: 6, field: 'features', host: after, port: before },
      { type: 'applied', revision: 7 },
    ],
    expected: [
      applying,
      applying,
      applying,
      { status: 'applied', revision: 7 },
    ],
  }])
})
