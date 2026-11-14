import type {
  SettingsTransaction,
  SettingsTransactionEvent,
} from '../contracts/settings.ts'

export const CLEAN_SETTINGS_TRANSACTION: SettingsTransaction = { status: 'clean' }

/** The one transition table for a settings write; illegal events change nothing. */
export function reduceSettingsTransaction(
  state: SettingsTransaction,
  event: SettingsTransactionEvent,
): SettingsTransaction {
  if (event.type === 'begin') {
    return {
      status: 'applying',
      revision: event.revision,
      field: event.field,
      before: event.before,
      after: event.after,
      written: [],
    }
  }
  if (state.status !== 'applying') return state
  if ('revision' in event && event.revision !== state.revision) return state
  if (event.type === 'fieldWritten') {
    return {
      ...state,
      field: event.field,
      written: [...state.written, event.field],
    }
  }
  if (event.type === 'applied') {
    return { status: 'applied', revision: event.revision }
  }
  if (event.type === 'rolledBack') {
    return { status: 'rolledBack', revision: event.revision, field: event.field }
  }
  return {
    status: 'diverged',
    revision: event.revision,
    field: event.field,
    host: event.host,
    port: event.port,
  }
}
