export type AIProviderName = 'sarvam' | 'demo'
export type TranslationStatus = 'pending' | 'done' | 'not_needed' | 'failed'
export type AnalysisStatus = 'pending' | 'done' | 'unavailable' | 'failed'
export type AnalysisEventType = 'price_proposal' | 'acceptance' | 'rejection' | 'conditional_acceptance' | 'change_request' | 'question' | 'other'
export type AnalysisTermKind = 'quality' | 'payment' | 'delivery' | 'discount' | 'condition' | 'other'
export type ClarificationCode = 'ambiguous_price_basis' | 'ambiguous_quantity' | 'unclear_acceptance' | 'unit_mismatch' | 'unclear_reference'

export interface AnalysisEvent {
  type: AnalysisEventType
  amount: number | null
  unit: string | null
  evidence: string
  verified: boolean
  confidence: 'low' | 'medium' | 'high'
}

export interface AnalysisTerm {
  kind: AnalysisTermKind
  evidence: string
  verified: boolean
}

export interface MessageTranslation {
  status: TranslationStatus
  text: string | null
  targetLanguageCode: ApiLanguageCode
  provider: AIProviderName | null
  simulated: boolean
  errorCode: string | null
}

export interface MessageAnalysis {
  status: AnalysisStatus
  provider: AIProviderName | null
  simulated: boolean
  events: AnalysisEvent[]
  terms: AnalysisTerm[]
  clarifications: ClarificationCode[]
  errorCode: string | null
}

export interface MessageAiPatch {
  translation?: MessageTranslation
  analysis?: MessageAnalysis
  dismissedItemIds?: string[]
}

export interface HealthResponse {
  status: 'ok' | 'healthy'
  mode: AIProviderName | null
  translateModel: string | null
  chatModel: string | null
}

export interface AnalyzeMessageRequest {
  messageId: string
  speaker: 'buyer' | 'seller'
  text: string
  sourceLanguageCode: ApiLanguageCode
  targetLanguageCode: ApiLanguageCode
  session: {
    product: string
    quantity: number
    unit: string
    startingPrice: { amount: number; source: 'buyer' | 'seller' } | null
  }
  recentMessages: { speaker: 'buyer' | 'seller'; text: string; languageCode: ApiLanguageCode }[]
}

export interface AnalyzeMessageResponse {
  messageId: string
  mode: AIProviderName | null
  translation: Omit<MessageTranslation, 'status'> & { status: Exclude<TranslationStatus, 'pending'> }
  analysis: Omit<MessageAnalysis, 'status'> & { status: Exclude<AnalysisStatus, 'pending'> }
}

export interface TranslateTextRequest {
  items: { id: string; text: string }[]
  sourceLanguageCode: ApiLanguageCode
  targetLanguageCode: ApiLanguageCode
}

export interface TranslateTextResponse {
  mode: AIProviderName | null
  items: { id: string; status: 'done' | 'not_needed' | 'failed'; text: string | null; simulated: boolean; provider: AIProviderName | null; errorCode: string | null }[]
}
import type { ApiLanguageCode } from '../config/languages'

