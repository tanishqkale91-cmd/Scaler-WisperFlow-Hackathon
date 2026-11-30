import { dealLabelsFor } from '../../config/dealLabels'
import { supportedLanguages } from '../../config/languages'
import type { Deal, TermFieldName } from '../../types/deal'
import type { LanguageCode } from '../../types/session'
import { computeTotal, formatInrValue } from './money'
import { StatusBadge } from './StatusBadge'

const fields: readonly TermFieldName[] = ['quality', 'payment', 'delivery', 'discounts', 'additional']

export function DealSummary({ deal, buyerLanguage, sellerLanguage, onRetryTranslation }: { deal: Deal; buyerLanguage: LanguageCode; sellerLanguage: LanguageCode; onRetryTranslation?: (field: TermFieldName) => void }) {
  return <section className="deal-summary" aria-label="Bilingual deal summary">
    <div className="deal-summary-heading"><StatusBadge status={deal} /><span>Version {deal.version}</span></div>
    <div className="deal-summary-columns">
      <SummaryColumn deal={deal} language={buyerLanguage} onRetryTranslation={onRetryTranslation} />
      {sellerLanguage !== buyerLanguage && <SummaryColumn deal={deal} language={sellerLanguage} onRetryTranslation={onRetryTranslation} />}
    </div>
    <p className="deal-localization-note">Localized labels are AI-written and have not been reviewed by a native speaker.</p>
  </section>
}

function SummaryColumn({ deal, language, onRetryTranslation }: { deal: Deal; language: LanguageCode; onRetryTranslation?: (field: TermFieldName) => void }) {
  const labels = dealLabelsFor(language)
  const english = dealLabelsFor('en')
  const unit = deal.terms.unit.value
  const total = deal.terms.pricePerUnit.value ? computeTotal(deal.terms.pricePerUnit.value, deal.terms.quantity.value) : null
  const termLabel: Record<TermFieldName, string> = { quality: labels.quality, payment: labels.payment, delivery: labels.delivery, discounts: labels.discounts, additional: labels.additional }
  const englishTermLabel: Record<TermFieldName, string> = { quality: english.quality, payment: english.payment, delivery: english.delivery, discounts: english.discounts, additional: english.additional }
  return <div className="deal-summary-column" lang={language}>
    <h3>{supportedLanguages.find((item) => item.code === language)?.nativeName ?? language}</h3>
    <dl className="deal-summary-list">
    <SummaryRow label={labels.product} englishLabel={english.product} value={deal.terms.product.value || labels.notSpecified} />
    <SummaryRow label={labels.quantity} englishLabel={english.quantity} value={`${deal.terms.quantity.value} ${unit}`} />
    <SummaryRow label={labels.pricePerUnit} englishLabel={english.pricePerUnit} value={deal.terms.pricePerUnit.value ? `${formatInrValue(deal.terms.pricePerUnit.value)} / ${unit}` : labels.notSpecified} />
    {total && <SummaryRow label={labels.totalAmount} englishLabel={english.totalAmount} value={total.display} detail="Calculated from quantity and price, rounded to the nearest paisa." />}
    {fields.map((field) => <TermSummaryRow key={field} deal={deal} field={field} label={termLabel[field]} englishLabel={englishTermLabel[field]} notSpecified={labels.notSpecified} language={language} onRetryTranslation={onRetryTranslation} />)}
    </dl>
    <p className="deal-translation-note">{labels.translationsNote}<small>{english.translationsNote}</small></p>
  </div>
}

function SummaryRow({ label, englishLabel, value, detail }: { label: string; englishLabel: string; value: string; detail?: string }) {
  return <div className="deal-summary-row"><dt>{label}<small>{englishLabel}</small></dt><dd>{value}{detail && <small>{detail}</small>}</dd></div>
}

function TermSummaryRow({ deal, field, label, englishLabel, notSpecified, language, onRetryTranslation }: { deal: Deal; field: TermFieldName; label: string; englishLabel: string; notSpecified: string; language: LanguageCode; onRetryTranslation?: (field: TermFieldName) => void }) {
  const term = deal.terms[field]
  if (!term) return <SummaryRow label={label} englishLabel={englishLabel} value={notSpecified} />
  const translation = term.translation
  const useTranslation = translation?.status === 'done' && translation.targetLanguageCode === language && translation.text
  const value = useTranslation ? translation.text! : term.text
  const labels = dealLabelsFor(language)
  return <div className="deal-summary-row"><dt>{label}<small>{englishLabel}</small></dt><dd>
    <span lang={useTranslation ? language : term.languageCode}>{value}</span>
    {useTranslation && translation.provider && <span className="deal-provider-badge">{translation.simulated ? 'Demo (simulated)' : translation.provider === 'sarvam' ? 'Sarvam AI' : 'AI'}</span>}
    {!useTranslation && translation?.status === 'failed' && <span className="term-translation-error">{translation.errorCode === 'offline' ? 'Needs internet' : translation.errorCode === 'demo_phrase_unknown' ? 'Demo mode can only translate a few sample phrases. Try one of the sample phrases.' : translation.errorCode === 'translation_unavailable' ? 'Translating deal terms is not available with this AI server yet.' : labels.notTranslated}</span>}
    {translation?.status === 'pending' && <span className="term-translation-error">Translating…</span>}
    {translation?.status === 'failed' && !['demo_phrase_unknown', 'translation_unavailable'].includes(translation.errorCode ?? '') && onRetryTranslation && <button type="button" className="term-translate-retry" onClick={() => onRetryTranslation(field)}>Retry translation</button>}
  </dd></div>
}
