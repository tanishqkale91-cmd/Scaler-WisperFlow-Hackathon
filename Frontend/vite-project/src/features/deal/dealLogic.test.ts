import { describe, expect, it } from 'vitest'
import { buildDealDraft, buildDealDraftContext, canonicalTermsSnapshot, confirmationIsValid, deriveDealStatus, recordDealConfirmation, rejectDeal, requestDealChanges, termsFromEditor, updateDealTerms } from './dealLogic'
import { computeTotal } from './money'
import { editorValuesFromDeal, validateDealValues } from './validation'
import type { DealTerms } from '../../types/deal'
import type { NegotiationSession } from '../../types/session'
import { normalizeNegotiationSession } from '../../types/session'

const session = (messages: NegotiationSession['messages'] = []): NegotiationSession => ({
  id: 'session-1', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  buyer: { name: 'Buyer', languageCode: 'en' }, seller: { name: 'Seller', languageCode: 'hi' },
  item: { product: 'Onions', quantity: 2.345, unit: 'kg' }, startingPrice: { amount: 19, currency: 'INR', perUnit: true, source: 'buyer' },
  status: 'ended', activeSpeaker: 'buyer', messages,
})

const completeTerms = (): DealTerms => ({
  product: { value: 'Onions', source: { kind: 'manual' } }, quantity: { value: '2.345', source: { kind: 'manual' } },
  unit: { value: 'kg', source: { kind: 'manual' } }, pricePerUnit: { value: '19.99', source: { kind: 'manual' } },
  quality: null, payment: null, delivery: null, discounts: null, additional: null,
})

