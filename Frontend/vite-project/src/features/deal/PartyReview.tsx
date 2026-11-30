import { useState } from 'react'
import { dealLabelsFor } from '../../config/dealLabels'
import type { Deal } from '../../types/deal'
import type { LanguageCode, Speaker } from '../../types/session'
import { DealSummary } from './DealSummary'

interface Props { deal: Deal; speaker: Speaker; language: LanguageCode; locked: boolean; canConfirm: boolean; onConfirm: () => void; onRequestChanges: (note: string) => void; onReject: () => void }

export function PartyReview({ deal, speaker, language, locked, canConfirm, onConfirm, onRequestChanges, onReject }: Props) {
  const labels = dealLabelsFor(language)
  const [read, setRead] = useState(false)
  const [note, setNote] = useState('')
  const [rejecting, setRejecting] = useState(false)
  return <section className="party-review" aria-labelledby={`${speaker}-review-title`}>
    <h2 id={`${speaker}-review-title`}>Review for {speaker}</h2>
    <DealSummary deal={deal} buyerLanguage={language} sellerLanguage={language} />
    <label className="party-read"><input type="checkbox" checked={read} disabled={locked} onChange={(event) => setRead(event.target.checked)} /> <span>{labels.readCheckbox}<small>{dealLabelsFor('en').readCheckbox}</small></span></label>
    <div className="party-actions">
      <button className="button button--primary" type="button" disabled={locked || !read || !canConfirm} onClick={onConfirm}>{labels.confirmButton} as {speaker}</button>
      <label className="deal-note-label" htmlFor={`${speaker}-change-note`}>{labels.requestChanges}<small>{dealLabelsFor('en').requestChanges}</small></label>
      <textarea id={`${speaker}-change-note`} maxLength={200} value={note} disabled={locked} onChange={(event) => setNote(event.target.value)} />
      <button className="button button--secondary" type="button" disabled={locked} onClick={() => onRequestChanges(note)}>{labels.requestChanges} as {speaker}</button>
      {rejecting ? <div className="reject-confirmation" role="group" aria-label={`Confirm reject as ${speaker}`}><p>Reject this deal proposal? Rejection is final.</p><button type="button" className="button button--danger" onClick={onReject}>Yes, reject as {speaker}</button><button type="button" className="button button--secondary" onClick={() => setRejecting(false)}>Keep reviewing</button></div> : <button className="button button--danger" type="button" disabled={locked} onClick={() => setRejecting(true)}>{labels.rejectDeal} as {speaker}</button>}
    </div>
  </section>
}
