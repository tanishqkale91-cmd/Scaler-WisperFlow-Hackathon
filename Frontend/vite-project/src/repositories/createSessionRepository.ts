import { migrateLegacyStorage, type MigrationResult } from '../persistence/migrateLegacyStorage'
import { openBhashiniDatabase, readMeta, type PersistenceGrant } from '../persistence/db'
import { IndexedDbSessionRepository } from './indexedDbSessionRepository'
import { LocalStorageSessionRepository, MemorySessionRepository } from './fallbackSessionRepository'
import type { SessionRepository } from './sessionRepository'

export async function createSessionRepository(): Promise<SessionRepository> {
  let database: IDBDatabase
  try {
    database = await openBhashiniDatabase()
  } catch {
    try {
      const localStorage = new LocalStorageSessionRepository()
      const readable = await localStorage.list()
      if (readable.success) return localStorage
    } catch { /* Continue to in-memory storage when browser storage is unavailable. */ }
    return new MemorySessionRepository()
  }

  let migration: MigrationResult | null = null
  let migrationError = false
  try { migration = await migrateLegacyStorage(database) }
  catch { migrationError = true }
  try {
    let persist: PersistenceGrant = 'unknown'
    try {
      const stored = await readMeta<PersistenceGrant>(database, 'storage-persist-request')
      if (stored === 'granted' || stored === 'denied' || stored === 'unsupported' || stored === 'unknown') persist = stored
    } catch { /* Unknown persistence is reported conservatively. */ }
    const repo = new IndexedDbSessionRepository(database, {
      kind: 'indexeddb', persist,
      migration: migration?.migrated && migration.skippedCount > 0 ? { imported: migration.imports.length, skipped: migration.skippedCount } : null,
      migrationError,
      notice: null,
    })
    return repo
  } catch { return new IndexedDbSessionRepository(database, { kind: 'indexeddb', persist: 'unknown', migration: null, migrationError, notice: null }) }
}
