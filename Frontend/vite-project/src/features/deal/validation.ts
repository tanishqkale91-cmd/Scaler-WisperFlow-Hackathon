import { units, type UnitCode } from '../../config/units'
import type { DealEditorValues, DealValidationErrors } from '../../types/deal'
import type { LanguageCode } from '../../types/session'
import { parsePriceToPaise, parseQuantityToMilli } from './money'

const OPTIONAL_LIMITS = { quality: 200, payment: 200, delivery: 200, discounts: 200, additional: 300 } as const

export function validateDealValues(values: DealEditorValues): DealValidationErrors {
  const errors: DealValidationErrors = {}
  const product = values.product.trim()
  if (!product) errors.product = 'Enter a product or service.'
  else if (product.length > 60) errors.product = 'Use 60 characters or fewer.'
  if (parseQuantityToMilli(values.quantity) === null) errors.quantity = 'Enter a quantity greater than 0, up to 1,000,000, with no more than 3 decimal places.'
  if (!units.some((unit) => unit.code === values.unit)) errors.unit = 'Choose a listed unit.'
  if (parsePriceToPaise(values.pricePerUnit) === null) errors.pricePerUnit = 'Enter a price greater than ₹0 and no more than ₹1,000,000, with up to 2 decimal places.'
  for (const [field, maximum] of Object.entries(OPTIONAL_LIMITS)) {
    if (values[field as keyof typeof OPTIONAL_LIMITS].length > maximum) errors[field] = `Use ${maximum} characters or fewer.`
  }
  return errors
}

export function editorValuesFromDeal(terms: import('../../types/deal').DealTerms, defaultLanguage: LanguageCode): DealEditorValues {
  return {
    product: terms.product.value,
    quantity: terms.quantity.value,
    unit: terms.unit.value as UnitCode,
    pricePerUnit: terms.pricePerUnit.value ?? '',
    quality: terms.quality?.text ?? '',
    payment: terms.payment?.text ?? '',
    delivery: terms.delivery?.text ?? '',
    discounts: terms.discounts?.text ?? '',
    additional: terms.additional?.text ?? '',
    productSource: terms.product.source,
    quantitySource: terms.quantity.source,
    unitSource: terms.unit.source,
    priceSource: terms.pricePerUnit.source,
    termSources: Object.fromEntries((Object.keys(OPTIONAL_LIMITS) as (keyof typeof OPTIONAL_LIMITS)[]).flatMap((key) => terms[key] ? [[key, terms[key]!.source]] : [])),
    termLanguages: Object.fromEntries((Object.keys(OPTIONAL_LIMITS) as (keyof typeof OPTIONAL_LIMITS)[]).map((key) => [key, terms[key]?.languageCode ?? defaultLanguage])),
  }
}
