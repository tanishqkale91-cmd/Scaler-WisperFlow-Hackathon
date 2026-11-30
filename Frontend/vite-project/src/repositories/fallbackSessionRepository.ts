import { normalizeNegotiationSession } from '../types/session'
import type { NegotiationSession, RepositoryResult } from '../types/session'
import type { RepositoryMetadata } from '../persistence/db'
import { BaseSessionRepository, metadataFor, resultError, type SessionTransform } from './sessionRepository'

export const LEGACY_STORAGE_KEY = 'bhashini.negotiation-sessions.v1'

abstract class RecordArrayRepository extends BaseSessionRepository {
  protected constructor(metadata: RepositoryMetadata) { super(metadata) }
  protected abstract getRawRecords(): unknown[]
  protected abstract setRawRecords(records: unknown[]): void

  protected async create(session: NegotiationSession): Promise<RepositoryResult<NegotiationSession>> {
    try {
      const records = this.getRawRecords()
      if (records.some((record) => normalizeNegotiationSession(record)?.id === session.id)) return { success: false, error: 'This negotiation already exists on this device.' }
      records.push(session)
      this.setRawRecords(records)
      return { success: true, value: session }
    } catch (error) { return resultError(error) }
  }
  protected async read(id: string): Promise<RepositoryResult<NegotiationSession | null>> {
    try { return { success: true, value: this.getRawRecords().map(normalizeNegotiationSession).find((session) => session?.id === id) ?? null } }
    catch (error) { return { success: false, error: error instanceof Error ? error.message : 'Could not read this negotiation from this device.' } }
  }
  protected async readAll(): Promise<RepositoryResult<NegotiationSession[]>> {
    try { return { success: true, value: this.getRawRecords().map(normalizeNegotiationSession).filter((session): session is NegotiationSession => session !== null) } }
    catch (error) { return { success: false, error: error instanceof Error ? error.message : 'Could not read negotiations from this device.' } }
  }
  protected async update<T>(id: string, transform: SessionTransform<T>): Promise<RepositoryResult<T>> {
    try {
      const records = this.getRawRecords()
      const index = records.findIndex((record) => normalizeNegotiationSession(record)?.id === id)
      if (index < 0) return { success: false, error: 'This negotiation could not be found on this device.' }
      const current = normalizeNegotiationSession(records[index])
      if (!current) return { success: false, error: 'This negotiation could not be read on this device.' }
      const result = transform(current)
      if (!result.success) return result
      if (result.value.write !== false) {
        records[index] = result.value.session
        this.setRawRecords(records)
      }
      return { success: true, value: result.value.value }
    } catch (error) { return resultError(error) }
  }
  protected async remove(id: string): Promise<RepositoryResult<void>> {
    try {
      const records = this.getRawRecords()
      const filtered = records.filter((record) => normalizeNegotiationSession(record)?.id !== id)
      if (filtered.length === records.length) return { success: false, error: 'This negotiation could not be found on this device.' }
      this.setRawRecords(filtered)
      return { success: true, value: undefined }
    } catch (error) { return resultError(error) }
  }
}

export class LocalStorageSessionRepository extends RecordArrayRepository {
  constructor() { super(metadataFor('localstorage')) }
  protected getRawRecords(): unknown[] {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY)
    if (raw === null) return []
    try { const value: unknown = JSON.parse(raw); return Array.isArray(value) ? value : [value] }
    catch { return [raw] }
  }
  protected setRawRecords(records: unknown[]): void { window.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(records)) }
}

export class MemorySessionRepository extends RecordArrayRepository {
  private records: unknown[] = []
  constructor() { super(metadataFor('memory')) }
  protected getRawRecords(): unknown[] { return [...this.records] }
  protected setRawRecords(records: unknown[]): void { this.records = [...records] }
}
