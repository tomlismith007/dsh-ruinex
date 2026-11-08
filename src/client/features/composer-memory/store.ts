/**
 * Durable local storage for the composer draft memory.
 *
 * The host persists a conversation's text draft per session id, but a blank
 * New Session can come back under a different id, and draft attachments are
 * runtime-only (their previews are revoked when the session scope releases).
 * This module keeps a small, bounded snapshot of what was typed or attached on
 * the New Session page so the theme can offer it back. Nothing leaves the
 * device.
 */

export interface DraftFile {
  readonly name: string
  readonly type: string
  readonly lastModified: number
  readonly size: number
  readonly blob: Blob
}

export interface DraftStash {
  readonly sessionId: string
  readonly text: string
  readonly files: readonly DraftFile[]
  readonly updatedAt: number
}

/** Snapshots older than this are pruned on every read and write. */
export const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000
/** Newest snapshots kept across sessions. */
export const DRAFT_MAX_ENTRIES = 8
/** Attachments kept per snapshot. */
export const DRAFT_MAX_FILES = 8
/** Text kept per snapshot. */
export const DRAFT_MAX_TEXT_CHARS = 64 * 1024
/** Largest single attachment kept. */
export const DRAFT_MAX_FILE_BYTES = 10 * 1024 * 1024
/** Largest attachment payload kept per snapshot. */
export const DRAFT_MAX_TOTAL_BYTES = 20 * 1024 * 1024

const DB_NAME = 'dsh-deepclaude.composer-memory'
const DB_VERSION = 1
const STORE_NAME = 'stashes'
const UPDATED_AT_INDEX = 'updatedAt'

export function stashIsEmpty(stash: DraftStash): boolean {
  return stash.text.trim() === '' && stash.files.length === 0
}

/**
 * Clamp one snapshot to the documented limits. Returns undefined when nothing
 * worth remembering is left (an empty draft is not a draft).
 */
export function normalizeStash(input: DraftStash, now: number): DraftStash | undefined {
  const text = input.text.length > DRAFT_MAX_TEXT_CHARS ? input.text.slice(0, DRAFT_MAX_TEXT_CHARS) : input.text
  const files: DraftFile[] = []
  let total = 0
  for (const file of input.files) {
    if (files.length >= DRAFT_MAX_FILES) break
    if (!Number.isFinite(file.size) || file.size <= 0 || file.size > DRAFT_MAX_FILE_BYTES) continue
    if (total + file.size > DRAFT_MAX_TOTAL_BYTES) break
    total += file.size
    files.push({
      name: file.name,
      type: file.type,
      lastModified: file.lastModified,
      size: file.size,
      blob: file.blob,
    })
  }
  const stash: DraftStash = { sessionId: input.sessionId, text, files, updatedAt: now }
  return stashIsEmpty(stash) ? undefined : stash
}

/** Session ids to delete: expired snapshots first, then the oldest overflow. */
export function prunePlan(stashes: readonly DraftStash[], now: number): string[] {
  const expired = stashes.filter(stash => now - stash.updatedAt > DRAFT_TTL_MS)
  const live = stashes
    .filter(stash => now - stash.updatedAt <= DRAFT_TTL_MS)
    .sort((left, right) => right.updatedAt - left.updatedAt)
  const planned = [...expired, ...live.slice(DRAFT_MAX_ENTRIES)].map(stash => stash.sessionId)
  return [...new Set(planned)]
}

export interface DraftMemory {
  read(sessionId: string): Promise<DraftStash | undefined>
  write(stash: DraftStash): Promise<void>
  remove(sessionId: string): Promise<void>
  latest(): Promise<DraftStash | undefined>
  clear(): Promise<void>
  prune(): Promise<void>
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('indexedDB request failed'))
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('indexedDB transaction failed'))
    transaction.onabort = () => reject(transaction.error ?? new Error('indexedDB transaction aborted'))
  })
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest
    try {
      request = factory.open(DB_NAME, DB_VERSION)
    } catch (error) {
      reject(error)
      return
    }
    request.onupgradeneeded = () => {
      const database = request.result
      if (database.objectStoreNames.contains(STORE_NAME)) return
      const store = database.createObjectStore(STORE_NAME, { keyPath: 'sessionId' })
      store.createIndex(UPDATED_AT_INDEX, 'updatedAt')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('indexedDB open failed'))
    request.onblocked = () => reject(new Error('indexedDB open blocked'))
  })
}

function isStash(value: unknown): value is DraftStash {
  if (value === null || typeof value !== 'object') return false
  const candidate = value as Partial<DraftStash>
  return typeof candidate.sessionId === 'string'
    && typeof candidate.text === 'string'
    && typeof candidate.updatedAt === 'number'
    && Array.isArray(candidate.files)
}

