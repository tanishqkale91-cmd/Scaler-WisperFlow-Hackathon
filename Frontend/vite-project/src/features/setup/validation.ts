import { supportedLanguages } from '../../config/languages'
import { units } from '../../config/units'
import type { LanguageCode, StartingPriceSource } from '../../types/session'

export interface SetupValues {
  buyerName: string
  sellerName: string
  buyerLanguage: string
  sellerLanguage: string
  product: string
  quantity: string
  unit: string
  startingPrice: string
  priceSource: string
}

export interface NormalizedSetup {
  buyerName: string | null
  sellerName: string | null
  buyerLanguage: LanguageCode
  sellerLanguage: LanguageCode
  product: string
  quantity: number
  unit: (typeof units)[number]['code']
  startingPrice: number | null
  priceSource: StartingPriceSource | null
}

export type SetupField = keyof SetupValues
export type SetupErrors = Partial<Record<SetupField, string>>

export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/gu, ' ')
}

function characterCount(value: string): number {
  return Array.from(value).length
}

export function validateSetup(values: SetupValues): { errors: SetupErrors; normalized: NormalizedSetup | null } {
  const errors: SetupErrors = {}
  const buyerName = normalizeText(values.buyerName)
  const sellerName = normalizeText(values.sellerName)
  const product = normalizeText(values.product)
  const quantityText = normalizeText(values.quantity)
  const priceText = normalizeText(values.startingPrice)
  const languageCodes: readonly string[] = supportedLanguages.map((language) => language.code)
  const unitCodes: readonly string[] = units.map((unit) => unit.code)

  if (characterCount(buyerName) > 50) errors.buyerName = 'Use 50 characters or fewer'
  if (characterCount(sellerName) > 50) errors.sellerName = 'Use 50 characters or fewer'
  if (!languageCodes.includes(values.buyerLanguage)) errors.buyerLanguage = 'Select the buyer’s language'
  if (!languageCodes.includes(values.sellerLanguage)) errors.sellerLanguage = 'Select the seller’s language'
  if (product.length === 0) errors.product = 'Enter a product or service'
  else if (characterCount(product) > 60) errors.product = 'Use 60 characters or fewer'

  let quantity: number | null = null
  if (!quantityText || !/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/u.test(quantityText)) {
    errors.quantity = 'Enter a quantity greater than 0, using up to 3 decimal places'
  } else {
    quantity = Number(quantityText)
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1_000_000) {
      errors.quantity = 'Enter a quantity greater than 0, up to 1,000,000'
    }
  }

  if (!unitCodes.includes(values.unit)) errors.unit = 'Select a unit'

  let startingPrice: number | null = null
  let priceSource: StartingPriceSource | null = null
  if (priceText) {
    if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/u.test(priceText)) {
      errors.startingPrice = 'Enter a price of 0 or more, using up to 2 decimal places'
    } else {
      startingPrice = Number(priceText)
      if (!Number.isFinite(startingPrice)) errors.startingPrice = 'Enter a valid price'
    }
    if (values.priceSource !== 'buyer' && values.priceSource !== 'seller') {
      errors.priceSource = 'Choose who this price is from'
    } else {
      priceSource = values.priceSource
    }
  }

  if (Object.keys(errors).length > 0) return { errors, normalized: null }
  return {
    errors,
    normalized: {
      buyerName: buyerName || null,
      sellerName: sellerName || null,
      buyerLanguage: values.buyerLanguage as LanguageCode,
      sellerLanguage: values.sellerLanguage as LanguageCode,
      product,
      quantity: quantity as number,
      unit: values.unit as (typeof units)[number]['code'],
      startingPrice,
      priceSource: startingPrice === null ? null : priceSource,
    },
  }
}
