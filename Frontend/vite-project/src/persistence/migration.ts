import { normalizeNegotiationSession } from '../types/session'
import type { NegotiationSession } from '../types/session'

export interface MigrationPlan {
  imports: NegotiationSession[]
  invalidCount: number
  duplicateCount: number
  skippedCount: number
}

/** Purely plans imports. The repository executes this plan in one IDB transaction. */
export function planLegacyMigration(records: readonly unknown[], existingIds: readonly string[]): MigrationPlan {
  const existing = new Set(existingIds)
  const imports: NegotiationSession[] = []
  let invalidCount = 0
  let duplicateCount = 0
  for (const record of records) {
    const normalized = normalizeNegotiationSession(record)
    if (!normalized) { invalidCount += 1; continue }
    if (existing.has(normalized.id)) { duplicateCount += 1; continue }
    existing.add(normalized.id)
    imports.push(normalized)
  }
  return { imports, invalidCount, duplicateCount, skippedCount: invalidCount + duplicateCount }
}
