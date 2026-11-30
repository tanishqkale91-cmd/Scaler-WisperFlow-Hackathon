import { normalizeNegotiationSession } from '../types/session'
import type { NegotiationSession, RepositoryResult } from '../types/session'

export const DATABASE_NAME = 'bhashini'
export const DATABASE_VERSION = 1
export const SESSION_STORE = 'sessions'
export const META_STORE = 'meta'

export type PersistenceGrant = 'unknown' | 'granted' | 'denied' | 'unsupported'
export interface RepositoryMetadata {
  kind: 'indexeddb' | 'localstorage' | 'memory'
  persist: PersistenceGrant
  migration: { imported: number; skipped: number } | null
  migrationError: boolean
  notice: string | null
}
export type MetadataListener = (metadata: RepositoryMetadata) => void

export function storageError(error: unknown, operation: 'read' | 'save' = 'save'): string {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') return 'Could not save on this device. Storage may be full.'
  return operation === 'save' ? 'Could not save on this device. Storage may be full.' : 'Could not read this negotiation from this device.'
}

export function openBhashiniDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB is not available.')); return }
    let settled = false
    let request: IDBOpenDBRequest
    try { request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION) }
    catch (error) { reject(error); return }
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(SESSION_STORE)) {
        const store = database.createObjectStore(SESSION_STORE, { keyPath: 'id' })
        store.createIndex('updatedAt', 'updatedAt', { unique: false })
      } else {
        const store = request.transaction?.objectStore(SESSION_STORE)
        if (store && !store.indexNames.contains('updatedAt')) store.createIndex('updatedAt', 'updatedAt', { unique: false })
      }
      if (!database.objectStoreNames.contains(META_STORE)) database.createObjectStore(META_STORE, { keyPath: 'key' })
    }
    request.onblocked = () => {
      if (settled) return
      settled = true
      reject(new Error('Database upgrade is blocked by another tab. Close or refresh older BHASHINI tabs and try again.'))
    }
    request.onerror = () => {
      if (settled) return
      settled = true
      reject(request.error ?? new Error('Could not open IndexedDB.'))
    }
    request.onsuccess = () => {
      const database = request.result
      database.onversionchange = () => database.close()
      if (settled) { database.close(); return }
      settled = true
      resolve(database)
    }
  })
}

export function runTransaction<T>(database: IDBDatabase, stores: string | string[], mode: IDBTransactionMode, action: (transaction: IDBTransaction, setResult: (value: T) => void) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    let transaction: IDBTransaction
    try { transaction = database.transaction(stores, mode) }
    catch (error) { reject(error); return }
    let result: T
    let hasResult = false
    let settled = false
    const finishError = (error: unknown) => {
      if (settled) return
      settled = true
      reject(error)
    }
    const setResult = (value: T) => { result = value; hasResult = true }
    transaction.oncomplete = () => {
      if (settled) return
      settled = true
      if (hasResult) resolve(result)
      else reject(new Error('Storage transaction completed without a result.'))
    }
    transaction.onerror = () => finishError(transaction.error ?? new Error('Storage transaction failed.'))
    transaction.onabort = () => finishError(transaction.error ?? new Error('Storage transaction was aborted.'))
    try { action(transaction, setResult) }
    catch (error) {
      try { transaction.abort() } catch { finishError(error) }
      finishError(error)
    }
  })
}

export function updateSession<T>(database: IDBDatabase, id: string, transform: (current: NegotiationSession) => RepositoryResult<{ session: NegotiationSession; value: T; write?: boolean }>): Promise<RepositoryResult<T>> {
  return runTransaction(database, SESSION_STORE, 'readwrite', (transaction, setResult) => {
    const store = transaction.objectStore(SESSION_STORE)
    const request = store.get(id)
    request.onsuccess = () => {
      const current = normalizeNegotiationSession(request.result)
      if (!current) { setResult({ success: false, error: 'This negotiation could not be found on this device.' }); return }
      const transformed = transform(current)
      if (!transformed.success) { setResult(transformed); return }
      if (transformed.value.write !== false) store.put(transformed.value.session)
      setResult({ success: true, value: transformed.value.value })
    }
  })
}

export async function readSession(database: IDBDatabase, id: string): Promise<NegotiationSession | null> {
  return runTransaction(database, SESSION_STORE, 'readonly', (transaction, setResult) => {
    const request = transaction.objectStore(SESSION_STORE).get(id)
    request.onsuccess = () => setResult(normalizeNegotiationSession(request.result))
  })
}

export async function readSessions(database: IDBDatabase): Promise<NegotiationSession[]> {
  return runTransaction(database, SESSION_STORE, 'readonly', (transaction, setResult) => {
    const request = transaction.objectStore(SESSION_STORE).getAll()
    request.onsuccess = () => setResult((request.result as unknown[]).map(normalizeNegotiationSession).filter((item): item is NegotiationSession => item !== null))
  })
}

export async function readMeta<T>(database: IDBDatabase, key: string): Promise<T | undefined> {
  return runTransaction(database, META_STORE, 'readonly', (transaction, setResult) => {
    const request = transaction.objectStore(META_STORE).get(key)
    request.onsuccess = () => setResult(request.result?.value as T | undefined)
  })
}

export async function writeMeta(database: IDBDatabase, key: string, value: unknown): Promise<void> {
  await runTransaction(database, META_STORE, 'readwrite', (transaction, setResult) => {
    transaction.objectStore(META_STORE).put({ key, value })
    setResult(undefined)
  })
}

export async function requestPersistentStorageOnce(database: IDBDatabase, onStatus: (status: PersistenceGrant) => void): Promise<PersistenceGrant> {
  const markerKey = 'storage-persist-request'
  const claim = await runTransaction<{ claimed: boolean; status: PersistenceGrant }>(database, META_STORE, 'readwrite', (transaction, setResult) => {
    const store = transaction.objectStore(META_STORE)
    const request = store.get(markerKey)
    request.onsuccess = () => {
      if (request.result) { setResult({ claimed: false, status: request.result.value as PersistenceGrant }); return }
      const supported = typeof navigator !== 'undefined' && Boolean(navigator.storage && navigator.storage.persist)
      const status: PersistenceGrant = supported ? 'unknown' : 'unsupported'
      store.put({ key: markerKey, value: status })
      setResult({ claimed: true, status })
    }
  })
  if (!claim.claimed) return claim.status
  let status = claim.status
  if (status !== 'unsupported') {
    try { status = await navigator.storage.persist() ? 'granted' : 'denied' }
    catch { status = 'denied' }
    try { await writeMeta(database, markerKey, status) } catch { /* Keep the durable request marker; do not ask repeatedly. */ }
  }
  onStatus(status)
  return status
}

export function resultAfterRead<T>(value: T): RepositoryResult<T> { return { success: true, value } }
