import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Container } from '../components/common/Container'
import { Section } from '../components/common/Section'
import { dealLabelsFor } from '../config/dealLabels'
import { supportedLanguages } from '../config/languages'
import { DealHistory } from '../features/deal/DealHistory'
import { DealSummary } from '../features/deal/DealSummary'
import { deriveDealStatus } from '../features/deal/dealLogic'
import { StatusBadge } from '../features/deal/StatusBadge'
import { useSessionRepository } from '../repositories/SessionRepositoryProvider'
import type { Deal, TermFieldName } from '../types/deal'
import type { NegotiationSession } from '../types/session'
import { computeTotal, formatInrValue } from '../features/deal/money'

export function AgreementPage() {
  const { sessionId = '' } = useParams()
  const repository = useSessionRepository()
  const [session, setSession] = useState<NegotiationSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    let active = true
    setLoading(true); setLoadError('')
    void repository.getById(sessionId).then((result) => {
      if (!active) return
      if (result.success) setSession(result.value)
      else setLoadError(result.error)
      setLoading(false)
    }).catch(() => { if (active) { setLoadError('Could not read this negotiation from this device.'); setLoading(false) } })
    return () => { active = false }
  }, [repository, sessionId])
  if (loading) return <Section className="deal-page"><Container><p role="status">Loading…</p></Container></Section>
  if (!session) return <Section className="deal-page"><Container><h1>{loadError ? 'Could not load negotiation' : 'Negotiation not found'}</h1><p>{loadError || 'This negotiation could not be found on this device.'}</p><Link to="/history">View saved negotiations</Link></Container></Section>
  const deal = session.deal
  if (!deal) return <Section className="deal-page"><Container><h1>No deal yet</h1><p>This negotiation does not have a deal draft.</p><Link to={`/negotiation/${session.id}`}>Back to conversation</Link></Container></Section>
  const status = deriveDealStatus(deal)
  const savedDeal: Deal = deal
  const savedSession: NegotiationSession = session
  const labels = dealLabelsFor('en')
  const confirmed = status === 'confirmed'
  async function copySummary() {
    const text = buildCopyText(savedDeal, savedSession)
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text)
      else if (!copyWithFallback(text)) throw new Error('copy_failed')
      setMessage('Summary copied.')
    } catch { setMessage('Could not copy the summary. You can select and copy the text shown above.') }
  }
  return <Section className="deal-page agreement-page" aria-labelledby="agreement-title"><Container>
    <div className="deal-page-heading"><div><p className="eyebrow">Saved on this device</p><h1 id="agreement-title">Deal record</h1><p>Version {deal.version}</p></div><StatusBadge status={deal} /></div>
    {confirmed && <div className="deal-final-banner" role="status"><strong>Confirmed by both people.</strong><p>Both participants confirmed the same version of these terms.</p></div>}
    {status === 'rejected' && <div className="deal-final-banner deal-final-banner--rejected" role="status"><strong>This proposal was rejected.</strong><p>Rejection is final.</p></div>}
    <DealSummary deal={deal} buyerLanguage={session.buyer.languageCode} sellerLanguage={session.seller.languageCode} />
    <div className="confirmation-times"><h2>Confirmations</h2>{(['buyer', 'seller'] as const).map((speaker) => <p key={speaker}><strong>{speaker === 'buyer' ? 'Buyer' : 'Seller'}:</strong> {deal.confirmations[speaker] ? `Confirmed ${new Date(deal.confirmations[speaker]!.at).toLocaleString()}` : 'Not confirmed'}</p>)}</div>
    <DealHistory deal={deal} />
    <div className="deal-actions no-print"><button className="button button--primary" type="button" onClick={() => window.print()}>Print or save as PDF</button><button className="button button--secondary" type="button" onClick={() => void copySummary()}>Copy summary text</button>{!confirmed && status !== 'rejected' && <Link className="button button--secondary" to={`/negotiation/${session.id}/review`}>{labels.reviewButton}</Link>}</div>
    {message && <p className="copy-feedback" role="status" aria-live="polite">{message}</p>}
    <p className="deal-disclaimer">This is a record kept on this device. It is not a legal contract or a signature.</p>
  </Container></Section>
}

function buildCopyText(deal: Deal, session: NegotiationSession): string {
  const lines = [`Deal status: ${statusLabel(deal)}`, `Version: ${deal.version}`]
  const parties = session.buyer.languageCode === session.seller.languageCode
    ? [['Both people', session.buyer.languageCode] as const]
    : [['Buyer', session.buyer.languageCode] as const, ['Seller', session.seller.languageCode] as const]
  for (const [name, language] of parties) {
    lines.push('', `${name} version (${supportedLanguages.find((item) => item.code === language)?.nativeName ?? language}):`)
    const labels = dealLabelsFor(language)
    const unit = deal.terms.unit.value
    lines.push(`${labels.product}: ${deal.terms.product.value || labels.notSpecified}`)
    lines.push(`${labels.quantity}: ${deal.terms.quantity.value} ${unit}`)
    lines.push(`${labels.pricePerUnit}: ${deal.terms.pricePerUnit.value ? `${formatInrValue(deal.terms.pricePerUnit.value)} / ${unit}` : labels.notSpecified}`)
    const total = deal.terms.pricePerUnit.value ? computeTotal(deal.terms.pricePerUnit.value, deal.terms.quantity.value) : null
    if (total) lines.push(`${labels.totalAmount}: ${total.display}`)
    for (const field of ['quality', 'payment', 'delivery', 'discounts', 'additional'] as const satisfies readonly TermFieldName[]) {
      const term = deal.terms[field]
      const translation = term?.translation
      const displayed = translation?.status === 'done' && translation.targetLanguageCode === language && translation.text ? translation.text : term?.text
      lines.push(`${labels[field]}: ${displayed ?? labels.notSpecified}`)
    }
  }
  return lines.join('\n')
}

function statusLabel(deal: Deal): string {
  const status = deriveDealStatus(deal)
  return ({ draft: 'Draft', awaiting_buyer: 'Awaiting Buyer', awaiting_seller: 'Awaiting Seller', confirmed: 'Confirmed by Both', changes_requested: 'Changes Requested', rejected: 'Rejected' } as const)[status]
}

function copyWithFallback(text: string): boolean {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'; area.style.opacity = '0'
  document.body.append(area); area.select()
  const success = document.execCommand('copy')
  area.remove()
  return success
}
