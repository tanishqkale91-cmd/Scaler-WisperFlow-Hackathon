import { useEffect, useRef, useState, type FocusEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, ButtonLink } from '../components/common/Button'
import { Card } from '../components/common/Card'
import { Container } from '../components/common/Container'
import { Icon } from '../components/common/Icon'
import { Section } from '../components/common/Section'
import { supportedLanguages } from '../config/languages'
import { units } from '../config/units'
import {
  normalizeText,
  validateSetup,
  type SetupErrors,
  type SetupField,
  type SetupValues,
} from '../features/setup/validation'
import { setupCopy } from '../content/site'
import { useSessionRepository } from '../repositories/SessionRepositoryProvider'
import { createSessionId, type NegotiationSession } from '../types/session'

const initialValues: SetupValues = {
  buyerName: '', sellerName: '', buyerLanguage: '', sellerLanguage: '',
  product: '', quantity: '', unit: '', startingPrice: '', priceSource: '',
}

const fieldLabels: Record<SetupField, string> = {
  buyerName: 'Buyer name', sellerName: 'Seller name', buyerLanguage: 'Buyer language',
  sellerLanguage: 'Seller language', product: 'Product or service', quantity: 'Quantity',
  unit: 'Unit', startingPrice: 'Starting price per unit', priceSource: 'Who is this price from?',
}

const inputFields: readonly SetupField[] = [
  'buyerName', 'sellerName', 'buyerLanguage', 'sellerLanguage', 'product', 'quantity', 'unit', 'startingPrice', 'priceSource',
]

