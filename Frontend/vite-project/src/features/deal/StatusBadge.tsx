import { deriveDealStatus } from './dealLogic'
import type { Deal } from '../../types/deal'

const labels = { draft: 'Draft', awaiting_buyer: 'Awaiting Buyer', awaiting_seller: 'Awaiting Seller', confirmed: 'Confirmed by Both', changes_requested: 'Changes Requested', rejected: 'Rejected' } as const

export function StatusBadge({ status }: { status: Deal | keyof typeof labels }) {
  const value = typeof status === 'string' ? status : deriveDealStatus(status)
  return <span className={`deal-status-badge deal-status-badge--${value}`}>{labels[value]}</span>
}