function quotaError(error: unknown): boolean {
  return error instanceof Error && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')
}

function createMemory(database: IDBDatabase, now: () => number): DraftMemory {
  /* A read may discover an expired row, so it opens readwrite: a delete on a
     readonly transaction throws and leaves the row occupying the entry cap. */
  const read = async (sessionId: string): Promise<DraftStash | undefined> => {
    try {
      const transaction = database.transaction(STORE_NAME, 'readwrite')
      const store = transaction.objectStore(STORE_NAME)
      const value: unknown = await requestResult(store.get(sessionId))
      if (!isStash(value)) return undefined
      if (now() - value.updatedAt > DRAFT_TTL_MS) {
        store.delete(sessionId)
        await transactionDone(transaction).catch(() => undefined)
        return undefined
      }
      return value
    } catch {
      return undefined
    }
  }

  const remove = async (sessionId: string): Promise<void> => {
    try {
      const transaction = database.transaction(STORE_NAME, 'readwrite')
      transaction.objectStore(STORE_NAME).delete(sessionId)
      await transactionDone(transaction)
    } catch {
      // A failed delete leaves an entry that the TTL or the entry cap retires.
    }
  }

  const prune = async (): Promise<void> => {
    try {
      const transaction = database.transaction(STORE_NAME, 'readwrite')
      const store = transaction.objectStore(STORE_NAME)
      const values: unknown = await requestResult(store.getAll())
      const stashes = Array.isArray(values) ? values.filter(isStash) : []
      for (const sessionId of prunePlan(stashes, now())) store.delete(sessionId)
      await transactionDone(transaction)
    } catch {
      // Pruning is best-effort; the next open retries it.
    }
  }

  const put = async (stash: DraftStash): Promise<void> => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).put(stash)
    await transactionDone(transaction)
  }

  const latest = async (): Promise<DraftStash | undefined> => {
    try {
      const transaction = database.transaction(STORE_NAME, 'readwrite')
      const done = transactionDone(transaction)
      const index = transaction.objectStore(STORE_NAME).index(UPDATED_AT_INDEX)
      const request = index.openCursor(null, 'prev')
      const value = await new Promise<DraftStash | undefined>((resolve, reject) => {
        request.onsuccess = () => {
          const cursor = request.result
          if (cursor === null) {
            resolve(undefined)
            return
          }
          const candidate: unknown = cursor.value
          if (!isStash(candidate)) {
            cursor.continue()
            return
          }
          if (now() - candidate.updatedAt > DRAFT_TTL_MS) {
            cursor.delete()
            cursor.continue()
            return
          }
          resolve(candidate)
        }
        request.onerror = () => reject(request.error ?? new Error('indexedDB cursor failed'))
      })
      await done.catch(() => undefined)
      return value
    } catch {
      return undefined
    }
  }

  const write = async (stash: DraftStash): Promise<void> => {
    const normalized = normalizeStash(stash, now())
    if (normalized === undefined) {
      await remove(stash.sessionId)
      return
    }
    try {
      await put(normalized)
    } catch (error) {
      if (!quotaError(error)) return
      await prune()
      try {
        await put(normalized)
      } catch {
        return
      }
    }
    await prune()
  }

  const clear = async (): Promise<void> => {
    try {
      const transaction = database.transaction(STORE_NAME, 'readwrite')
      transaction.objectStore(STORE_NAME).clear()
      await transactionDone(transaction)
    } catch {
      // Clearing is best-effort; a broken store already remembers nothing.
    }
  }

  return { read, write, remove, latest, clear, prune }
}

function indexedDbFactory(): IDBFactory | undefined {
  return (globalThis as { indexedDB?: IDBFactory }).indexedDB
}

/**
 * Open the draft-memory database. Resolves undefined when the environment has
 * no usable IndexedDB, so the feature can switch itself off silently.
 */
export async function openDraftMemory(
  factory: IDBFactory | undefined = indexedDbFactory(),
  now: () => number = Date.now,
): Promise<DraftMemory | undefined> {
  if (factory === undefined) return undefined
  try {
    const database = await openDatabase(factory)
    const memory = createMemory(database, now)
    await memory.prune()
    return memory
  } catch {
    return undefined
  }
}

/** Remove every remembered draft. Used by the settings page and by tests. */
export async function clearDraftMemory(factory: IDBFactory | undefined = indexedDbFactory()): Promise<void> {
  if (factory === undefined) return
  try {
    const database = await openDatabase(factory)
    try {
      const transaction = database.transaction(STORE_NAME, 'readwrite')
      transaction.objectStore(STORE_NAME).clear()
      await transactionDone(transaction)
    } finally {
      database.close()
    }
  } catch {
    // Nothing to clear when the database cannot be opened.
  }
}
