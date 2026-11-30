import type { Deal } from '../../types/deal'

export function DealHistory({ deal }: { deal: Deal }) {
  return <section className="deal-history" aria-labelledby="deal-history-title"><h2 id="deal-history-title">History</h2><ol>{deal.history.map((event, index) => <li key={`${event.type}-${event.at}-${index}`}><strong>{historyLabel(event)}</strong><time dateTime={event.at}>{new Date(event.at).toLocaleString()}</time></li>)}</ol></section>
}

function historyLabel(event: Deal['history'][number]): string {
  if (event.type === 'draft_created') return 'Draft created'
  if (event.type === 'terms_edited') return `Terms edited by ${event.actor}`
  if (event.type === 'confirmations_cleared') return `Confirmations cleared after edits (${event.cleared.join(' and ')})`
  if (event.type === 'confirmation_recorded') return `${event.actor} confirmed version ${event.version}`
  if (event.type === 'confirmed') return 'Both people confirmed the same terms'
  if (event.type === 'changes_requested') return `${event.actor} requested changes${event.note ? `: ${event.note}` : ''}`
  return `${event.actor} rejected the proposal`
}
