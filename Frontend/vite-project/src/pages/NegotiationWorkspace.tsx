import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Card } from '../components/common/Card'
import { Container } from '../components/common/Container'
import { Section } from '../components/common/Section'
import { languageTagFor } from '../config/languages'
import { speakerNameFor } from '../config/speakers'
import { ConversationComposer } from '../features/conversation/ConversationComposer'
import { ConversationFeed } from '../features/conversation/ConversationFeed'
import { AiHealthBanner } from '../features/ai/AiHealthBanner'
import { useAiHealth } from '../features/ai/useAiHealth'
import { useMessageAnalysis } from '../features/ai/useMessageAnalysis'
import { SessionControls } from '../features/conversation/SessionControls'
import { SessionDetails } from '../features/conversation/SessionDetails'
import { NegotiationTracker } from '../features/tracker/NegotiationTracker'
import { useSessionRepository } from '../repositories/SessionRepositoryProvider'
import type { NegotiationSession, Speaker } from '../types/session'
import { deriveDealStatus } from '../features/deal/dealLogic'

export function NegotiationWorkspace() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const sessionRepository = useSessionRepository()
  const [session, setSession] = useState<NegotiationSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [controlBusy, setControlBusy] = useState(false)
  const [error, setError] = useState('')
  const aiHealth = useAiHealth()
  const analysis = useMessageAnalysis(session, setSession)
  const { analyzeMessage, busyIds } = analysis
  const sendingRef = useRef(false)
  const finishingRef = useRef(false)
  const controlBusyRef = useRef(false)
  const sessionName = session ? `${speakerNameFor('buyer', session.buyer.name)} and ${speakerNameFor('seller', session.seller.name)}` : 'Negotiation'

  useEffect(() => {
    let active = true
    if (!sessionId) { setSession(null); setLoading(false); return }
    setLoading(true)
    setError('')
    void sessionRepository.getById(sessionId).then((result) => {
      if (!active) return
      if (result.success) setSession(result.value)
      else { setSession(null); setError(result.error) }
      setLoading(false)
    }).catch(() => {
      if (!active) return
      setSession(null); setError('Could not read this negotiation from this device.'); setLoading(false)
    })
    return () => { active = false }
  }, [sessionId, sessionRepository])

  if (loading) return <Section className="workspace-page"><Container><p role="status" aria-live="polite">Loading…</p></Container></Section>
  if (!session) {
    return <Section className="workspace-page" aria-labelledby="workspace-title"><Container><Card className="workspace-card"><h1 id="workspace-title">{error ? 'Could not load negotiation' : 'Negotiation not found'}</h1><p>{error || 'This negotiation could not be found on this device.'}</p><Link className="button button--primary" to="/history">View saved negotiations</Link></Card></Container></Section>
  }

  const activeSession = session
  const speaker = activeSession.activeSpeaker
  const person = speaker === 'buyer' ? activeSession.buyer : activeSession.seller
  const languageTag = languageTagFor(person.languageCode)
  const speakerName = speakerNameFor(speaker, person.name)
  const locked = activeSession.status !== 'active'

  async function persistState(update: { status?: NegotiationSession['status']; activeSpeaker?: Speaker }): Promise<boolean> {
    if (controlBusyRef.current) return false
    controlBusyRef.current = true; setControlBusy(true)
    try {
      const result = await sessionRepository.updateSessionState(activeSession.id, update)
      if (!result.success) { setError(result.error); return false }
      setSession(result.value); setError(''); return true
    } catch { setError('Could not save this negotiation on this device. Storage may be full.'); return false }
    finally { controlBusyRef.current = false; setControlBusy(false) }
  }

  async function sendMessage(text: string, inputMethod: 'text' | 'voice'): Promise<boolean> {
    if (sendingRef.current || locked) return false
    sendingRef.current = true
    setSaving(true)
    setError('')
    try {
      const result = await sessionRepository.appendMessage(activeSession.id, { speaker, originalText: text, originalLanguageCode: person.languageCode, inputMethod })
      if (!result.success) { setError(result.error); return false }
      const latest = await sessionRepository.getById(activeSession.id)
      let sessionForAnalysis: NegotiationSession | null = null
      if (latest.success && latest.value) { sessionForAnalysis = latest.value; setSession(latest.value) }
      else {
        sessionForAnalysis = { ...activeSession, messages: activeSession.messages.some((message) => message.id === result.value.id) ? activeSession.messages : [...activeSession.messages, result.value], activeSpeaker: speaker === 'buyer' ? 'seller' : 'buyer', updatedAt: result.value.createdAt }
        setSession(sessionForAnalysis)
      }
      setError('')
      void analyzeMessage(result.value.id, sessionForAnalysis)
      return true
    } catch { setError('Could not save this message on this device. Your text is still here.'); return false }
    finally { sendingRef.current = false; setSaving(false) }
  }

  async function finishAndReview(): Promise<boolean> {
    if (finishingRef.current) return false
    finishingRef.current = true
    setControlBusy(true)
    try {
      const result = await sessionRepository.finishAndCreateDeal(activeSession.id)
      if (!result.success) { setError(result.error); return false }
      setSession(result.value.session)
      navigate(`/negotiation/${activeSession.id}/review`)
      return true
    } catch { setError('Could not finish this negotiation and save its deal draft. Nothing was changed.'); return false }
    finally { finishingRef.current = false; setControlBusy(false) }
  }

  async function openOrCreateDeal(): Promise<void> {
    if (activeSession.deal) {
      const status = deriveDealStatus(activeSession.deal)
      const page = status === 'confirmed' || status === 'rejected' ? 'agreement' : 'review'
      navigate(`/negotiation/${activeSession.id}/${page}`)
      return
    }
    if (controlBusyRef.current) return
    controlBusyRef.current = true; setControlBusy(true)
    try {
      const result = await sessionRepository.createDealDraft(activeSession.id)
      if (!result.success) { setError(result.error); return }
      setSession(result.value.session)
      navigate(`/negotiation/${activeSession.id}/review`)
    } catch { setError('Could not save a deal draft on this device.') }
    finally { controlBusyRef.current = false; setControlBusy(false) }
  }

  return <Section className="workspace-page conversation-page" aria-labelledby="workspace-title">
    <Container>
      <div className="conversation-shell">
        <header className="conversation-heading">
          <h1 id="workspace-title">Conversation</h1>
          <p>{sessionName} · {activeSession.item.product}</p>
        </header>
        <AiHealthBanner state={aiHealth.state} health={aiHealth.health} onRetry={aiHealth.retry} />
        <SessionControls status={activeSession.status} activeSpeaker={speaker} buyerName={activeSession.buyer.name} sellerName={activeSession.seller.name} hasDeal={Boolean(activeSession.deal)} busy={controlBusy}
          onSpeaker={(nextSpeaker) => persistState({ activeSpeaker: nextSpeaker })}
          onPause={() => persistState({ status: 'paused' })}
          onResume={() => persistState({ status: 'active' })}
          onFinish={finishAndReview} onReviewDeal={openOrCreateDeal} />
        {error && <p className="conversation-error" role="alert">{error}</p>}
        <div className="conversation-layout">
          <Card className="conversation-card">
            <ConversationFeed messages={activeSession.messages} buyerName={activeSession.buyer.name} sellerName={activeSession.seller.name} activeSpeaker={speaker} busyIds={busyIds} onRetry={(id) => void analyzeMessage(id)} />
            {!locked && <ConversationComposer key={speaker} speakerName={speakerName} languageTag={languageTag} disabled={locked} saving={saving} onSend={sendMessage} />}
          </Card>
          <div className="workspace-sidepanels"><NegotiationTracker session={activeSession} onDismiss={(messageId, itemId) => {
            const message = activeSession.messages.find((entry) => entry.id === messageId)
            if (!message) return
            const dismissedItemIds = [...new Set([...(message.dismissedItemIds ?? []), itemId])]
            void sessionRepository.updateMessageAi(activeSession.id, messageId, { dismissedItemIds }).then((result) => {
              if (result.success) setSession((current) => current?.id === activeSession.id ? { ...current, messages: current.messages.map((entry) => entry.id === messageId ? result.value : entry) } : current)
              else setError(result.error)
            }).catch(() => setError('Could not save this analysis on this device.'))
          }} /><SessionDetails session={activeSession} /></div>
        </div>
      </div>
    </Container>
  </Section>
}
