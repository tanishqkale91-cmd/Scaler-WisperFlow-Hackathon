import type { MessageAiPatch } from '../types/analysis'
import type { Deal, DealTerms, TermFieldName, TermTranslation } from '../types/deal'
import type { MessageDraft, NegotiationMessage, NegotiationSession, RepositoryResult, SessionStateUpdate, Speaker } from '../types/session'
import type { PersistenceGrant, RepositoryMetadata, MetadataListener } from '../persistence/db'
import type { SessionSummary } from '../persistence/historySummary'
import { summarizeSession, orderSessionSummaries } from '../persistence/historySummary'
import { buildDealDraft, recordDealConfirmation, rejectDeal, requestDealChanges, updateDealTerms } from '../features/deal/dealLogic'

export type SessionTransform<T> = (current: NegotiationSession) => RepositoryResult<{ session: NegotiationSession; value: T; write?: boolean }>

export interface SessionRepository {
  save(session: NegotiationSession): Promise<RepositoryResult<NegotiationSession>>
  getById(id: string): Promise<RepositoryResult<NegotiationSession | null>>
  list(): Promise<RepositoryResult<NegotiationSession[]>>
  listSessionSummaries(): Promise<RepositoryResult<SessionSummary[]>>
  appendMessage(sessionId: string, draft: MessageDraft): Promise<RepositoryResult<NegotiationMessage>>
  updateSessionState(sessionId: string, update: SessionStateUpdate): Promise<RepositoryResult<NegotiationSession>>
  updateMessageAi(sessionId: string, messageId: string, patch: MessageAiPatch): Promise<RepositoryResult<NegotiationMessage>>
  applyMessageSyncResult(sessionId: string, messageId: string, patch: MessageAiPatch): Promise<RepositoryResult<boolean>>
  finishAndCreateDeal(sessionId: string): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>>
  createDealDraft(sessionId: string): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>>
  updateDealTerms(sessionId: string, terms: DealTerms, actor: Speaker): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>>
  updateDealTranslations(sessionId: string, updates: Partial<Record<TermFieldName, TermTranslation>>): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>>
  applyTermTranslationIfPending(sessionId: string, field: TermFieldName, expectedText: string, expectedLanguage: string, translation: TermTranslation): Promise<RepositoryResult<boolean>>
  confirmDeal(sessionId: string, actor: Speaker): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>>
  requestDealChanges(sessionId: string, actor: Speaker, note: string): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>>
  rejectDeal(sessionId: string, actor: Speaker): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>>
  deleteSession(id: string): Promise<RepositoryResult<void>>
  getMetadata(): RepositoryMetadata
  subscribeMetadata(listener: MetadataListener): () => void
}

export abstract class BaseSessionRepository implements SessionRepository {
  private readonly listeners = new Set<MetadataListener>()
  protected metadata: RepositoryMetadata

  protected constructor(metadata: RepositoryMetadata) { this.metadata = metadata }
  protected abstract create(session: NegotiationSession): Promise<RepositoryResult<NegotiationSession>>
  protected abstract read(id: string): Promise<RepositoryResult<NegotiationSession | null>>
  protected abstract readAll(): Promise<RepositoryResult<NegotiationSession[]>>
  protected abstract update<T>(id: string, transform: SessionTransform<T>): Promise<RepositoryResult<T>>
  protected abstract remove(id: string): Promise<RepositoryResult<void>>
  protected async didWrite(): Promise<void> {}

