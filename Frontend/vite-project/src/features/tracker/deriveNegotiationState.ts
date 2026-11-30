import type { NegotiationSession, Speaker } from '../../types/session'
import type { AnalysisEvent, AnalysisTerm, ClarificationCode } from '../../types/analysis'

export interface TrackedItem {
  id: string
  messageId: string
  speaker: Speaker
  createdAt: string
  evidence: string
  verified: boolean
  event?: AnalysisEvent
  term?: AnalysisTerm
}

export interface OpenQuestion {
  id: string
  messageId: string
  speaker: Speaker
  code: ClarificationCode
  text: string
}

export interface NegotiationState {
  buyerOffer: TrackedItem | null
  sellerCounteroffer: TrackedItem | null
  offerHistory: TrackedItem[]
  terms: TrackedItem[]
  signals: TrackedItem[]
  openQuestions: OpenQuestion[]
  needsCheck: TrackedItem[]
  dismissed: TrackedItem[]
  analysisIncomplete: boolean
  analysisPending: boolean
}

const clarificationText: Record<ClarificationCode, string> = {
  ambiguous_price_basis: 'The price basis is unclear.',
  ambiguous_quantity: 'The quantity is unclear.',
  unclear_acceptance: 'It is unclear whether this is an acceptance.',
  unit_mismatch: 'The unit differs from the unit in the session details.',
  unclear_reference: 'It is unclear what this message refers to.',
}

const signalTypes = new Set(['acceptance', 'conditional_acceptance', 'rejection', 'change_request'])

export function deriveNegotiationState(session: NegotiationSession): NegotiationState {
  const state: NegotiationState = {
    buyerOffer: null, sellerCounteroffer: null, offerHistory: [], terms: [], signals: [],
    openQuestions: [], needsCheck: [], dismissed: [], analysisIncomplete: false, analysisPending: false,
  }
  const latestBySpeaker: Partial<Record<Speaker, TrackedItem>> = {}
  for (const message of [...session.messages].sort((a, b) => a.sequence - b.sequence)) {
    if (!message.analysis) continue
    if (message.analysis.status === 'failed' || message.analysis.status === 'unavailable') state.analysisIncomplete = true
    if (message.analysis.status === 'pending') state.analysisPending = true
    const dismissedIds = new Set(message.dismissedItemIds ?? [])
    message.analysis.events.forEach((event, index) => {
      const item: TrackedItem = {
        id: `${message.id}:event:${index}`, messageId: message.id, speaker: message.speaker,
        createdAt: message.createdAt, evidence: event.evidence, verified: event.verified, event,
      }
      if (dismissedIds.has(item.id)) { state.dismissed.push(item); return }
      if (event.type === 'price_proposal') {
        if (event.verified && event.amount !== null) {
          state.offerHistory.push(item)
          latestBySpeaker[message.speaker] = item
        } else state.needsCheck.push(item)
      } else if (signalTypes.has(event.type)) {
        if (event.verified) state.signals.push(item)
        else state.needsCheck.push(item)
      }
    })
    message.analysis.terms.forEach((term, index) => {
      const item: TrackedItem = {
        id: `${message.id}:term:${index}`, messageId: message.id, speaker: message.speaker,
        createdAt: message.createdAt, evidence: term.evidence, verified: term.verified, term,
      }
      if (dismissedIds.has(item.id)) state.dismissed.push(item)
      else if (term.verified) state.terms.push(item)
      else state.needsCheck.push(item)
    })
    message.analysis.clarifications.forEach((code, index) => state.openQuestions.push({
      id: `${message.id}:clarification:${index}`, messageId: message.id, speaker: message.speaker,
      code, text: clarificationText[code],
    }))
  }
  state.buyerOffer = latestBySpeaker.buyer ?? null
  state.sellerCounteroffer = latestBySpeaker.seller ?? null
  return state
}

export function isAcceptanceSignal(item: TrackedItem): boolean {
  return item.event?.type === 'acceptance'
}
