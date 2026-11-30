import { units } from '../../config/units'
import { deriveNegotiationState } from '../tracker/deriveNegotiationState'
import { supportedLanguages } from '../../config/languages'
import type { LanguageCode, NegotiationSession, Speaker } from '../../types/session'
import type { Deal, DealEvent, DealStatus, DealTerms, FieldSource, TermFieldName, TextTerm, DealDraftContext, TermSuggestion } from '../../types/deal'
import { computeTotal } from './money'
import { editorValuesFromDeal, validateDealValues } from './validation'
import type { DealEditorValues } from '../../types/deal'

const termFields: readonly TermFieldName[] = ['quality', 'payment', 'delivery', 'discounts', 'additional']

export function canonicalTermsSnapshot(terms: DealTerms): string {
  const termSnapshot = (term: TextTerm | null) => term ? { text: term.text, languageCode: term.languageCode } : null
  return JSON.stringify({
    product: terms.product.value,
    quantity: terms.quantity.value,
    unit: terms.unit.value,
    pricePerUnit: terms.pricePerUnit.value,
    quality: termSnapshot(terms.quality),
    payment: termSnapshot(terms.payment),
    delivery: termSnapshot(terms.delivery),
    discounts: termSnapshot(terms.discounts),
    additional: termSnapshot(terms.additional),
  })
}

export function confirmationIsValid(deal: Deal, speaker: Speaker): boolean {
  const confirmation = deal.confirmations[speaker]
  return Boolean(confirmation && confirmation.termsVersion === deal.version && confirmation.termsSnapshot === canonicalTermsSnapshot(deal.terms))
}

export function deriveDealStatus(deal: Deal): DealStatus {
  if (deal.rejection) return 'rejected'
  if (deal.changeRequest) return 'changes_requested'
  const buyer = confirmationIsValid(deal, 'buyer')
  const seller = confirmationIsValid(deal, 'seller')
  if (buyer && seller) return 'confirmed'
  if (buyer) return 'awaiting_seller'
  if (seller) return 'awaiting_buyer'
  return 'draft'
}

export function buildDealDraft(session: NegotiationSession, now = new Date().toISOString(), id = makeDealId()): Deal {
  return {
    id,
    sessionId: session.id,
    version: 1,
    createdAt: now,
    updatedAt: now,
    terms: {
      product: { value: session.item.product, source: { kind: 'setup' } },
      quantity: { value: String(session.item.quantity), source: { kind: 'setup' } },
      unit: { value: session.item.unit, source: { kind: 'setup' } },
      pricePerUnit: { value: null, source: null },
      quality: null,
      payment: null,
      delivery: null,
      discounts: null,
      additional: null,
    },
    confirmations: { buyer: null, seller: null },
    changeRequest: null,
    rejection: null,
    history: [{ type: 'draft_created', actor: 'system', at: now }],
  }
}

export function buildDealDraftContext(session: NegotiationSession): DealDraftContext {
  const state = deriveNegotiationState(session)
  const offerHints = state.offerHistory.map((item) => ({
    speaker: item.speaker,
    amount: item.event?.amount ?? 0,
    unit: item.event?.unit ?? null,
    messageId: item.messageId,
    evidence: item.evidence,
    verified: true as const,
  }))
  const termSuggestions: TermSuggestion[] = state.terms.flatMap((item) => {
    if (!item.term || !item.verified) return []
    const kind: TermFieldName = item.term.kind === 'quality' || item.term.kind === 'payment' || item.term.kind === 'delivery' || item.term.kind === 'discount'
      ? item.term.kind === 'discount' ? 'discounts' : item.term.kind
      : 'additional'
    return [{ kind, text: item.evidence, languageCode: session.messages.find((message) => message.id === item.messageId)?.originalLanguageCode ?? (item.speaker === 'buyer' ? session.buyer.languageCode : session.seller.languageCode), messageId: item.messageId, speaker: item.speaker, verified: true }]
  })
  const acceptanceMessages = state.signals.filter((item) => item.event?.type === 'acceptance' || item.event?.type === 'conditional_acceptance').map((item) => ({
    messageId: item.messageId, sequence: session.messages.find((message) => message.id === item.messageId)?.sequence ?? 0, speaker: item.speaker,
  }))
  const clarificationMessages = state.openQuestions.map((question) => ({ messageId: question.messageId, sequence: session.messages.find((message) => message.id === question.messageId)?.sequence ?? 0 }))
  const hasUnitMismatch = offerHints.some((offer) => offer.unit && offer.unit !== session.item.unit)
  return { offerHints, termSuggestions, acceptanceMessages, clarificationMessages, hasUnitMismatch }
}