describe('deal money and pure logic', () => {
  it('calculates exact totals with 3-decimal quantity, 2-decimal price and half-up rounding', () => {
    expect(computeTotal('19.99', '2.345')).toEqual({ paise: '4688', display: '₹46.88' })
    expect(computeTotal('1.00', '0.005')?.paise).toBe('1')
    expect(computeTotal('0.10', '0.200')?.display).toBe('₹0.02')
  })

  it('handles large exact values without floating point money arithmetic', () => {
    expect(computeTotal('1000000.00', '1000000.000')).toEqual({ paise: '100000000000000', display: '₹10,00,00,00,00,000.00' })
  })

  it('validates required fields, decimal precision and optional text limits', () => {
    const values = { ...editorValuesFromDeal(completeTerms(), 'en'), product: '', quantity: '0', pricePerUnit: '1.001', quality: 'x'.repeat(201) }
    expect(validateDealValues(values)).toMatchObject({ product: expect.any(String), quantity: expect.any(String), pricePerUnit: expect.any(String), quality: expect.any(String) })
    expect(validateDealValues({ ...values, product: 'Onions', quantity: '1.125', pricePerUnit: '1.25', quality: 'good' })).toEqual({})
  })

  it('keeps canonical snapshots stable and changes them when any term changes', () => {
    const first = completeTerms()
    const second = { ...first, quality: null }
    expect(canonicalTermsSnapshot(first)).toBe(canonicalTermsSnapshot(second))
    expect(canonicalTermsSnapshot(first)).not.toBe(canonicalTermsSnapshot({ ...first, quantity: { ...first.quantity, value: '2.346' } }))
    expect(canonicalTermsSnapshot(first)).not.toBe(canonicalTermsSnapshot({ ...first, quality: { text: 'Grade A', languageCode: 'en', source: { kind: 'manual' } } }))
  })

  it('starts drafts with setup provenance and leaves price and all text terms empty', () => {
    const draft = buildDealDraft(session(), '2026-01-02T00:00:00.000Z', 'deal-1')
    expect(draft.terms.product.source).toEqual({ kind: 'setup' })
    expect(draft.terms.quantity.source).toEqual({ kind: 'setup' })
    expect(draft.terms.pricePerUnit).toEqual({ value: null, source: null })
    expect([draft.terms.quality, draft.terms.payment, draft.terms.delivery, draft.terms.discounts, draft.terms.additional]).toEqual([null, null, null, null, null])
  })

  it('offers only verified and non-dismissed tracker suggestions', () => {
    const messages: NegotiationSession['messages'] = [{
      id: 'm1', sequence: 1, speaker: 'buyer', originalText: 'fresh onions', originalLanguageCode: 'en', inputMethod: 'text', createdAt: '2026-01-01T00:00:00.000Z',
      dismissedItemIds: ['m1:term:0'], translation: undefined,
      analysis: { status: 'done', provider: 'demo', simulated: true, errorCode: null, clarifications: [], events: [{ type: 'price_proposal', amount: 20, unit: 'kg', evidence: '₹20 per kg', verified: true, confidence: 'high' }], terms: [{ kind: 'quality', evidence: 'fresh onions', verified: true }, { kind: 'payment', evidence: 'cash', verified: true }, { kind: 'delivery', evidence: 'tomorrow', verified: false }] },
    }]
    const context = buildDealDraftContext(session(messages))
    expect(context.offerHints).toHaveLength(1)
    expect(context.termSuggestions.map((suggestion) => suggestion.text)).toEqual(['cash'])
  })

  it('derives draft, awaiting either party, confirmed, changes requested and rejected states', () => {
    const base = { ...buildDealDraft(session()), terms: completeTerms() }
    expect(deriveDealStatus(base)).toBe('draft')
    const buyer = recordDealConfirmation(base, 'buyer', '2026-01-03T00:00:00.000Z')
    expect(buyer.success && deriveDealStatus(buyer.deal)).toBe('awaiting_seller')
    const sellerOnly = recordDealConfirmation(base, 'seller', '2026-01-03T00:00:00.000Z')
    expect(sellerOnly.success && deriveDealStatus(sellerOnly.deal)).toBe('awaiting_buyer')
    if (!buyer.success) throw new Error('expected buyer confirmation')
    const both = recordDealConfirmation(buyer.deal, 'seller', '2026-01-03T00:01:00.000Z')
    expect(both.success && deriveDealStatus(both.deal)).toBe('confirmed')
    if (!both.success) throw new Error('expected second confirmation')
    expect(confirmationIsValid(both.deal, 'buyer')).toBe(true)
    const changeRequest = requestDealChanges(base, 'seller', 'Change delivery')
    expect(changeRequest.success && deriveDealStatus(changeRequest.deal)).toBe('changes_requested')
    const rejected = rejectDeal(base, 'buyer')
    expect(rejected.success && deriveDealStatus(rejected.deal)).toBe('rejected')
  })

  it('clears confirmations and change requests when terms change, and rejects edits after confirmation', () => {
    const base = { ...buildDealDraft(session()), terms: completeTerms() }
    const first = recordDealConfirmation(base, 'buyer', '2026-01-03T00:00:00.000Z')
    if (!first.success) throw new Error('expected confirmation')
    const edited = updateDealTerms(first.deal, { ...completeTerms(), product: { value: 'Red onions', source: { kind: 'manual' } } }, 'seller', '2026-01-04T00:00:00.000Z')
    expect(edited.success && edited.deal.confirmations).toEqual({ buyer: null, seller: null })
    expect(edited.success && deriveDealStatus(edited.deal)).toBe('draft')
    expect(confirmationIsValid(edited.success ? edited.deal : first.deal, 'buyer')).toBe(false)
    expect(edited.success && edited.deal.history.some((event) => event.type === 'confirmations_cleared' && event.cleared.includes('buyer'))).toBe(true)
    const allConfirmed = recordDealConfirmation(first.deal, 'seller')
    if (!allConfirmed.success) throw new Error('expected confirmation')
    expect(updateDealTerms(allConfirmed.deal, completeTerms(), 'buyer').success).toBe(false)
  })

  it('makes rejection final and keeps old sessions without deals valid', () => {
    const deal = { ...buildDealDraft(session()), terms: completeTerms() }
    const rejected = rejectDeal(deal, 'seller')
    if (!rejected.success) throw new Error('expected rejection')
    expect(recordDealConfirmation(rejected.deal, 'buyer').success).toBe(false)
    expect(normalizeNegotiationSession(session())).toMatchObject({ id: 'session-1', status: 'ended' })
    const malformed = normalizeNegotiationSession({ ...session(), deal: { id: 'broken', terms: {} } })
    expect(malformed?.deal).toBeUndefined()
  })

  it('uses conversation and manual provenance without copying a value automatically', () => {
    const draft = buildDealDraft(session())
    const values = editorValuesFromDeal(draft.terms, 'en')
    expect(values.pricePerUnit).toBe('')
    const selected = { ...values, pricePerUnit: '20', priceSource: { kind: 'conversation' as const, messageId: 'm-price' } }
    expect(termsFromEditor(selected, 'en').pricePerUnit.source).toEqual({ kind: 'conversation', messageId: 'm-price' })
  })
})
