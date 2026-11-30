import { units } from '../config/units'
import type { AnalyzeMessageRequest, AnalyzeMessageResponse, AnalysisEvent, AnalysisTerm, HealthResponse, TranslateTextRequest, TranslateTextResponse } from '../types/analysis'
import { normalizeForVerification, verifyNumberInText } from './numberVerification'

export type BackendFlavor = 'own' | 'team'

export function detectBackendFlavor(value: unknown): BackendFlavor | null {
  if (!isRecord(value)) return null
  if (value.status === 'ok' && 'translateModel' in value) return 'own'
  if (value.status === 'healthy' && !('translateModel' in value)) return 'team'
  return null
}

export function mapTeamErrorCode(status: number, detail: string): string {
  if (status === 429 || /429|rate.?limit|quota/iu.test(detail)) return 'ai_rate_limited'
  if (status >= 500) return 'ai_unavailable'
  return 'ai_bad_response'
}

export function mapOwnHealth(value: unknown): HealthResponse {
  if (detectBackendFlavor(value) !== 'own') {
    throw new Error('ai_bad_response')
  }
  return value as unknown as HealthResponse
}

export function mapOwnAnalyzeResponse(value: unknown): AnalyzeMessageResponse {
  return value as AnalyzeMessageResponse
}

export function mapTeamHealth(mode: HealthResponse['mode']): HealthResponse {
  return { status: 'healthy', mode, translateModel: null, chatModel: null }
}

export interface TeamMessageInput extends AnalyzeMessageRequest {
  localSessionId: string
}

export function buildTeamMessagePayload(request: AnalyzeMessageRequest, localSessionId: string): {
  session_id: string
  text: string
  speaker: 'buyer' | 'seller'
  source_language: AnalyzeMessageRequest['sourceLanguageCode']
  target_language: AnalyzeMessageRequest['targetLanguageCode']
  client_message_id: string
} {
  return {
    session_id: localSessionId,
    text: request.text,
    speaker: request.speaker,
    source_language: request.sourceLanguageCode,
    target_language: request.targetLanguageCode,
    client_message_id: request.messageId,
  }
}

export function mapTeamMessage(value: unknown, request: TeamMessageInput): AnalyzeMessageResponse {
  if (!isRecord(value) || (value.mode !== 'live' && value.mode !== 'demo') || typeof value.translated_text !== 'string' || !isRecord(value.analysis)) {
    throw new Error('ai_bad_response')
  }
  const mode = value.mode
  const sourceLanguageCode = request.sourceLanguageCode
  const targetLanguageCode = request.targetLanguageCode
  const sameLanguage = sourceLanguageCode === targetLanguageCode
  const provider = mode === 'live' ? 'sarvam' : 'demo'
  const simulated = mode === 'demo'
  const analysis = mapAnalysis(value.analysis, request, mode)
  const translation: AnalyzeMessageResponse['translation'] = {
    status: sameLanguage ? 'not_needed' : mode === 'live' ? 'done' : 'failed',
    text: sameLanguage || mode === 'demo' ? null : value.translated_text,
    targetLanguageCode,
    provider,
    simulated,
    errorCode: sameLanguage ? null : mode === 'demo' ? 'demo_no_translation' : null,
  }
  return {
    messageId: request.messageId,
    mode: provider,
    translation,
    analysis: {
      status: 'done', provider, simulated, events: analysis.events, terms: analysis.terms,
      clarifications: analysis.clarifications, errorCode: null,
    },
  }
}

export function providerForTeamMode(mode: 'demo' | 'live'): 'demo' | 'sarvam' {
  return mode === 'live' ? 'sarvam' : 'demo'
}

export function mapTeamMessageError(errorCode: string, request: AnalyzeMessageRequest, mode: 'demo' | 'live' | null): AnalyzeMessageResponse {
  const provider = mode === 'live' ? 'sarvam' : mode === 'demo' ? 'demo' : null
  const simulated = mode === 'demo'
  const sameLanguage = request.sourceLanguageCode === request.targetLanguageCode
  return {
    messageId: request.messageId,
    mode: provider,
    translation: {
      status: sameLanguage ? 'not_needed' : 'failed', text: null,
      targetLanguageCode: request.targetLanguageCode, provider, simulated,
      errorCode: sameLanguage ? null : errorCode,
    },
    analysis: { status: 'failed', provider, simulated, events: [], terms: [], clarifications: [], errorCode },
  }
}

export function mapTeamTranslate(request: TranslateTextRequest, mode: HealthResponse['mode']): TranslateTextResponse {
  return {
    mode,
    items: request.items.map(({ id }) => ({
      id, status: 'failed', text: null, simulated: false, provider: null, errorCode: 'translation_unavailable',
    })),
  }
}

export function knownUnitCode(value: string | null): string | null {
  if (!value) return null
  const candidate = normalizeForVerification(value).toLocaleLowerCase()
  const unit = units.find((entry) => [entry.code, entry.label, entry.shortLabel].some((label) => normalizeForVerification(label).toLocaleLowerCase() === candidate))
  return unit?.code ?? null
}

function mapAnalysis(raw: Record<string, unknown>, request: AnalyzeMessageRequest, mode: 'demo' | 'live'): { events: AnalysisEvent[]; terms: AnalysisTerm[]; clarifications: AnalyzeMessageResponse['analysis']['clarifications'] } {
  const events: AnalysisEvent[] = []
  const confidence = typeof raw.confidence === 'number' && Number.isFinite(raw.confidence) ? Math.max(0, Math.min(1, raw.confidence)) : 0
  const confidenceLabel: AnalysisEvent['confidence'] = confidence < 0.5 ? 'low' : confidence < 0.8 ? 'medium' : 'high'
  const intent = raw.intent
  const accepts = raw.explicitly_accepts === true || intent === 'acceptance'
  if (mode === 'live' && accepts) {
    events.push({ type: 'acceptance', amount: null, unit: null, evidence: request.text, verified: false, confidence: confidenceLabel })
  } else if (intent === 'rejection') {
    events.push({ type: 'rejection', amount: null, unit: null, evidence: request.text, verified: false, confidence: confidenceLabel })
  }

  if (typeof raw.price === 'number' && Number.isFinite(raw.price)) {
    const verification = verifyNumberInText(raw.price, request.text)
    events.push({
      type: 'price_proposal', amount: raw.price,
      unit: typeof raw.unit === 'string' ? raw.unit : null,
      evidence: verification.evidence, verified: verification.verified, confidence: confidenceLabel,
    })
  }

  const terms: AnalysisTerm[] = []
  if (typeof raw.payment_terms === 'string' && raw.payment_terms.trim()) terms.push({ kind: 'payment', evidence: raw.payment_terms.slice(0, 200), verified: false })
  if (typeof raw.delivery_terms === 'string' && raw.delivery_terms.trim()) terms.push({ kind: 'delivery', evidence: raw.delivery_terms.slice(0, 200), verified: false })

  const clarifications: AnalyzeMessageResponse['analysis']['clarifications'] = []
  if (raw.clarification_required === true) clarifications.push('unclear_reference')
  const modelUnit = typeof raw.unit === 'string' ? knownUnitCode(raw.unit) : null
  const sessionUnit = knownUnitCode(request.session.unit)
  if (modelUnit && sessionUnit && modelUnit !== sessionUnit) clarifications.push('unit_mismatch')
  return { events, terms, clarifications: [...new Set(clarifications)] }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