export function SetupPage() {
  const navigate = useNavigate()
  const sessionRepository = useSessionRepository()
  const [values, setValues] = useState<SetupValues>(initialValues)
  const [errors, setErrors] = useState<SetupErrors>({})
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const summaryRef = useRef<HTMLDivElement>(null)
  const submittingRef = useRef(false)
  const focusSummaryRef = useRef(false)

  useEffect(() => {
    if (!focusSummaryRef.current) return
    focusSummaryRef.current = false
    summaryRef.current?.focus()
  }, [errors])

  const sameLanguage = values.buyerLanguage !== '' && values.buyerLanguage === values.sellerLanguage
  const update = (field: SetupField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    setSaveError('')
  }

  function handleBlur(event: FocusEvent<HTMLInputElement | HTMLSelectElement>, field: SetupField) {
    if (!hasSubmitted) return
    const value = event.currentTarget.value
    const result = validateSetup({ ...values, [field]: value })
    const priceWasCleared = field === 'startingPrice' && !normalizeText(value)
    setErrors((current) => {
      const next = { ...current, [field]: result.errors[field] }
      if (priceWasCleared) delete next.priceSource
      return next
    })
  }

  function focusField(field: SetupField) {
    document.getElementById(field)?.focus()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current) return
    submittingRef.current = true
    setHasSubmitted(true)
    setSaveError('')

    const { errors: nextErrors, normalized } = validateSetup(values)
    setErrors(nextErrors)
    if (!normalized) {
      submittingRef.current = false
      focusSummaryRef.current = true
      return
    }

    setSaving(true)
    const now = new Date().toISOString()
    const session: NegotiationSession = {
      id: createSessionId(),
      createdAt: now,
      updatedAt: now,
      buyer: { name: normalized.buyerName, languageCode: normalized.buyerLanguage },
      seller: { name: normalized.sellerName, languageCode: normalized.sellerLanguage },
      item: { product: normalized.product, quantity: normalized.quantity, unit: normalized.unit },
      startingPrice: normalized.startingPrice === null || normalized.priceSource === null
        ? null
        : {
            amount: normalized.startingPrice,
            currency: 'INR',
            perUnit: true,
            source: normalized.priceSource,
          },
      status: 'active',
      activeSpeaker: 'buyer',
      messages: [],
    }

    try {
      const result = await sessionRepository.save(session)
      if (result.success) {
      navigate(`/negotiation/${encodeURIComponent(session.id)}`)
      } else setSaveError(result.error)
    } catch {
      setSaveError('Could not save this negotiation on this device. Storage may be full.')
    } finally {
      submittingRef.current = false
      setSaving(false)
    }
  }

  const fieldProps = (field: SetupField) => ({
    id: field,
    name: field,
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `${field}-error` : undefined,
    onBlur: (event: FocusEvent<HTMLInputElement | HTMLSelectElement>) => handleBlur(event, field),
  })

  const errorSummary = inputFields.filter((field) => errors[field])

  return (
    <Section className="setup-page" aria-labelledby="setup-title">
      <Container>
        <div className="setup-heading">
          <span className="prototype-note"><span className="prototype-dot" aria-hidden="true" />{setupCopy.status}</span>
          <h1 id="setup-title">{setupCopy.title}</h1>
          <p>{setupCopy.description}</p>
        </div>

        <Card className="setup-card">
          {errorSummary.length > 0 && (
            <div className="form-error-summary" ref={summaryRef} tabIndex={-1} aria-labelledby="error-summary-title">
              <h2 id="error-summary-title">Please check these fields</h2>
              <ul>
                {errorSummary.map((field) => (
                  <li key={field}>
                    <a href={`#${field}`} onClick={(event) => { event.preventDefault(); focusField(field) }}>
                      {fieldLabels[field]}: {errors[field]}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <fieldset className="setup-group">
              <legend>Who is negotiating</legend>
              <div className="setup-grid">
                <div className="form-field">
                  <label htmlFor="buyerName">Buyer name <span className="optional-label">(optional)</span></label>
                  <input {...fieldProps('buyerName')} type="text" autoComplete="name" value={values.buyerName} onChange={(event) => update('buyerName', event.target.value)} />
                  <FieldError field="buyerName" errors={errors} />
                </div>
                <div className="form-field">
                  <label htmlFor="sellerName">Seller name <span className="optional-label">(optional)</span></label>
                  <input {...fieldProps('sellerName')} type="text" value={values.sellerName} onChange={(event) => update('sellerName', event.target.value)} />
                  <FieldError field="sellerName" errors={errors} />
                </div>
                <div className="form-field">
                  <label htmlFor="buyerLanguage">Buyer language</label>
                  <select {...fieldProps('buyerLanguage')} value={values.buyerLanguage} onChange={(event) => update('buyerLanguage', event.target.value)}>
                    <option value="">Select a language</option>
                    {supportedLanguages.map((language) => <option key={language.code} value={language.code} lang={language.bcp47Tag}>{language.nativeName} ({language.englishName})</option>)}
                  </select>
                  <FieldError field="buyerLanguage" errors={errors} />
                </div>
                <div className="form-field">
                  <label htmlFor="sellerLanguage">Seller language</label>
                  <select {...fieldProps('sellerLanguage')} value={values.sellerLanguage} onChange={(event) => update('sellerLanguage', event.target.value)}>
                    <option value="">Select a language</option>
                    {supportedLanguages.map((language) => <option key={language.code} value={language.code} lang={language.bcp47Tag}>{language.nativeName} ({language.englishName})</option>)}
                  </select>
                  <FieldError field="sellerLanguage" errors={errors} />
                </div>
              </div>
              {sameLanguage && <p className="form-note" role="status">Both people selected the same language, so no translation will be needed.</p>}
            </fieldset>

            <fieldset className="setup-group">
              <legend>What is being traded</legend>
              <div className="setup-grid">
                <div className="form-field form-field--wide">
                  <label htmlFor="product">Product or service</label>
                  <input {...fieldProps('product')} type="text" value={values.product} onChange={(event) => update('product', event.target.value)} />
                  <FieldError field="product" errors={errors} />
                </div>
                <div className="form-field">
                  <label htmlFor="quantity">Quantity</label>
                  <input {...fieldProps('quantity')} type="text" inputMode="decimal" autoComplete="off" value={values.quantity} onChange={(event) => update('quantity', event.target.value)} />
                  <span className="field-help">Use digits and a decimal point if needed.</span>
                  <FieldError field="quantity" errors={errors} />
                </div>
                <div className="form-field">
                  <label htmlFor="unit">Unit</label>
                  <select {...fieldProps('unit')} value={values.unit} onChange={(event) => update('unit', event.target.value)}>
                    <option value="">Select a unit</option>
                    {units.map((unit) => <option key={unit.code} value={unit.code}>{unit.label}</option>)}
                  </select>
                  <FieldError field="unit" errors={errors} />
                </div>
              </div>
            </fieldset>

            <fieldset className="setup-group setup-group--last">
              <legend>Starting price (optional)</legend>
              <p className="group-description">Only fill this if one of you already has a price in mind. This is context, not an offer.</p>
              <div className="setup-grid">
                <div className="form-field">
                  <label htmlFor="startingPrice">Starting price per unit <span className="optional-label">(optional)</span></label>
                  <div className="currency-input"><span aria-hidden="true">₹</span><input {...fieldProps('startingPrice')} type="text" inputMode="decimal" autoComplete="off" value={values.startingPrice} onChange={(event) => update('startingPrice', event.target.value)} /></div>
                  <span className="field-help">Amount in Indian rupees.</span>
                  <FieldError field="startingPrice" errors={errors} />
                </div>
                {normalizeText(values.startingPrice) && (
                  <div className="form-field">
                    <label htmlFor="priceSource">Who is this price from?</label>
                    <select {...fieldProps('priceSource')} value={values.priceSource} onChange={(event) => update('priceSource', event.target.value)}>
                      <option value="">Select a source</option>
                      <option value="buyer">Buyer’s budget</option>
                      <option value="seller">Seller’s asking price</option>
                    </select>
                    <FieldError field="priceSource" errors={errors} />
                  </div>
                )}
              </div>
            </fieldset>

            {saveError && <p className="form-save-error" role="alert">{saveError}</p>}
            <div className="setup-actions">
              <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Start negotiation'}</Button>
              <ButtonLink to="/" variant="secondary"><Icon name="arrow-right" size={17} style={{ transform: 'rotate(180deg)' }} />{setupCopy.backLabel}</ButtonLink>
            </div>
          </form>
        </Card>
      </Container>
    </Section>
  )
}

function FieldError({ field, errors }: { field: SetupField; errors: SetupErrors }) {
  return errors[field] ? <span className="field-error" id={`${field}-error`}>{errors[field]}</span> : null
}
