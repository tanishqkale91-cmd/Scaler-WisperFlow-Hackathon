import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Container } from '../components/common/Container'
import { Section } from '../components/common/Section'
import { supportedLanguages } from '../config/languages'
import { useSessionRepository } from '../repositories/SessionRepositoryProvider'
import type { SessionSummary } from '../persistence/historySummary'

function languageName(code: string): string { return supportedLanguages.find((language) => language.code === code)?.nativeName ?? code }
function statusLabel(summary: SessionSummary): string {
  const session = summary.status === 'active' ? 'Conversation active' : summary.status === 'paused' ? 'Conversation paused' : 'Conversation ended'
  const deal = summary.dealStatus ? ({ draft: 'Draft', awaiting_buyer: 'Awaiting Buyer', awaiting_seller: 'Awaiting Seller', confirmed: 'Confirmed by Both', changes_requested: 'Changes Requested', rejected: 'Rejected' } as const)[summary.dealStatus] : null
  return deal ? `${session} · ${deal}` : session
}
function destination(summary: SessionSummary): string {
  if (summary.dealStatus === 'confirmed' || summary.dealStatus === 'rejected') return `/negotiation/${summary.id}/agreement`
  if (summary.dealStatus) return `/negotiation/${summary.id}/review`
  return `/negotiation/${summary.id}`
}

export function HistoryPage() {
  const repository = useSessionRepository()
  const [summaries, setSummaries] = useState<SessionSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const deleteInFlight = useRef(false)
  const refresh = useCallback(async () => {
    try {
      const result = await repository.listSessionSummaries()
      if (result.success) setSummaries(result.value)
      else setError(result.error)
    } catch { setError('Could not read saved negotiations from this device.') }
    finally { setLoading(false) }
  }, [repository])
  useEffect(() => { void refresh() }, [refresh])

  async function deleteSession(id: string) {
    if (pendingDelete !== id || deleteInFlight.current) return
    deleteInFlight.current = true
    setDeleting(id); setNotice('')
    try {
      const result = await repository.deleteSession(id)
      if (!result.success) { setError(result.error); return }
      setSummaries((items) => items.filter((item) => item.id !== id)); setPendingDelete(null); setError(''); setNotice('Negotiation deleted from this device.')
    } catch { setError('Could not delete this negotiation. Nothing was changed.') }
    finally { deleteInFlight.current = false; setDeleting(null) }
  }

  return <Section className="history-page" aria-labelledby="history-title"><Container>
    <header className="history-heading"><p className="eyebrow">Saved on this device</p><h1 id="history-title">History</h1><p>Your saved negotiations stay in this browser.</p></header>
    {loading && <p role="status" aria-live="polite">Loading…</p>}
    {error && <p className="deal-error-summary" role="alert">{error}</p>}
    {notice && <p role="status" aria-live="polite">{notice}</p>}
    {!loading && !error && summaries.length === 0 && <div className="history-empty"><h2>No saved negotiations yet</h2><p>Start a negotiation to see it here.</p><Link className="button button--primary" to="/setup">Start a negotiation</Link></div>}
    {!loading && summaries.length > 0 && <ul className="history-list">{summaries.map((summary) => <li className="history-item" key={summary.id}>
      <div className="history-item-main"><div><h2>{summary.product} · {summary.quantity} {summary.unit}</h2><p>{summary.buyerName || 'Buyer'} · {summary.sellerName || 'Seller'}</p><p>{languageName(summary.buyerLanguage)} · {languageName(summary.sellerLanguage)}</p><p>{summary.messageCount} {summary.messageCount === 1 ? 'message' : 'messages'} · <time dateTime={summary.updatedAt}>{new Date(summary.updatedAt).toLocaleString()}</time></p><p className="history-status">{statusLabel(summary)}</p></div><Link className="button button--secondary" to={destination(summary)}>Open negotiation</Link></div>
      {pendingDelete === summary.id ? <div className="history-delete-confirm" role="group" aria-label="Confirm deletion"><p>Delete this negotiation from this device? This also deletes its agreement record. Print or copy it first if you need it.</p><button type="button" className="button button--danger" disabled={deleting === summary.id} onClick={() => void deleteSession(summary.id)}>{deleting === summary.id ? 'Deleting…' : 'Yes, delete'}</button><button type="button" className="button button--secondary" disabled={deleting === summary.id} onClick={() => setPendingDelete(null)}>Keep it</button></div> : <button type="button" className="history-delete-trigger" onClick={() => { setError(''); setPendingDelete(summary.id) }}>Delete from this device</button>}
    </li>)}</ul>}
  </Container></Section>
}
