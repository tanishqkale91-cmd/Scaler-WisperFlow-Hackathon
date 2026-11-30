import type { UnitCode } from '../config/units'
import { units } from '../config/units'
import { supportedLanguages } from '../config/languages'
import type { MessageAnalysis, MessageTranslation } from './analysis'
import type { Deal } from './deal'
import { validDealRecord } from '../features/deal/dealLogic'

export type LanguageCode = (typeof supportedLanguages)[number]['code']
export type StartingPriceSource = 'buyer' | 'seller'
export type SessionStatus = 'active' | 'paused' | 'ended'
export type Speaker = 'buyer' | 'seller'
export type InputMethod = 'voice' | 'text'

export interface NegotiationMessage {
  id: string
  sequence: number
  speaker: Speaker
  originalText: string
  originalLanguageCode: LanguageCode
  inputMethod: InputMethod
  createdAt: string
  translation?: MessageTranslation
  analysis?: MessageAnalysis
  dismissedItemIds?: string[]
}

export interface MessageDraft {
  speaker: Speaker
  originalText: string
  originalLanguageCode: LanguageCode
  inputMethod: InputMethod
}

export interface NegotiationSession {
  id: string
  createdAt: string
  updatedAt: string
  buyer: { name: string | null; languageCode: LanguageCode }
  seller: { name: string | null; languageCode: LanguageCode }
  item: { product: string; quantity: number; unit: UnitCode }
  startingPrice: {
    amount: number
    currency: 'INR'
    perUnit: true
    source: StartingPriceSource
  } | null
  status: SessionStatus
  activeSpeaker: Speaker
  messages: NegotiationMessage[]
  deal?: Deal
}

export type RepositoryResult<T> =
  | { success: true; value: T }
  | { success: false; error: string }

export interface SessionStateUpdate {
  status?: SessionStatus
  activeSpeaker?: Speaker
}

export function isNegotiationSession(value: unknown): value is NegotiationSession {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  const buyer = candidate.buyer
  const seller = candidate.seller
  const item = candidate.item
  const price = candidate.startingPrice
  const languageCodes: readonly string[] = supportedLanguages.map((language) => language.code)
  const unitCodes: readonly string[] = units.map((unit) => unit.code)

  if (
    typeof candidate.id !== 'string' || candidate.id.length === 0 ||
    typeof candidate.createdAt !== 'string' || Number.isNaN(Date.parse(candidate.createdAt)) ||
    typeof candidate.updatedAt !== 'string' || Number.isNaN(Date.parse(candidate.updatedAt)) ||
    typeof buyer !== 'object' || buyer === null ||
    typeof seller !== 'object' || seller === null ||
    typeof item !== 'object' || item === null
  ) return false

  const buyerRecord = buyer as Record<string, unknown>
  const sellerRecord = seller as Record<string, unknown>
  const itemRecord = item as Record<string, unknown>
  if (
    !(buyerRecord.name === null || typeof buyerRecord.name === 'string') ||
    !(sellerRecord.name === null || typeof sellerRecord.name === 'string') ||
    typeof buyerRecord.languageCode !== 'string' || !languageCodes.includes(buyerRecord.languageCode) ||
    typeof sellerRecord.languageCode !== 'string' || !languageCodes.includes(sellerRecord.languageCode) ||
    typeof itemRecord.product !== 'string' || itemRecord.product.length < 1 || itemRecord.product.length > 60 ||
    typeof itemRecord.quantity !== 'number' || !Number.isFinite(itemRecord.quantity) || itemRecord.quantity <= 0 ||
    typeof itemRecord.unit !== 'string' || !unitCodes.includes(itemRecord.unit)
  ) return false

  let validPrice = price === null
  if (typeof price === 'object' && price !== null) {
    const priceRecord = price as Record<string, unknown>
    validPrice = typeof priceRecord.amount === 'number' && Number.isFinite(priceRecord.amount) && priceRecord.amount >= 0 &&
      priceRecord.currency === 'INR' && priceRecord.perUnit === true &&
      (priceRecord.source === 'buyer' || priceRecord.source === 'seller')
  }
  if (!validPrice) return false

  const status = candidate.status ?? 'active'
  const activeSpeaker = candidate.activeSpeaker ?? 'buyer'
  const messages = candidate.messages ?? []
  if ((status !== 'active' && status !== 'paused' && status !== 'ended') ||
    (activeSpeaker !== 'buyer' && activeSpeaker !== 'seller') || !Array.isArray(messages)) return false
  let previousSequence = 0
  for (const message of messages) {
    if (typeof message !== 'object' || message === null) return false
    const entry = message as Record<string, unknown>
    if (typeof entry.id !== 'string' || entry.id.length === 0 ||
      typeof entry.sequence !== 'number' || !Number.isInteger(entry.sequence) || entry.sequence <= previousSequence ||
      (entry.speaker !== 'buyer' && entry.speaker !== 'seller') ||
      typeof entry.originalText !== 'string' || entry.originalText.length === 0 || entry.originalText.length > 500 ||
      typeof entry.originalLanguageCode !== 'string' || !languageCodes.includes(entry.originalLanguageCode) ||
      (entry.inputMethod !== 'voice' && entry.inputMethod !== 'text') ||
      typeof entry.createdAt !== 'string' || Number.isNaN(Date.parse(entry.createdAt))) return false
    if (entry.translation !== undefined && !isMessageTranslation(entry.translation)) return false
    if (entry.analysis !== undefined && !isMessageAnalysis(entry.analysis)) return false
    if (entry.dismissedItemIds !== undefined && (!Array.isArray(entry.dismissedItemIds) || !entry.dismissedItemIds.every((item) => typeof item === 'string'))) return false
    previousSequence = entry.sequence
  }
  return true
}

function isMessageTranslation(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return ['pending', 'done', 'not_needed', 'failed'].includes(String(item.status)) &&
    (item.text === null || typeof item.text === 'string') &&
    typeof item.targetLanguageCode === 'string' && supportedLanguages.some((language) => language.bcp47Tag === item.targetLanguageCode) &&
    (item.provider === null || item.provider === 'sarvam' || item.provider === 'demo') &&
    typeof item.simulated === 'boolean' && (item.errorCode === null || typeof item.errorCode === 'string')
}

function isMessageAnalysis(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return ['pending', 'done', 'unavailable', 'failed'].includes(String(item.status)) &&
    (item.provider === null || item.provider === 'sarvam' || item.provider === 'demo') &&
    typeof item.simulated === 'boolean' && Array.isArray(item.events) && Array.isArray(item.terms) &&
    Array.isArray(item.clarifications) && (item.errorCode === null || typeof item.errorCode === 'string')
}

export function normalizeNegotiationSession(value: unknown): NegotiationSession | null {
  if (!isNegotiationSession(value)) return null
  const candidate = value as NegotiationSession & { deal?: unknown }
  const normalized: NegotiationSession = { ...candidate, status: candidate.status ?? 'active', activeSpeaker: candidate.activeSpeaker ?? 'buyer', messages: candidate.messages ?? [] }
  if (candidate.deal === undefined) delete normalized.deal
  else if (validDealRecord(candidate.deal) && candidate.deal.sessionId === candidate.id) normalized.deal = candidate.deal
  else delete normalized.deal
  return normalized
}

export function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256)
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
