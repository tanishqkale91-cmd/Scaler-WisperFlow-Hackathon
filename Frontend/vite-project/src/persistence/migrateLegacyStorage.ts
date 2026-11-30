import { META_STORE, SESSION_STORE, runTransaction } from './db'
import type { MigrationPlan } from './migration'
import { planLegacyMigration } from './migration'

export const LEGACY_SESSION_KEY = 'bhashini.negotiation-sessions.v1'
const MIGRATION_KEY = 'legacy-localstorage-migration-v1'

export interface MigrationResult extends MigrationPlan { migrated: boolean }

function readLegacyRecords(): unknown[] {
  let raw: string | null
  try { raw = window.localStorage.getItem(LEGACY_SESSION_KEY) } catch { return [] }
  if (raw === null) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : [parsed]
  } catch { return [raw] }
}

/** Reads localStorage before opening the transaction. All IndexedDB changes are request callbacks in one transaction. */
export async function migrateLegacyStorage(database: IDBDatabase): Promise<MigrationResult> {
  const legacyRecords = readLegacyRecords()
  return runTransaction(database, [SESSION_STORE, META_STORE], 'readwrite', (transaction, setResult) => {
    const meta = transaction.objectStore(META_STORE)
    const existingMigration = meta.get(MIGRATION_KEY)
    existingMigration.onsuccess = () => {
      if (existingMigration.result) {
        const saved = existingMigration.result.value as MigrationPlan
        setResult({ ...saved, migrated: false })
        return
      }
      const sessions = transaction.objectStore(SESSION_STORE)
      const all = sessions.getAll()
      all.onsuccess = () => {
        const existingIds = (all.result as Array<{ id?: unknown }>).flatMap((record) => typeof record.id === 'string' ? [record.id] : [])
        const plan = planLegacyMigration(legacyRecords, existingIds)
        for (const session of plan.imports) sessions.put(session)
        meta.put({ key: MIGRATION_KEY, value: plan })
        setResult({ ...plan, migrated: true })
      }
    }
  })
}