export function termsFromEditor(values: DealEditorValues, languageCode: LanguageCode): DealTerms {
  const textTerm = (value: string, field: TermFieldName): TextTerm | null => value.trim() ? { text: value.trim(), languageCode: values.termLanguages[field] ?? languageCode, source: values.termSources[field] ?? { kind: 'manual' } } : null
  const price = values.pricePerUnit.trim()
  return {
    product: { value: values.product.trim(), source: values.productSource },
    quantity: { value: values.quantity.trim(), source: values.quantitySource },
    unit: { value: values.unit, source: values.unitSource },
    pricePerUnit: { value: price || null, source: price ? values.priceSource ?? { kind: 'manual' } : null },
    quality: textTerm(values.quality, 'quality'),
    payment: textTerm(values.payment, 'payment'),
    delivery: textTerm(values.delivery, 'delivery'),
    discounts: textTerm(values.discounts, 'discounts'),
    additional: textTerm(values.additional, 'additional'),
  }
}

export type DealTransitionResult = { success: true; deal: Deal } | { success: false; error: string }

export function updateDealTerms(deal: Deal, terms: DealTerms, actor: Speaker, now = new Date().toISOString()): DealTransitionResult {
  const status = deriveDealStatus(deal)
  if (status === 'rejected' || status === 'confirmed') return { success: false, error: 'These terms are locked.' }
  if (canonicalTermsSnapshot(deal.terms) === canonicalTermsSnapshot(terms)) return { success: true, deal }
  const cleared = (['buyer', 'seller'] as const).filter((speaker) => deal.confirmations[speaker] !== null)
  const history: DealEvent[] = [...deal.history, { type: 'terms_edited', actor, at: now, version: deal.version + 1 }]
  if (cleared.length) history.push({ type: 'confirmations_cleared', actor, at: now, cleared, reason: 'terms_edited' })
  return { success: true, deal: { ...deal, terms, version: deal.version + 1, updatedAt: now, confirmations: { buyer: null, seller: null }, changeRequest: null, history } }
}

export function recordDealConfirmation(deal: Deal, speaker: Speaker, now = new Date().toISOString()): DealTransitionResult {
  const status = deriveDealStatus(deal)
  if (status === 'rejected' || status === 'confirmed') return { success: false, error: 'This deal is locked and cannot be confirmed again.' }
  const editorValues = editorValuesFromDeal(deal.terms, 'en')
  if (Object.keys(validateDealValues(editorValues)).length || !computeTotal(deal.terms.pricePerUnit.value ?? '', deal.terms.quantity.value)) {
    return { success: false, error: 'Complete all required deal terms before confirming.' }
  }
  if (deal.terms["quality"]?.translation?.status === 'pending' || deal.terms.payment?.translation?.status === 'pending' || deal.terms.delivery?.translation?.status === 'pending' || deal.terms.discounts?.translation?.status === 'pending' || deal.terms.additional?.translation?.status === 'pending') {
    return { success: false, error: 'Wait until term translations finish before confirming.' }
  }
  if (confirmationIsValid(deal, speaker)) return { success: true, deal }
  const at = now
  const confirmation = { by: speaker, at, termsVersion: deal.version, termsSnapshot: canonicalTermsSnapshot(deal.terms) }
  const next: Deal = { ...deal, confirmations: { ...deal.confirmations, [speaker]: confirmation }, updatedAt: at, history: [...deal.history, { type: 'confirmation_recorded', actor: speaker, at, version: deal.version }] }
  if (confirmationIsValid(next, speaker === 'buyer' ? 'seller' : 'buyer')) {
    return { success: true, deal: { ...next, history: [...next.history, { type: 'confirmed', actor: 'system', at, version: next.version }] } }
  }
  return { success: true, deal: next }
}

export function requestDealChanges(deal: Deal, speaker: Speaker, note: string, now = new Date().toISOString()): DealTransitionResult {
  const status = deriveDealStatus(deal)
  if (status === 'rejected' || status === 'confirmed') return { success: false, error: 'This deal is locked.' }
  if (note.trim().length > 200) return { success: false, error: 'Use 200 characters or fewer.' }
  const changeRequest = { by: speaker, note: note.trim() || null, at: now }
  return { success: true, deal: { ...deal, changeRequest, updatedAt: now, history: [...deal.history, { type: 'changes_requested', actor: speaker, at: now, note: changeRequest.note }] } }
}

export function rejectDeal(deal: Deal, speaker: Speaker, now = new Date().toISOString()): DealTransitionResult {
  if (deriveDealStatus(deal) === 'confirmed' || deriveDealStatus(deal) === 'rejected') return { success: false, error: 'This deal is locked.' }
  return { success: true, deal: { ...deal, rejection: { by: speaker, at: now }, updatedAt: now, history: [...deal.history, { type: 'rejected', actor: speaker, at: now }] } }
}

export function sourceForOfferHint(source: FieldSource): string | null {
  return source.kind === 'conversation' ? source.messageId : null
}

