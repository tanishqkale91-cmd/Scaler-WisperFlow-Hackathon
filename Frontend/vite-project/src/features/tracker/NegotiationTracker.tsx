import { useEffect, useState } from 'react'
import type { NegotiationSession } from '../../types/session'
import { deriveNegotiationState, type TrackedItem } from './deriveNegotiationState'

export function NegotiationTracker({ session, onDismiss }: { session: NegotiationSession; onDismiss: (messageId: string, itemId: string) => void }) {
  const [isOpen, setIsOpen] = useState(() => !window.matchMedia('(max-width: 760px)').matches)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)')
    const update = () => setIsOpen(!media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const state = deriveNegotiationState(session)
  const offers = state.offerHistory.slice(-6).reverse()
  const buyer = state.buyerOffer
  const seller = state.sellerCounteroffer
  return <details className="tracker-panel" open={isOpen} onToggle={(event) => setIsOpen(event.currentTarget.open)} aria-labelledby="tracker-heading">
    <summary className="tracker-summary"><span>Negotiation tracker</span><small>Buyer: {buyer ? `₹${buyer.event?.amount}` : '—'} · Seller: {seller ? `₹${seller.event?.amount}` : '—'}</small></summary>
    <div className="tracker-content">
    <div className="tracker-title"><h2 id="tracker-heading">Negotiation tracker</h2><span>Conversation aid</span></div>
    <p className="tracker-disclaimer">Extracted details are suggestions. Confirm them with both people; this tracker does not record a deal.</p>
    <div className="headline-offers"><HeadlineOffer label="Buyer offer" item={buyer} /> <HeadlineOffer label="Seller counteroffer" item={seller} /></div>
    {state.analysisPending && <p role="status">Checking recent messages…</p>}
    {state.analysisIncomplete && <p role="status">Some messages could not be analyzed. Retry from the conversation.</p>}
    <h3>Offers mentioned</h3>
    {offers.length ? <ul className="tracker-list">{offers.map((item) => <TrackedRow key={item.id} item={item} onDismiss={onDismiss} names={session} />)}</ul> : <p className="tracker-empty">No verified price proposals yet.</p>}
    {state.terms.length > 0 && <><h3>Terms mentioned</h3><ul className="tracker-list">{state.terms.map((item) => <TrackedRow key={item.id} item={item} onDismiss={onDismiss} names={session} />)}</ul></>}
    {state.signals.length > 0 && <><h3>Conversation signals</h3><ul className="tracker-list">{state.signals.map((item) => <TrackedRow key={item.id} item={item} onDismiss={onDismiss} names={session} />)}</ul></>}
    {state.openQuestions.length > 0 && <><h3>Needs clarification</h3><ul className="tracker-list">{state.openQuestions.map((question) => <li key={question.id}>{question.text} · {question.speaker === 'buyer' ? session.buyer.name || 'Buyer' : session.seller.name || 'Seller'} · <a href={`#message-${question.messageId}`}>Source message</a></li>)}</ul></>}
    {state.needsCheck.length > 0 && <><h3>Needs check</h3><ul className="tracker-list">{state.needsCheck.map((item) => <TrackedRow key={item.id} item={item} onDismiss={onDismiss} names={session} />)}</ul></>}
    {state.dismissed.length > 0 && <><h3>Dismissed</h3><ul className="tracker-list">{state.dismissed.map((item) => <TrackedRow key={item.id} item={item} onDismiss={onDismiss} names={session} />)}</ul></>}
    </div>
  </details>
}

function HeadlineOffer({ label, item }: { label: string; item: TrackedItem | null }) {
  return <div><strong>{label}</strong>{item ? <><p>₹{item.event?.amount ?? '—'}{item.event?.unit ? ` per ${item.event.unit}` : ''}</p><small>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.createdAt))}</small><a href={`#message-${item.messageId}`}>Message source</a></> : <p>No verified offer yet</p>}</div>
}

function TrackedRow({ item, onDismiss, names }: { item: TrackedItem; onDismiss: (messageId: string, itemId: string) => void; names?: NegotiationSession }) {
  const speakerName = names ? (item.speaker === 'buyer' ? names.buyer.name || 'Buyer' : names.seller.name || 'Seller') : item.speaker === 'buyer' ? 'Buyer' : 'Seller'
  const label = item.event?.type === 'price_proposal' && item.event.amount !== null
    ? `Price mentioned: ₹${item.event.amount}${item.event.unit ? ` per ${item.event.unit}` : ''}`
    : item.term?.kind ? `${item.term.kind}: ${item.evidence}` : `${item.event?.type === 'conditional_acceptance' ? 'Possible conditional acceptance' : item.event?.type === 'acceptance' ? 'Possible acceptance' : item.event?.type.replaceAll('_', ' ') ?? 'Suggestion'}: ${item.evidence}`
  return <li className="tracker-row"><span>{label}<small>{speakerName} · <a href={`#message-${item.messageId}`}>Source message</a></small>{item.term ? <small>AI suggested text to check: {item.evidence}</small> : item.evidence ? <small>“{item.evidence}”</small> : null}{item.event?.type === 'acceptance' && <small>Possible acceptance. Not final. Deal review comes in a later phase.</small>}</span><button type="button" onClick={() => onDismiss(item.messageId, item.id)}>Not correct</button></li>
}
