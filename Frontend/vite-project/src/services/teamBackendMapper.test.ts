import { describe, expect, it } from 'vitest'
import type { AnalyzeMessageRequest, AnalyzeMessageResponse, TranslateTextRequest } from '../types/analysis'
import type { NegotiationSession } from '../types/session'
import { buildTeamMessagePayload, detectBackendFlavor, mapOwnAnalyzeResponse, mapTeamErrorCode, mapTeamMessage, mapTeamMessageError, mapTeamTranslate } from './teamBackendMapper'
import { verifyNumberInText } from './numberVerification'
import { deriveNegotiationState } from '../features/tracker/deriveNegotiationState'

const baseRequest: AnalyzeMessageRequest = {
  messageId: 'local-message-7', speaker: 'seller', text: 'मैं ₹20 प्रति किलो में दे सकता हूँ।',
  sourceLanguageCode: 'hi-IN', targetLanguageCode: 'mr-IN',
  session: { product: 'onions', quantity: 10, unit: 'kg', startingPrice: null }, recentMessages: [],
}

const liveFixture = {
  original_text: baseRequest.text,
  translated_text: 'मी ₹20 प्रति किलो देऊ शकतो.',
  mode: 'live',
  deal: { agreed_price: 20, status: 'confirmed', buyer_confirmed: true, seller_confirmed: true },
  analysis: {
    intent: 'offer', product: 'onions', quantity: 10, unit: 'kg', price: 20,
    currency: 'INR', offer_type: 'buyer', explicitly_accepts: false,
    payment_terms: 'Pay in cash after weighing', delivery_terms: 'Delivery at the market tomorrow',
    clarification_required: false, confidence: 0.82,
  },
}

