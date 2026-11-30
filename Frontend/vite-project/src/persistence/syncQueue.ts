import type { NegotiationSession } from '../types/session'
import type { TermFieldName } from '../types/deal'

export type SyncWork =
  | { kind: 'message'; sessionId: string; messageId: string; createdAt: string }
  | { kind: 'term'; sessionId: string; field: TermFieldName; createdAt: string; expectedText: string; sourceLanguage: string }

const fields: readonly TermFieldName[] = ['quality', 'payment', 'delivery', 'discounts', 'additional']

export function shouldStopSync(errorCode: string | null | undefined, status?: number): boolean {
  return status === 429 || errorCode === 'ai_rate_limited'
}

function failedOffline(value: { status: string; errorCode?: string | null } | undefined): boolean {
  return value?.status === 'failed' && value.errorCode === 'offline'
}

export function isSyncEligible(session: NegotiationSession, messageId: string): boolean {
  const message = session.messages.find((item) => item.id === messageId)
  if (!message) return false
  const translation = message.translation
  const analysis = message.analysis
  const translationDue = !translation || translation.status === 'pending' || failedOffline(translation)
  const analysisDue = !analysis || analysis.status === 'pending' || failedOffline(analysis)
  return translationDue || analysisDue
}

export function pendingSyncWork(sessions: readonly NegotiationSession[]): SyncWork[] {
  const work: SyncWork[] = []
  for (const session of sessions) {
    for (const message of session.messages) {
      if (isSyncEligible(session, message.id)) work.push({ kind: 'message', sessionId: session.id, messageId: message.id, createdAt: message.createdAt })
    }
    if (!session.deal) continue
    for (const field of fields) {
      const term = session.deal.terms[field]
      if (!term) continue
      const translation = term.translation
      if (!translation || translation.status === 'pending' || failedOffline(translation)) {
        work.push({ kind: 'term', sessionId: session.id, field, createdAt: session.deal.updatedAt || session.deal.createdAt, expectedText: term.text, sourceLanguage: term.languageCode })
      }
    }
  }
  const workId = (item: SyncWork) => item.kind === 'message' ? item.messageId : item.field
  return work.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.sessionId.localeCompare(b.sessionId) || workId(a).localeCompare(workId(b)))
}
