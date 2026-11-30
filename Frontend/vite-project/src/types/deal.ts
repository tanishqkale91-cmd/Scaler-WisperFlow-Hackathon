import type { LanguageCode, Speaker } from './session'
import type { UnitCode } from '../config/units'

export type DealStatus = 'draft' | 'awaiting_buyer' | 'awaiting_seller' | 'confirmed' | 'changes_requested' | 'rejected'
export type FieldSource = { kind: 'setup' } | { kind: 'conversation'; messageId: string } | { kind: 'manual' }
export type TermFieldName = 'quality' | 'payment' | 'delivery' | 'discounts' | 'additional'

export interface DealPrice { value: string | null; source: FieldSource | null }
export interface TextTerm {
  text: string
  languageCode: LanguageCode
  source: FieldSource
  translation?: TermTranslation
}
export interface TermTranslation {
  status: 'pending' | 'done' | 'failed' | 'not_needed'
  text: string | null
  targetLanguageCode: LanguageCode
  provider: 'sarvam' | 'demo' | null
  simulated: boolean
  errorCode: string | null
}
export interface DealTerms {
  product: { value: string; source: FieldSource }
  quantity: { value: string; source: FieldSource }
  unit: { value: UnitCode; source: FieldSource }
  pricePerUnit: DealPrice
  quality: TextTerm | null
  payment: TextTerm | null
  delivery: TextTerm | null
  discounts: TextTerm | null
  additional: TextTerm | null
}
export interface Confirmation { by: Speaker; at: string; termsVersion: number; termsSnapshot: string }
export type DealEvent =
  | { type: 'draft_created'; actor: 'system'; at: string }
  | { type: 'terms_edited'; actor: Speaker; at: string; version: number }
  | { type: 'confirmations_cleared'; actor: Speaker; at: string; cleared: Speaker[]; reason: 'terms_edited' }
  | { type: 'confirmation_recorded'; actor: Speaker; at: string; version: number }
  | { type: 'confirmed'; actor: 'system'; at: string; version: number }
  | { type: 'changes_requested'; actor: Speaker; at: string; note: string | null }
  | { type: 'rejected'; actor: Speaker; at: string }

export interface Deal {
  id: string
  sessionId: string
  version: number
  createdAt: string
  updatedAt: string
  terms: DealTerms
  confirmations: { buyer: Confirmation | null; seller: Confirmation | null }
  changeRequest: { by: Speaker; note: string | null; at: string } | null
  rejection: { by: Speaker; at: string } | null
  history: DealEvent[]
}

export interface OfferHint { speaker: Speaker; amount: number; unit: string | null; messageId: string; evidence: string; verified: true }
export interface TermSuggestion { kind: TermFieldName; text: string; languageCode: LanguageCode; messageId: string; speaker: Speaker; verified: true }
export interface DealDraftContext { offerHints: OfferHint[]; termSuggestions: TermSuggestion[]; acceptanceMessages: { messageId: string; sequence: number; speaker: Speaker }[]; clarificationMessages: { messageId: string; sequence: number }[]; hasUnitMismatch: boolean }

export interface DealEditorValues {
  product: string
  quantity: string
  unit: UnitCode
  pricePerUnit: string
  quality: string
  payment: string
  delivery: string
  discounts: string
  additional: string
  productSource: FieldSource
  quantitySource: FieldSource
  unitSource: FieldSource
  priceSource: FieldSource | null
  termSources: Partial<Record<TermFieldName, FieldSource>>
  termLanguages: Partial<Record<TermFieldName, LanguageCode>>
}

export interface DealValidationErrors { [field: string]: string }