  getMetadata(): RepositoryMetadata { return { ...this.metadata, migration: this.metadata.migration ? { ...this.metadata.migration } : null } }
  subscribeMetadata(listener: MetadataListener): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener) }
  protected publishMetadata(next: RepositoryMetadata): void { this.metadata = next; this.listeners.forEach((listener) => listener(this.getMetadata())) }
  protected async afterWrite<T>(result: RepositoryResult<T>): Promise<RepositoryResult<T>> { if (result.success) await this.didWrite(); return result }

  async save(session: NegotiationSession): Promise<RepositoryResult<NegotiationSession>> { return this.afterWrite(await this.create(session)) }
  getById(id: string): Promise<RepositoryResult<NegotiationSession | null>> { return this.read(id) }
  list(): Promise<RepositoryResult<NegotiationSession[]>> { return this.readAll() }
  async listSessionSummaries(): Promise<RepositoryResult<SessionSummary[]>> {
    const result = await this.readAll()
    return result.success ? { success: true, value: orderSessionSummaries(result.value.map(summarizeSession)) } : result
  }

  async appendMessage(sessionId: string, draft: MessageDraft): Promise<RepositoryResult<NegotiationMessage>> {
    const text = draft.originalText.trim()
    if (!text || text.length > 500) return { success: false, error: 'Enter a message of 1 to 500 characters.' }
    const id = createMessageId()
    const createdAt = new Date().toISOString()
    return this.afterWrite(await this.update(sessionId, (current) => {
      if (current.status !== 'active') return { success: false, error: 'This negotiation is not active.' }
      const message: NegotiationMessage = {
        ...draft, id, sequence: current.messages.reduce((max, item) => Math.max(max, item.sequence), 0) + 1,
        originalText: text, createdAt,
      }
      return { success: true, value: { session: { ...current, messages: [...current.messages, message], activeSpeaker: draft.speaker === 'buyer' ? 'seller' : 'buyer', updatedAt: message.createdAt }, value: message } }
    }))
  }

  async updateSessionState(sessionId: string, update: SessionStateUpdate): Promise<RepositoryResult<NegotiationSession>> {
    const now = new Date().toISOString()
    return this.afterWrite(await this.update(sessionId, (current) => {
      const session = { ...current, ...update, updatedAt: now }
      return { success: true, value: { session, value: session } }
    }))
  }

  async updateMessageAi(sessionId: string, messageId: string, patch: MessageAiPatch): Promise<RepositoryResult<NegotiationMessage>> {
    const now = new Date().toISOString()
    return this.afterWrite(await this.update(sessionId, (current) => {
      const message = current.messages.find((entry) => entry.id === messageId)
      if (!message) return { success: false, error: 'This message could not be found on this device.' }
      const updatedMessage = { ...message, ...patch }
      const session = { ...current, messages: current.messages.map((entry) => entry.id === messageId ? updatedMessage : entry), updatedAt: now }
      return { success: true, value: { session, value: updatedMessage } }
    }))
  }

  async applyMessageSyncResult(sessionId: string, messageId: string, patch: MessageAiPatch): Promise<RepositoryResult<boolean>> {
    const now = new Date().toISOString()
    return this.afterWrite(await this.update(sessionId, (current) => {
      const message = current.messages.find((entry) => entry.id === messageId)
      if (!message) return { success: true, value: { session: current, value: false, write: false } }
      const eligibleTranslation = isEligiblePending(message.translation)
      const eligibleAnalysis = isEligiblePending(message.analysis)
      const nextTranslation = patch.translation && eligibleTranslation ? patch.translation : message.translation
      const nextAnalysis = patch.analysis && eligibleAnalysis ? patch.analysis : message.analysis
      if (nextTranslation === message.translation && nextAnalysis === message.analysis) return { success: true, value: { session: current, value: false, write: false } }
      const updatedMessage = { ...message, ...(nextTranslation ? { translation: nextTranslation } : {}), ...(nextAnalysis ? { analysis: nextAnalysis } : {}) }
      return { success: true, value: { session: { ...current, messages: current.messages.map((entry) => entry.id === messageId ? updatedMessage : entry), updatedAt: now }, value: true } }
    }))
  }

  async finishAndCreateDeal(sessionId: string): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>> {
    const now = new Date().toISOString()
    const dealId = createDealId()
    return this.afterWrite(await this.update(sessionId, (current) => {
      const deal = current.deal ?? buildDealDraft(current, now, dealId)
      const session = { ...current, status: 'ended' as const, deal, updatedAt: now }
      return { success: true, value: { session, value: { session, deal }, write: session !== current } }
    }))
  }

  async createDealDraft(sessionId: string): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>> {
    const now = new Date().toISOString()
    const dealId = createDealId()
    return this.afterWrite(await this.update(sessionId, (current) => {
      if (current.status !== 'ended') return { success: false, error: 'Finish the conversation before reviewing a deal.' }
      const deal = current.deal ?? buildDealDraft(current, now, dealId)
      const session = current.deal ? current : { ...current, deal, updatedAt: now }
      return { success: true, value: { session, value: { session, deal } } }
    }))
  }

  async updateDealTerms(sessionId: string, terms: DealTerms, actor: Speaker): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>> {
    const now = new Date().toISOString()
    return this.updateDeal(sessionId, (deal) => updateDealTerms(deal, terms, actor, now))
  }
  async updateDealTranslations(sessionId: string, updates: Partial<Record<TermFieldName, TermTranslation>>): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>> {
    const now = new Date().toISOString()
    return this.updateDeal(sessionId, (deal) => ({ success: true, deal: withTranslations(deal, updates, now) }))
  }
  async applyTermTranslationIfPending(sessionId: string, field: TermFieldName, expectedText: string, expectedLanguage: string, translation: TermTranslation): Promise<RepositoryResult<boolean>> {
    const now = new Date().toISOString()
    return this.afterWrite(await this.update(sessionId, (session) => {
      const term = session.deal?.terms[field]
      if (!session.deal || !term || term.text !== expectedText || term.languageCode !== expectedLanguage || !isEligiblePending(term.translation)) return { success: true, value: { session, value: false, write: false } }
      const deal = withTranslations(session.deal, { [field]: translation }, now)
      return { success: true, value: { session: { ...session, deal, updatedAt: deal.updatedAt }, value: true } }
    }))
  }
  async confirmDeal(sessionId: string, actor: Speaker): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>> { const now = new Date().toISOString(); return this.updateDeal(sessionId, (deal) => recordDealConfirmation(deal, actor, now)) }
  async requestDealChanges(sessionId: string, actor: Speaker, note: string): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>> { const now = new Date().toISOString(); return this.updateDeal(sessionId, (deal) => requestDealChanges(deal, actor, note, now)) }
  async rejectDeal(sessionId: string, actor: Speaker): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>> { const now = new Date().toISOString(); return this.updateDeal(sessionId, (deal) => rejectDeal(deal, actor, now)) }
  deleteSession(id: string): Promise<RepositoryResult<void>> { return this.remove(id) }

  private async updateDeal(sessionId: string, transition: (deal: Deal) => { success: true; deal: Deal } | { success: false; error: string }): Promise<RepositoryResult<{ session: NegotiationSession; deal: Deal }>> {
    return this.afterWrite(await this.update(sessionId, (current) => {
      if (!current.deal) return { success: false, error: 'No deal draft exists for this negotiation.' }
      const result = transition(current.deal)
      if (!result.success) return result
      const session = { ...current, deal: result.deal, updatedAt: result.deal.updatedAt }
      return { success: true, value: { session, value: { session, deal: result.deal } } }
    }))
  }
}

