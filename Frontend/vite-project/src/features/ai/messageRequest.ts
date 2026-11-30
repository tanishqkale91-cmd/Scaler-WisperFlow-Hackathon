import { apiLanguageCodeFor } from '../../config/languages'
import type { AnalyzeMessageResponse } from '../../types/analysis'
import type { NegotiationMessage, NegotiationSession } from '../../types/session'
import { aiClient } from '../../services/aiClient'

export async function requestMessageAnalysis(session: NegotiationSession, message: NegotiationMessage): Promise<AnalyzeMessageResponse> {
  const targetLanguageCode = apiLanguageCodeFor(message.speaker === 'buyer' ? session.seller.languageCode : session.buyer.languageCode)
  const recentMessages = session.messages
    .filter((entry) => entry.sequence < message.sequence)
    .slice(-6)
    .map((entry) => ({ speaker: entry.speaker, text: entry.originalText, languageCode: apiLanguageCodeFor(entry.originalLanguageCode) }))
  return aiClient.analyzeMessage({
    messageId: message.id,
    speaker: message.speaker,
    text: message.originalText,
    sourceLanguageCode: apiLanguageCodeFor(message.originalLanguageCode),
    targetLanguageCode,
    session: {
      product: session.item.product, quantity: session.item.quantity, unit: session.item.unit,
      startingPrice: session.startingPrice ? { amount: session.startingPrice.amount, source: session.startingPrice.source } : null,
    },
    recentMessages,
  }, session.id)
}
