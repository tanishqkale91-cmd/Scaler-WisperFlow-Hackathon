import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { apiLanguageCodeFor } from '../../config/languages'
import { AiClientError } from '../../services/aiClient'
import type { MessageAnalysis, MessageTranslation } from '../../types/analysis'
import type { NegotiationSession } from '../../types/session'
import { useSessionRepository } from '../../repositories/SessionRepositoryProvider'
import { requestMessageAnalysis } from './messageRequest'

const emptyAnalysis = (status: MessageAnalysis['status'], errorCode: string | null = null): MessageAnalysis => ({
  status, provider: null, simulated: false, events: [], terms: [], clarifications: [], errorCode,
})

export function useMessageAnalysis(
  session: NegotiationSession | null,
  setSession: Dispatch<SetStateAction<NegotiationSession | null>>,
) {
  const repository = useSessionRepository()
  const inFlight = useRef(new Set<string>())
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set())
  const [error, setError] = useState('')

  const applyPatch = useCallback(async (sessionId: string, messageId: string, patch: { translation?: MessageTranslation; analysis?: MessageAnalysis }) => {
    const result = await repository.updateMessageAi(sessionId, messageId, patch)
    if (!result.success) { setError(result.error); return false }
    setSession((current) => current && current.id === sessionId ? {
      ...current,
      messages: current.messages.map((message) => message.id === messageId ? result.value : message),
    } : current)
    setError('')
    return true
  }, [repository, setSession])

  const analyzeMessage = useCallback(async (messageId: string, sourceSession: NegotiationSession | null = session): Promise<boolean> => {
    const activeSession = sourceSession
    const message = activeSession?.messages.find((entry) => entry.id === messageId)
    if (!activeSession || !message || inFlight.current.has(messageId)) return false
    inFlight.current.add(messageId)
    setBusyIds((current) => new Set(current).add(messageId))
    setError('')
    const targetLanguageCode = message.speaker === 'buyer' ? activeSession.seller.languageCode : activeSession.buyer.languageCode
    const pendingTranslation: MessageTranslation = {
      status: 'pending', text: null, targetLanguageCode: apiLanguageCodeFor(targetLanguageCode), provider: null, simulated: false, errorCode: null,
    }
    const pendingAnalysis = emptyAnalysis('pending')
    if (!await applyPatch(activeSession.id, messageId, { translation: pendingTranslation, analysis: pendingAnalysis })) {
      inFlight.current.delete(messageId)
      setBusyIds((current) => { const next = new Set(current); next.delete(messageId); return next })
      return false
    }
    if (!navigator.onLine) {
      await applyPatch(activeSession.id, messageId, {
        translation: { ...pendingTranslation, status: 'failed', errorCode: 'offline' },
        analysis: { ...pendingAnalysis, status: 'failed', errorCode: 'offline' },
      })
      inFlight.current.delete(messageId)
      setBusyIds((current) => { const next = new Set(current); next.delete(messageId); return next })
      return false
    }
    try {
      const response = await requestMessageAnalysis(activeSession, message)
      const result = await repository.updateMessageAi(activeSession.id, messageId, { translation: response.translation, analysis: response.analysis })
      if (!result.success) setError(result.error)
      else setSession((current) => current && current.id === activeSession.id ? { ...current, messages: current.messages.map((entry) => entry.id === messageId ? result.value : entry) } : current)
      return result.success
    } catch (caught) {
      const errorCode = navigator.onLine ? (caught instanceof AiClientError ? caught.code : 'ai_unavailable') : 'offline'
      await applyPatch(activeSession.id, messageId, {
        translation: { ...pendingTranslation, status: 'failed', errorCode },
        analysis: emptyAnalysis('failed', errorCode),
      })
      return false
    } finally {
      inFlight.current.delete(messageId)
      setBusyIds((current) => {
        const next = new Set(current)
        next.delete(messageId)
        return next
      })
    }
  }, [applyPatch, repository, session, setSession])

  return { analyzeMessage, busyIds, error, setError }
}
