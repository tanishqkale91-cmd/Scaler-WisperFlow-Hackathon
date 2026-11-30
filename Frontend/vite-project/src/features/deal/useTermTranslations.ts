import { useCallback, useRef, type Dispatch, type SetStateAction } from 'react'
import { apiLanguageCodeFor } from '../../config/languages'
import { useSessionRepository } from '../../repositories/SessionRepositoryProvider'
import { aiClient, AiClientError } from '../../services/aiClient'
import type { TermFieldName, TermTranslation } from '../../types/deal'
import type { NegotiationSession } from '../../types/session'

export function useTermTranslations(session: NegotiationSession | null, setSession: Dispatch<SetStateAction<NegotiationSession | null>>) {
  const repository = useSessionRepository()
  const inFlight = useRef(new Set<TermFieldName>())
  const translateField = useCallback(async (field: TermFieldName) => {
    const current = session
    const term = current?.deal?.terms[field]
    if (!current || !current.deal || !term || inFlight.current.has(field)) return
    const target = term.languageCode === current.buyer.languageCode ? current.seller.languageCode : current.buyer.languageCode
    inFlight.current.add(field)
    const pending: TermTranslation = { status: 'pending', text: null, targetLanguageCode: target, provider: null, simulated: false, errorCode: null }
    const refreshSession = async () => {
      const latest = await repository.getById(current.id)
      if (latest.success && latest.value) setSession((existing) => existing?.id === current.id ? latest.value : existing)
    }
    try {
      const savedPending = await repository.updateDealTranslations(current.id, { [field]: pending })
      if (!savedPending.success) return
      setSession((existing) => existing?.id === current.id ? savedPending.value.session : existing)
      if (!navigator.onLine) throw new AiClientError('offline')
      if (term.languageCode === target) {
        await repository.applyTermTranslationIfPending(current.id, field, term.text, term.languageCode, { ...pending, status: 'not_needed' })
        await refreshSession()
        return
      }
      const response = await aiClient.translateText({ items: [{ id: field, text: term.text }], sourceLanguageCode: apiLanguageCodeFor(term.languageCode), targetLanguageCode: apiLanguageCodeFor(target) })
      const item = response.items.find((result) => result.id === field)
      if (!item) throw new AiClientError('ai_bad_response')
      const result = await repository.applyTermTranslationIfPending(current.id, field, term.text, term.languageCode, { ...item, targetLanguageCode: target })
      if (result.success && result.value) {
        await refreshSession()
      }
    } catch (error) {
      const errorCode = navigator.onLine ? (error instanceof AiClientError ? error.code : 'ai_unavailable') : 'offline'
      await repository.applyTermTranslationIfPending(current.id, field, term.text, term.languageCode, { ...pending, status: 'failed', errorCode })
      await refreshSession()
    } finally { inFlight.current.delete(field) }
  }, [repository, session, setSession])
  return { translateField }
}
