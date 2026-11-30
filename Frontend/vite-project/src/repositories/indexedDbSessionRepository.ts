import { normalizeNegotiationSession } from '../types/session'
import type { NegotiationSession, RepositoryResult } from '../types/session'
import { readSession, readSessions, requestPersistentStorageOnce, runTransaction, SESSION_STORE, storageError, updateSession, type RepositoryMetadata } from '../persistence/db'
import { BaseSessionRepository, type SessionTransform } from './sessionRepository'

export class IndexedDbSessionRepository extends BaseSessionRepository {
  private readonly database: IDBDatabase
  constructor(database: IDBDatabase, metadata: RepositoryMetadata) { super(metadata); this.database = database }

  protected async create(session: NegotiationSession): Promise<RepositoryResult<NegotiationSession>> {
    try {
      return await runTransaction(this.database, SESSION_STORE, 'readwrite', (transaction, setResult) => {
        const store = transaction.objectStore(SESSION_STORE)
        const request = store.get(session.id)
        request.onsuccess = () => {
          if (request.result !== undefined) { setResult({ success: false, error: 'This negotiation already exists on this device.' }); return }
          store.put(session)
          setResult({ success: true, value: session })
        }
      })
    } catch (error) { return { success: false, error: storageError(error) }
    }
  }

  protected async read(id: string): Promise<RepositoryResult<NegotiationSession | null>> {
    try { return { success: true, value: await readSession(this.database, id) } }
    catch (error) { return { success: false, error: storageError(error, 'read') } }
  }

  protected async readAll(): Promise<RepositoryResult<NegotiationSession[]>> {
    try { return { success: true, value: await readSessions(this.database) } }
    catch (error) { return { success: false, error: storageError(error, 'read') } }
  }

  protected async update<T>(id: string, transform: SessionTransform<T>): Promise<RepositoryResult<T>> {
    try { return await updateSession(this.database, id, transform) }
    catch (error) { return { success: false, error: storageError(error) } }
  }

  protected async remove(id: string): Promise<RepositoryResult<void>> {
    try {
      return await runTransaction(this.database, SESSION_STORE, 'readwrite', (transaction, setResult) => {
        const store = transaction.objectStore(SESSION_STORE)
        const request = store.get(id)
        request.onsuccess = () => {
          if (!normalizeNegotiationSession(request.result)) { setResult({ success: false, error: 'This negotiation could not be found on this device.' }); return }
          store.delete(id)
          setResult({ success: true, value: undefined })
        }
      })
    } catch (error) { return { success: false, error: storageError(error) }
    }
  }

  protected async didWrite(): Promise<void> {
    try {
      const persist = await requestPersistentStorageOnce(this.database, (status) => this.publishMetadata({ ...this.metadata, persist: status }))
      if (persist !== this.metadata.persist) this.publishMetadata({ ...this.metadata, persist })
    } catch { /* Persistence metadata is advisory; the completed session write remains durable in IndexedDB. */ }
  }
}
