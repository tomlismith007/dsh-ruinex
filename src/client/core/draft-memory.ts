/**
 * IndexedDB plumbing for the composer draft memory.
 *
 * The database name and schema live here so the settings page can clear the
 * stash without importing the feature that owns it.
 */

export const DRAFT_MEMORY_DB = 'dsh-deepclaude.composer-memory'
export const DRAFT_MEMORY_VERSION = 1
export const DRAFT_MEMORY_STORE = 'stashes'
export const DRAFT_MEMORY_UPDATED_AT_INDEX = 'updatedAt'

export interface DraftMemorySummary {
  readonly count: number
}

export function draftIndexedDbFactory(): IDBFactory | undefined {
  return (globalThis as { indexedDB?: IDBFactory }).indexedDB
}

export function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('indexedDB request failed'))
  })
}

export function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('indexedDB transaction failed'))
    transaction.onabort = () => reject(transaction.error ?? new Error('indexedDB transaction aborted'))
  })
}

export function openDraftDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest
    try {
      request = factory.open(DRAFT_MEMORY_DB, DRAFT_MEMORY_VERSION)
    } catch (error) {
      reject(error)
      return
    }
    request.onupgradeneeded = () => {
      const database = request.result
      if (database.objectStoreNames.contains(DRAFT_MEMORY_STORE)) return
      const store = database.createObjectStore(DRAFT_MEMORY_STORE, { keyPath: 'sessionId' })
      store.createIndex(DRAFT_MEMORY_UPDATED_AT_INDEX, 'updatedAt')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('indexedDB open failed'))
    request.onblocked = () => reject(new Error('indexedDB open blocked'))
  })
}

/** Count local snapshots without exposing their contents to the settings page. */
export async function readDraftMemorySummary(
  factory: IDBFactory | undefined = draftIndexedDbFactory(),
): Promise<DraftMemorySummary | undefined> {
  if (factory === undefined) return undefined
  try {
    const database = await openDraftDatabase(factory)
    try {
      const transaction = database.transaction(DRAFT_MEMORY_STORE, 'readonly')
      const values = await requestResult<unknown[]>(transaction.objectStore(DRAFT_MEMORY_STORE).getAll())
      await transactionDone(transaction)
      const count = values.filter(value => {
        if (value === null || typeof value !== 'object') return false
        const candidate = value as { sessionId?: unknown; updatedAt?: unknown }
        return typeof candidate.sessionId === 'string' && typeof candidate.updatedAt === 'number'
      }).length
      return { count }
    } finally {
      database.close()
    }
  } catch {
    return undefined
  }
}

/** Remove every remembered draft. Used by the settings page and by tests. */
export async function clearDraftMemory(factory: IDBFactory | undefined = draftIndexedDbFactory()): Promise<boolean> {
  if (factory === undefined) return true
  try {
    const database = await openDraftDatabase(factory)
    try {
      const transaction = database.transaction(DRAFT_MEMORY_STORE, 'readwrite')
      transaction.objectStore(DRAFT_MEMORY_STORE).clear()
      await transactionDone(transaction)
      return true
    } finally {
      database.close()
    }
  } catch {
    return false
  }
}