export function validateDealSnapshotForConfirmation(deal: Deal): boolean {
  const snapshot = canonicalTermsSnapshot(deal.terms)
  return (['buyer', 'seller'] as const).every((speaker) => {
    const confirmation = deal.confirmations[speaker]
    return !confirmation || (confirmation.termsSnapshot === snapshot && confirmation.termsVersion === deal.version)
  })
}

function makeDealId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `deal-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function validDealRecord(value: unknown): value is Deal {
  if (typeof value !== 'object' || value === null) return false
  const deal = value as Partial<Deal>
  if (typeof deal.id !== 'string' || typeof deal.sessionId !== 'string' || !Number.isInteger(deal.version) || (deal.version ?? 0) < 1 ||
    typeof deal.createdAt !== 'string' || Number.isNaN(Date.parse(deal.createdAt)) || typeof deal.updatedAt !== 'string' || Number.isNaN(Date.parse(deal.updatedAt)) ||
    typeof deal.terms !== 'object' || deal.terms === null || typeof deal.confirmations !== 'object' || deal.confirmations === null || !Array.isArray(deal.history)) return false
  const term = deal.terms as DealTerms
  if (!isRecord(term.product) || typeof term.product.value !== 'string' || term.product.value.length > 60 || !isSource(term.product.source) ||
    !isRecord(term.quantity) || typeof term.quantity.value !== 'string' || !isSource(term.quantity.source) ||
    !isRecord(term.unit) || typeof term.unit.value !== 'string' || !units.some((unit) => unit.code === term.unit.value) || !isSource(term.unit.source) ||
    !isRecord(term.pricePerUnit) || !(term.pricePerUnit.value === null || (typeof term.pricePerUnit.value === 'string' && term.pricePerUnit.value.length <= 32)) ||
    !(term.pricePerUnit.source === null || isSource(term.pricePerUnit.source))) return false
  if (!termFields.every((field) => term[field] === null || isTextTerm(term[field], field === 'additional' ? 300 : 200))) return false
  const confirmations = deal.confirmations as Deal['confirmations']
  if (!(confirmations.buyer === null || isConfirmation(confirmations.buyer, 'buyer', deal.version as number)) ||
    !(confirmations.seller === null || isConfirmation(confirmations.seller, 'seller', deal.version as number))) return false
  if (!(deal.changeRequest === null || (isRecord(deal.changeRequest) && isSpeaker(deal.changeRequest.by) && validDate(deal.changeRequest.at) && (deal.changeRequest.note === null || (typeof deal.changeRequest.note === 'string' && deal.changeRequest.note.length <= 200))))) return false
  if (!(deal.rejection === null || (isRecord(deal.rejection) && isSpeaker(deal.rejection.by) && validDate(deal.rejection.at)))) return false
  return deal.history.every((event) => isRecord(event) && validDate(event.at) && isSpeakerOrSystem(event.actor) && typeof event.type === 'string' && ['draft_created', 'terms_edited', 'confirmations_cleared', 'confirmation_recorded', 'confirmed', 'changes_requested', 'rejected'].includes(event.type))
}

function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value) }
function validDate(value: unknown): value is string { return typeof value === 'string' && !Number.isNaN(Date.parse(value)) }
function isSpeaker(value: unknown): value is Speaker { return value === 'buyer' || value === 'seller' }
function isSpeakerOrSystem(value: unknown): boolean { return isSpeaker(value) || value === 'system' }
function isSource(value: unknown): value is FieldSource {
  return isRecord(value) && (value.kind === 'setup' || value.kind === 'manual' || (value.kind === 'conversation' && typeof value.messageId === 'string' && value.messageId.length > 0 && value.messageId.length <= 128))
}
function isConfirmation(value: unknown, speaker: Speaker, version: number): boolean {
  return isRecord(value) && value.by === speaker && validDate(value.at) && value.termsVersion === version && typeof value.termsSnapshot === 'string' && value.termsSnapshot.length <= 5000
}
function isTextTerm(value: unknown, max: number): boolean {
  if (!isRecord(value) || typeof value.text !== 'string' || value.text.length > max || typeof value.languageCode !== 'string' || !supportedLanguages.some((language) => language.code === value.languageCode) || !isSource(value.source)) return false
  if (value.translation === undefined) return true
  const translation = value.translation
  return isRecord(translation) && ['pending', 'done', 'failed', 'not_needed'].includes(String(translation.status)) &&
    (translation.text === null || typeof translation.text === 'string' && translation.text.length <= 600) &&
    typeof translation.targetLanguageCode === 'string' && supportedLanguages.some((language) => language.code === translation.targetLanguageCode) &&
    (translation.provider === null || translation.provider === 'sarvam' || translation.provider === 'demo') && typeof translation.simulated === 'boolean' &&
    (translation.errorCode === null || typeof translation.errorCode === 'string' && translation.errorCode.length <= 80)
}
