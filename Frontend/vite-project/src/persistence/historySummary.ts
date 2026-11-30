import { deriveDealStatus } from '../features/deal/dealLogic'
import type { DealStatus } from '../types/deal'
import type { NegotiationSession, SessionStatus } from '../types/session'

export interface SessionSummary {
  id: string
  updatedAt: string
  product: string
  quantity: number
  unit: string
  buyerName: string | null
  sellerName: string | null
  buyerLanguage: string
  sellerLanguage: string
  messageCount: number
  status: SessionStatus
  dealStatus: DealStatus | null
}

export function summarizeSession(session: NegotiationSession): SessionSummary {
  return {
    id: session.id, updatedAt: session.updatedAt, product: session.item.product, quantity: session.item.quantity, unit: session.item.unit,
    buyerName: session.buyer.name, sellerName: session.seller.name, buyerLanguage: session.buyer.languageCode,
    sellerLanguage: session.seller.languageCode, messageCount: session.messages.length, status: session.status,
    dealStatus: session.deal ? deriveDealStatus(session.deal) : null,
  }
}

export function orderSessionSummaries(summaries: readonly SessionSummary[]): SessionSummary[] {
  return [...summaries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id))
}