describe('team backend adapter pure mapping', () => {
  it('detects both health response shapes', () => {
    expect(detectBackendFlavor({ status: 'ok', mode: 'demo', translateModel: 'mayura:v1', chatModel: 'sarvam-105b' })).toBe('own')
    expect(detectBackendFlavor({ status: 'healthy' })).toBe('team')
    expect(detectBackendFlavor({ status: 'ok' })).toBeNull()
  })

  it('uses the local session and message IDs with the backend BCP-47 field names', () => {
    expect(buildTeamMessagePayload(baseRequest, 'local-session-9')).toEqual({
      session_id: 'local-session-9', text: baseRequest.text, speaker: 'seller',
      source_language: 'hi-IN', target_language: 'mr-IN', client_message_id: 'local-message-7',
    })
  })

  it('maps a live translation and verified price from a Hindi message', () => {
    const mapped = mapTeamMessage(liveFixture, { ...baseRequest, localSessionId: 'local-session-9' })
    expect(mapped.translation).toMatchObject({ status: 'done', provider: 'sarvam', simulated: false, text: 'मी ₹20 प्रति किलो देऊ शकतो.' })
    expect(mapped.analysis.events).toContainEqual(expect.objectContaining({ type: 'price_proposal', amount: 20, verified: true, confidence: 'high' }))
  })

  it('maps demo echo as no translation and drops the demo acceptance heuristic', () => {
    const mapped = mapTeamMessage({
      ...liveFixture, translated_text: baseRequest.text, mode: 'demo',
      analysis: { ...liveFixture.analysis, intent: 'acceptance', explicitly_accepts: true },
    }, { ...baseRequest, localSessionId: 'local-session-9' })
    expect(mapped.translation).toMatchObject({ status: 'failed', text: null, errorCode: 'demo_no_translation', provider: 'demo', simulated: true })
    expect(mapped.analysis.events.some((event) => event.type === 'acceptance')).toBe(false)
  })

  it('marks same-language text not_needed while retaining successful analysis', () => {
    const mapped = mapTeamMessage(liveFixture, { ...baseRequest, targetLanguageCode: 'hi-IN', localSessionId: 'local-session-9' })
    expect(mapped.translation).toMatchObject({ status: 'not_needed', text: null, errorCode: null })
    expect(mapped.analysis.status).toBe('done')
  })

  it('leaves only analysis failed on same-language request errors', () => {
    const mapped = mapTeamMessageError('ai_unavailable', { ...baseRequest, targetLanguageCode: 'hi-IN' }, 'live')
    expect(mapped.translation).toMatchObject({ status: 'not_needed', errorCode: null })
    expect(mapped.analysis).toMatchObject({ status: 'failed', errorCode: 'ai_unavailable' })
  })

  it('verifies ASCII and Devanagari numerals and keeps evidence literal', () => {
    for (const text of ['I can sell for ₹20 per kg.', 'मैं ₹२० प्रति किलो में दे सकता हूँ।']) {
      const result = verifyNumberInText(20, text)
      expect(result.verified).toBe(true)
      expect(text.includes(result.evidence)).toBe(true)
      expect(result.evidence).toMatch(/[0-9\u0966-\u096f]/u)
    }
  })

  it('keeps a model price unverified when that number is absent from the original', () => {
    const mapped = mapTeamMessage({ ...liveFixture, analysis: { ...liveFixture.analysis, price: 25 } }, { ...baseRequest, localSessionId: 'local-session-9' })
    expect(mapped.analysis.events).toContainEqual(expect.objectContaining({ type: 'price_proposal', amount: 25, verified: false, evidence: '' }))
  })

  it('maps live acceptance and rejection to unverified original-text signals', () => {
    const accepted = mapTeamMessage({ ...liveFixture, analysis: { ...liveFixture.analysis, intent: 'acceptance' } }, { ...baseRequest, localSessionId: 'local-session-9' })
    const rejected = mapTeamMessage({ ...liveFixture, analysis: { ...liveFixture.analysis, intent: 'rejection' } }, { ...baseRequest, localSessionId: 'local-session-9' })
    expect(accepted.analysis.events).toContainEqual(expect.objectContaining({ type: 'acceptance', evidence: baseRequest.text, verified: false }))
    expect(rejected.analysis.events).toContainEqual(expect.objectContaining({ type: 'rejection', evidence: baseRequest.text, verified: false }))
  })

  it('keeps payment and delivery paraphrases unverified and caps their text', () => {
    const mapped = mapTeamMessage({ ...liveFixture, analysis: { ...liveFixture.analysis, payment_terms: 'p'.repeat(250), delivery_terms: 'deliver tomorrow' } }, { ...baseRequest, localSessionId: 'local-session-9' })
    expect(mapped.analysis.terms).toEqual([
      { kind: 'payment', evidence: 'p'.repeat(200), verified: false },
      { kind: 'delivery', evidence: 'deliver tomorrow', verified: false },
    ])
  })

  it('ignores AI offer_type and keeps event ownership with the local speaker message', () => {
    const mapped = mapTeamMessage({ ...liveFixture, analysis: { ...liveFixture.analysis, offer_type: 'buyer' } }, { ...baseRequest, localSessionId: 'local-session-9' })
    expect(baseRequest.speaker).toBe('seller')
    expect(mapped.analysis.events[0]).not.toHaveProperty('speaker', 'buyer')
    expect(mapped).not.toHaveProperty('deal')
  })

  it('flags unit mismatch only when both units map to known project units', () => {
    const mismatch = mapTeamMessage({ ...liveFixture, analysis: { ...liveFixture.analysis, unit: 'quintal' } }, { ...baseRequest, localSessionId: 'local-session-9' })
    const unknown = mapTeamMessage({ ...liveFixture, analysis: { ...liveFixture.analysis, unit: 'basket' } }, { ...baseRequest, localSessionId: 'local-session-9' })
    expect(mismatch.analysis.clarifications).toContain('unit_mismatch')
    expect(unknown.analysis.clarifications).not.toContain('unit_mismatch')
  })

  it('maps stable error codes without carrying server text forward', () => {
    expect(mapTeamErrorCode(429, '')).toBe('ai_rate_limited')
    expect(mapTeamErrorCode(500, 'upstream 429: private provider details')).toBe('ai_rate_limited')
    expect(mapTeamErrorCode(500, 'secret raw exception')).toBe('ai_unavailable')
    expect(mapTeamErrorCode(422, 'bad input')).toBe('ai_bad_response')
  })

  it('fails every team term-translation item without echoing its text', () => {
    const request: TranslateTextRequest = { items: [{ id: 'payment', text: 'Pay after weighing' }], sourceLanguageCode: 'en-IN', targetLanguageCode: 'hi-IN' }
    expect(mapTeamTranslate(request, null)).toEqual({
      mode: null,
      items: [{ id: 'payment', status: 'failed', text: null, simulated: false, provider: null, errorCode: 'translation_unavailable' }],
    })
  })

  it('passes original-backend response objects through unchanged', () => {
    const ownResponse = { messageId: 'm1', mode: 'sarvam', translation: { status: 'done', text: 'हैलो', targetLanguageCode: 'hi-IN', provider: 'sarvam', simulated: false, errorCode: null }, analysis: { status: 'done', provider: 'sarvam', simulated: false, events: [], terms: [], clarifications: [], errorCode: null } } as AnalyzeMessageResponse
    expect(mapOwnAnalyzeResponse(ownResponse)).toBe(ownResponse)
  })

  it('attributes extracted offers to the local message speaker, regardless of offer_type', () => {
    const mapped = mapTeamMessage({ ...liveFixture, analysis: { ...liveFixture.analysis, offer_type: 'buyer' } }, { ...baseRequest, localSessionId: 'local-session-9' })
    const state = deriveNegotiationState({ messages: [{
      id: baseRequest.messageId, sequence: 1, speaker: baseRequest.speaker,
      createdAt: '2026-01-01T00:00:00.000Z', analysis: mapped.analysis,
      originalText: baseRequest.text, originalLanguageCode: 'hi', inputMethod: 'text',
    }] } as unknown as NegotiationSession)
    expect(state.sellerCounteroffer?.event?.amount).toBe(20)
    expect(state.buyerOffer).toBeNull()
  })
})
