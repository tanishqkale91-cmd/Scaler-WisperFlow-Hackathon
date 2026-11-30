const MAX_PRICE_PAISE = 100_000_000n // ₹1,000,000.00
const MAX_QUANTITY_MILLI = 1_000_000_000n // 1,000,000.000

export interface TotalAmount { paise: string; display: string }

export function decimalToInteger(value: string, scale: number): bigint | null {
  const trimmed = value.trim()
  if (!new RegExp(`^\\d+(?:\\.\\d{1,${scale}})?$`).test(trimmed)) return null
  const [whole = '', fraction = ''] = trimmed.split('.')
  try { return BigInt(whole) * 10n ** BigInt(scale) + BigInt((fraction + '0'.repeat(scale)).slice(0, scale) || '0') }
  catch { return null }
}

export function parsePriceToPaise(value: string): bigint | null {
  const paise = decimalToInteger(value, 2)
  return paise !== null && paise > 0n && paise <= MAX_PRICE_PAISE ? paise : null
}

export function parseQuantityToMilli(value: string): bigint | null {
  const quantity = decimalToInteger(value, 3)
  return quantity !== null && quantity > 0n && quantity <= MAX_QUANTITY_MILLI ? quantity : null
}

export function computeTotal(pricePerUnit: string, quantity: string): TotalAmount | null {
  const pricePaise = parsePriceToPaise(pricePerUnit)
  const quantityMilli = parseQuantityToMilli(quantity)
  if (pricePaise === null || quantityMilli === null) return null
  const totalPaise = (pricePaise * quantityMilli + 500n) / 1000n
  return { paise: totalPaise.toString(), display: formatInrPaise(totalPaise) }
}

export function formatInrPaise(paise: bigint): string {
  const whole = paise / 100n
  const fraction = (paise % 100n).toString().padStart(2, '0')
  const formattedWhole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0, numberingSystem: 'latn' }).format(Number(whole))
  return `₹${formattedWhole}.${fraction}`
}

export function formatInrValue(value: string): string {
  const paise = decimalToInteger(value, 2)
  return paise === null ? 'Not specified' : formatInrPaise(paise)
}
