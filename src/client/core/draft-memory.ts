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

/** Remove every remembered draft. Used by the settings page and by tests. */
export async function clearDraftMemory(factory: IDBFactory | undefined = draftIndexedDbFactory()): Promise<void> {
  if (factory === undefined) return
  try {
    const database = await openDraftDatabase(factory)
    try {
      const transaction = database.transaction(DRAFT_MEMORY_STORE, 'readwrite')
      transaction.objectStore(DRAFT_MEMORY_STORE).clear()
      await transactionDone(transaction)
    } finally {
      database.close()
    }
  } catch {
    // Nothing to clear when the database cannot be opened.
  }
}
