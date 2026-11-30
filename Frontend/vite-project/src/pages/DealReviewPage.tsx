import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Card } from '../components/common/Card'
import { Container } from '../components/common/Container'
import { Section } from '../components/common/Section'
import { buildDealDraftContext, deriveDealStatus } from '../features/deal/dealLogic'
import { DealSummary } from '../features/deal/DealSummary'
import { PartyReview } from '../features/deal/PartyReview'
import { StatusBadge } from '../features/deal/StatusBadge'
import { TermsEditor } from '../features/deal/TermsEditor'
import { useTermTranslations } from '../features/deal/useTermTranslations'
import { useSessionRepository } from '../repositories/SessionRepositoryProvider'
import type { NegotiationSession, Speaker } from '../types/session'
import type { Deal } from '../types/deal'
import { editorValuesFromDeal, validateDealValues } from '../features/deal/validation'
import type { ReactNode } from 'react'

export function DealReviewPage() {
  const { sessionId = '' } = useParams()
  const navigate = useNavigate()
  const repository = useSessionRepository()
  const [session, setSession] = useState<NegotiationSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editorActor, setEditorActor] = useState<Speaker>(() => session?.activeSpeaker ?? 'buyer')
  const busyRef = useRef(false)
  const { translateField } = useTermTranslations(session, setSession)
  const deal = session?.deal ?? null
  const context = useMemo(() => session ? buildDealDraftContext(session) : null, [session])

  useEffect(() => {
    let active = true
    setLoading(true); setError('')
    void repository.getById(sessionId).then((result) => {
      if (!active) return
      if (result.success) { setSession(result.value); setEditorActor(result.value?.activeSpeaker ?? 'buyer') }
      else setError(result.error)
      setLoading(false)
    }).catch(() => { if (active) { setError('Could not read this negotiation from this device.'); setLoading(false) } })
    return () => { active = false }
  }, [repository, sessionId])

  useEffect(() => {
    if (session?.deal && deriveDealStatus(session.deal) === 'confirmed') navigate(`/negotiation/${session.id}/agreement`, { replace: true })
  }, [session, navigate])

  async function runAction(action: () => Promise<{ success: true; value: { session: NegotiationSession; deal: Deal } } | { success: false; error: string }>, actor?: Speaker): Promise<boolean> {
    if (busyRef.current) return false
    busyRef.current = true
    setBusy(true)
    try {
      const result = await action()
      if (!result.success) { setError(result.error); return false }
      setError(''); setSession(result.value.session)
      window.dispatchEvent(new Event('bhashini:sync-needed'))
      const status = deriveDealStatus(result.value.deal)
      if (status === 'confirmed' || status === 'rejected') navigate(`/negotiation/${result.value.session.id}/agreement`)
      if (actor && (status === 'awaiting_buyer' || status === 'awaiting_seller')) setAnnouncement(`${actor === 'buyer' ? 'Buyer' : 'Seller'} has confirmed. Please hand the phone to the ${actor === 'buyer' ? 'seller' : 'buyer'}.`)
      return true
    } catch { setError('Could not save this change on this device. Storage may be full.'); return false }
    finally { busyRef.current = false; setBusy(false) }
  }
  const [announcement, setAnnouncement] = useState('')

  if (loading) return <PageState title="Loading negotiation"><span role="status">Loading…</span></PageState>
  if (!session) return <PageState title={error ? 'Could not load negotiation' : 'Negotiation not found'}>{error || 'This negotiation could not be found on this device.'}<Link className="button button--primary" to="/history">View saved negotiations</Link></PageState>
  if (!deal) return <PageState title="No deal yet">Finish the conversation to create a deal draft for review.<Link className="button button--primary" to={`/negotiation/${session.id}`}>Back to conversation</Link></PageState>
  if (!context) return null

  const status = deriveDealStatus(deal)
  const locked = status === 'confirmed' || status === 'rejected'
  const valid = !Object.keys(validateDealValues(editorValuesFromDeal(deal.terms, session.buyer.languageCode))).length
  const translationPending = (['quality', 'payment', 'delivery', 'discounts', 'additional'] as const).some((field) => deal.terms[field]?.translation?.status === 'pending')
  const canConfirm = valid && !translationPending && !locked && !busy
  const saveTerms = (terms: Deal['terms']) => runAction(() => repository.updateDealTerms(session.id, terms, editorActor))
  const confirm = (speaker: Speaker) => { void runAction(() => repository.confirmDeal(session.id, speaker), speaker) }

  return <Section className="deal-page" aria-labelledby="deal-review-title"><Container><div className="deal-page-heading"><div><p className="eyebrow">Review together</p><h1 id="deal-review-title">Deal review</h1><p>{session.item.product} · Version {deal.version}</p></div><StatusBadge status={deal} /></div>
    {error && <p className="deal-error-summary" role="alert">{error}</p>}
    {announcement && <p className="sr-only" role="status" aria-live="polite">{announcement}</p>}
    {status === 'rejected' && <div className="deal-final-banner" role="status"><strong>This proposal was rejected.</strong> Rejection is final. <Link to="/">Go home</Link></div>}
    {status === 'changes_requested' && <p className="deal-state-banner" role="status">{deal.changeRequest?.by === 'buyer' ? 'Buyer' : 'Seller'} requested changes{deal.changeRequest?.note ? `: ${deal.changeRequest.note}` : ''}. Save edited terms to return this proposal to Draft.</p>}
    <DealSummary deal={deal} buyerLanguage={session.buyer.languageCode} sellerLanguage={session.seller.languageCode} onRetryTranslation={translateField} />
    <label className="editor-actor">Editing as <select value={editorActor} disabled={locked || busy} onChange={(event) => setEditorActor(event.target.value as Speaker)}><option value="buyer">Buyer</option><option value="seller">Seller</option></select></label>
    <TermsEditor session={session} deal={deal} context={context} actor={editorActor} locked={locked || busy} onSave={saveTerms} />
    {context.acceptanceMessages.length > 0 && <section className="review-context"><h2>Conversation context</h2><ul>{context.acceptanceMessages.map((item) => <li key={item.messageId}>Possible acceptance was mentioned in message {item.sequence}. It is not a confirmation.</li>)}</ul>{context.clarificationMessages.map((item) => <p key={item.messageId}>A clarification question was raised in message {item.sequence}.</p>)}</section>}
    {status !== 'rejected' && status !== 'confirmed' && <div className="party-review-grid">
      <PartyReview deal={deal} speaker="buyer" language={session.buyer.languageCode} locked={locked || busy} canConfirm={canConfirm} onConfirm={() => confirm('buyer')} onRequestChanges={(note) => { void runAction(() => repository.requestDealChanges(session.id, 'buyer', note)) }} onReject={() => { void runAction(() => repository.rejectDeal(session.id, 'buyer')) }} />
      <PartyReview deal={deal} speaker="seller" language={session.seller.languageCode} locked={locked || busy} canConfirm={canConfirm} onConfirm={() => confirm('seller')} onRequestChanges={(note) => { void runAction(() => repository.requestDealChanges(session.id, 'seller', note)) }} onReject={() => { void runAction(() => repository.rejectDeal(session.id, 'seller')) }} />
    </div>}
    <p className="deal-disclaimer">This is a record kept on this device. It is not a legal contract or a signature.</p>
    <Link className="button button--secondary" to={`/negotiation/${session.id}`}>Back to conversation</Link>
  </Container></Section>
}

function PageState({ title, children }: { title: string; children: ReactNode }) { return <Section className="deal-page"><Container><Card><h1>{title}</h1><p>{children}</p></Card></Container></Section> }