export function isEligiblePending(value: { status: string; errorCode?: string | null } | undefined): boolean {
  return value === undefined || value.status === 'pending' || (value.status === 'failed' && value.errorCode === 'offline')
}

function withTranslations(deal: Deal, updates: Partial<Record<TermFieldName, TermTranslation>>, now: string): Deal {
  const terms = { ...deal.terms }
  for (const [field, translation] of Object.entries(updates) as [TermFieldName, TermTranslation][]) {
    const term = terms[field]
    if (term && translation) terms[field] = { ...term, translation }
  }
  return { ...deal, terms, updatedAt: now }
}

export function resultError<T>(error: unknown, fallback = 'Could not save on this device. Storage may be full.'): RepositoryResult<T> {
  return { success: false, error: error instanceof Error ? error.message : fallback }
}

export function metadataFor(kind: RepositoryMetadata['kind'], persist: PersistenceGrant = 'unknown', migration: RepositoryMetadata['migration'] = null): RepositoryMetadata {
  const notice = kind === 'localstorage'
    ? 'Your browser is limiting storage. Your negotiations may not be kept after you close this page.'
    : kind === 'memory' ? 'Nothing will be saved.' : null
  return { kind, persist, migration, migrationError: false, notice }
}

function createMessageId(): string { return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}` }
function createDealId(): string { return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `deal-${Date.now()}-${Math.random().toString(36).slice(2)}` }
