import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { dealLabelsFor } from '../../config/dealLabels'
import { supportedLanguages } from '../../config/languages'
import { units, type UnitCode } from '../../config/units'
import type { Deal, DealEditorValues, DealDraftContext, TermFieldName } from '../../types/deal'
import type { NegotiationSession, Speaker } from '../../types/session'
import { computeTotal } from './money'
import { termsFromEditor } from './dealLogic'
import { editorValuesFromDeal, validateDealValues } from './validation'

const termFields: readonly { key: TermFieldName; max: number }[] = [
  { key: 'quality', max: 200 }, { key: 'payment', max: 200 }, { key: 'delivery', max: 200 }, { key: 'discounts', max: 200 }, { key: 'additional', max: 300 },
]

export function TermsEditor({ session, deal, context, actor, locked, onSave }: { session: NegotiationSession; deal: Deal; context: DealDraftContext; actor: Speaker; locked: boolean; onSave: (terms: Deal['terms']) => Promise<boolean> }) {
  const [values, setValues] = useState<DealEditorValues>(() => editorValuesFromDeal(deal.terms, session.buyer.languageCode))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saveError, setSaveError] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const firstErrorRef = useRef<HTMLDivElement>(null)
  const savingRef = useRef(false)
  const [saving, setSaving] = useState(false)
  const loadedVersion = useRef(deal.version)
  const buyerLabels = dealLabelsFor(session.buyer.languageCode)
  const englishLabels = dealLabelsFor('en')
  const total = useMemo(() => computeTotal(values.pricePerUnit, values.quantity), [values.pricePerUnit, values.quantity])
  const latestOffers = useMemo(() => ({
    buyer: [...context.offerHints].reverse().find((offer) => offer.speaker === 'buyer'),
    seller: [...context.offerHints].reverse().find((offer) => offer.speaker === 'seller'),
  }), [context.offerHints])

  useEffect(() => {
    if (loadedVersion.current === deal.version) return
    loadedVersion.current = deal.version
    setValues(editorValuesFromDeal(deal.terms, session.buyer.languageCode))
    setErrors({})
    setConfirmClear(false)
  }, [deal.version, deal.terms, session.buyer.languageCode])
  useEffect(() => {
    if (Object.keys(errors).length) firstErrorRef.current?.focus()
  }, [errors])

  function updateValue<K extends keyof DealEditorValues>(key: K, value: DealEditorValues[K]) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  async function saveTerms(): Promise<boolean> {
    if (savingRef.current || locked) return false
    const validationErrors = validateDealValues(values)
    setErrors(validationErrors)
    setSaveError('')
    if (Object.keys(validationErrors).length) return false
    if ((deal.confirmations.buyer || deal.confirmations.seller) && !confirmClear) {
      setConfirmClear(true)
      return false
    }
    savingRef.current = true; setSaving(true)
    try {
      const result = await onSave(termsFromEditor(values, session.buyer.languageCode))
      if (!result) setSaveError('Could not save these terms. The previous deal remains unchanged.')
      else setConfirmClear(false)
      return result
    } finally { savingRef.current = false; setSaving(false) }
  }

  function chooseOffer(speaker: Speaker) {
    const offer = latestOffers[speaker]
    if (!offer) return
    updateValue('pricePerUnit', String(offer.amount))
    updateValue('priceSource', { kind: 'conversation', messageId: offer.messageId })
  }

  function chooseSuggestion(field: TermFieldName, suggestion: DealDraftContext['termSuggestions'][number]) {
    updateValue(field, suggestion.text)
    updateValue('termSources', { ...values.termSources, [field]: { kind: 'conversation', messageId: suggestion.messageId } })
    updateValue('termLanguages', { ...values.termLanguages, [field]: suggestion.languageCode })
  }

  const priceValue = values.pricePerUnit ? `₹${values.pricePerUnit}` : buyerLabels.notSpecified
  const priceSource = values.priceSource?.kind === 'conversation' ? 'Conversation message' : values.priceSource?.kind === 'manual' ? 'Entered manually' : ''

  return <section className="terms-editor" aria-labelledby="terms-editor-title">
    <div className="terms-editor-heading"><h2 id="terms-editor-title">Edit proposed terms</h2>{locked && <span>Terms are locked</span>}</div>
    {Object.keys(errors).length > 0 && <div ref={firstErrorRef} className="deal-error-summary" role="alert" tabIndex={-1}><strong>Check these fields:</strong><ul>{Object.entries(errors).map(([field, message]) => <li key={field}>{field}: {message}</li>)}</ul></div>}
    {saveError && <p role="alert" className="deal-error-summary">{saveError}</p>}
    {confirmClear && <div className="deal-confirm-clear" role="group" aria-label="Confirm edit"><p>Changing the terms will remove {deal.confirmations.buyer ? 'the buyer’s' : ''}{deal.confirmations.buyer && deal.confirmations.seller ? ' and ' : ''}{deal.confirmations.seller ? 'the seller’s' : ''} confirmation. Both people need to confirm again.</p><button type="button" className="button button--primary" disabled={saving} onClick={() => void saveTerms()}>{saving ? 'Saving…' : 'Save edits and clear confirmations'}</button><button type="button" className="button button--secondary" disabled={saving} onClick={() => setConfirmClear(false)}>Keep current terms</button></div>}
    <div className="deal-fields">
      <Field label={buyerLabels.product} english={englishLabels.product} error={errors.product}>
        <input aria-label={buyerLabels.product} value={values.product} maxLength={60} aria-invalid={Boolean(errors.product)} onChange={(event) => { updateValue('product', event.target.value); updateValue('productSource', { kind: 'manual' }) }} disabled={locked} />
      </Field>
      <Field label={buyerLabels.quantity} english={englishLabels.quantity} error={errors.quantity}>
        <input aria-label={buyerLabels.quantity} inputMode="decimal" value={values.quantity} aria-invalid={Boolean(errors.quantity)} onChange={(event) => { updateValue('quantity', event.target.value); updateValue('quantitySource', { kind: 'manual' }) }} disabled={locked} />
      </Field>
      <Field label={buyerLabels.unit} english={englishLabels.unit} error={errors.unit}>
        <select aria-label={buyerLabels.unit} value={values.unit} aria-invalid={Boolean(errors.unit)} onChange={(event) => { updateValue('unit', event.target.value as UnitCode); updateValue('unitSource', { kind: 'manual' }) }} disabled={locked}>{units.map((unit) => <option key={unit.code} value={unit.code}>{unit.shortLabel}</option>)}</select>
      </Field>
      <div className="price-chooser">
        <h3>{buyerLabels.pricePerUnit}<small>{englishLabels.pricePerUnit}</small></h3>
        {session.startingPrice && <p className="deal-hint">Setup starting price context: ₹{session.startingPrice.amount} / {session.item.unit} ({session.startingPrice.source}). This is context only; choose an offer or enter a price below.</p>}
        {context.hasUnitMismatch && <p className="deal-hint">A conversation offer uses a different unit. Choose carefully; no conversion is applied.</p>}
        <div className="offer-choice-row">
          {latestOffers.buyer && <OfferChoice session={session} offer={latestOffers.buyer} label={buyerLabels.useBuyerOffer} locked={locked} onChoose={() => chooseOffer('buyer')} />}
          {latestOffers.seller && <OfferChoice session={session} offer={latestOffers.seller} label={buyerLabels.useSellerOffer} locked={locked} onChoose={() => chooseOffer('seller')} />}
        </div>
        <Field label={buyerLabels.pricePerUnit} english={englishLabels.pricePerUnit} error={errors.pricePerUnit}>
          <input aria-label={buyerLabels.pricePerUnit} inputMode="decimal" value={values.pricePerUnit} aria-invalid={Boolean(errors.pricePerUnit)} onChange={(event) => { updateValue('pricePerUnit', event.target.value); updateValue('priceSource', event.target.value ? { kind: 'manual' } : null) }} disabled={locked} />
        </Field>
        <p className="selected-price-source">Selected price: {priceValue}{priceSource && ` · ${priceSource}`}</p>
        {total && <div className="deal-total"><span>{buyerLabels.totalAmount}<small>{englishLabels.totalAmount}</small></span><strong>{total.display}</strong><small>Calculated from quantity and price, rounded to the nearest paisa.</small></div>}
      </div>
      {termFields.map(({ key, max }) => <Field key={key} label={buyerLabels[key]} english={englishLabels[key]} error={errors[key]}>
        <textarea aria-label={buyerLabels[key]} maxLength={max} value={values[key]} aria-invalid={Boolean(errors[key])} onChange={(event) => { updateValue(key, event.target.value); updateValue('termSources', { ...values.termSources, [key]: { kind: 'manual' } }) }} disabled={locked} />
        <label className="term-language">Written in <select value={values.termLanguages[key] ?? session.buyer.languageCode} disabled={locked} onChange={(event) => updateValue('termLanguages', { ...values.termLanguages, [key]: event.target.value as DealEditorValues['termLanguages'][TermFieldName] })}>
          <option value={session.buyer.languageCode}>{supportedLanguages.find((language) => language.code === session.buyer.languageCode)?.nativeName}</option>
          {session.seller.languageCode !== session.buyer.languageCode && <option value={session.seller.languageCode}>{supportedLanguages.find((language) => language.code === session.seller.languageCode)?.nativeName}</option>}
        </select></label>
        <div className="suggestion-chips">{context.termSuggestions.filter((suggestion) => suggestion.kind === key).map((suggestion) => <button key={`${suggestion.messageId}:${key}`} type="button" disabled={locked} onClick={() => chooseSuggestion(key, suggestion)}>{buyerLabels.useThis}: “{suggestion.text}”</button>)}</div>
      </Field>)}
    </div>
    <button type="button" className="button button--primary" disabled={locked || saving} onClick={() => void saveTerms()}>{saving ? 'Saving…' : confirmClear ? 'Save edits and clear confirmations' : 'Save terms'}</button>
    {actor && <span className="sr-only">Editing as {actor}</span>}
  </section>
}

function Field({ label, english, error, children }: { label: string; english: string; error?: string; children: ReactNode }) {
  return <div className="deal-field"><div className="deal-field-label">{label}<small>{english}</small></div>{children}{error && <p className="field-error">{error}</p>}</div>
}

function OfferChoice({ session, offer, label, locked, onChoose }: { session: NegotiationSession; offer: DealDraftContext['offerHints'][number]; label: string; locked: boolean; onChoose: () => void }) {
  const unitMismatch = Boolean(offer.unit && offer.unit !== session.item.unit)
  return <div className="offer-choice"><p>{label}</p><strong>₹{offer.amount} / {offer.unit ?? session.item.unit}</strong>
    {unitMismatch && <small>This offer uses a different unit. Enter a price manually after reviewing it; no conversion was made.</small>}
    <button type="button" disabled={locked || unitMismatch} onClick={onChoose}>{label}</button>
    <a href={`/negotiation/${session.id}#message-${offer.messageId}`}>Source message</a>
  </div>
}
