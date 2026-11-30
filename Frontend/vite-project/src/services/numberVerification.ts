const digitRanges: ReadonlyArray<{ start: number; end: number }> = [
  { start: 0x0966, end: 0x096f }, // Devanagari
  { start: 0x09e6, end: 0x09ef }, // Bengali
  { start: 0x0be6, end: 0x0bef }, // Tamil
  { start: 0x0c66, end: 0x0c6f }, // Telugu
]

export function normalizeForVerification(value: string): string {
  return Array.from(value.normalize('NFC').replace(/\s+/gu, ' ').trim(), (character) => {
    const code = character.codePointAt(0)
    if (code === undefined) return character
    const range = digitRanges.find(({ start, end }) => code >= start && code <= end)
    return range ? String(code - range.start) : character
  }).join('')
}

function numericValue(value: string): number | null {
  const compact = value.replace(/\s/gu, '')
  const commaGroups = compact.match(/^(\d{1,3}(?:,\d{3})+)(\.\d+)?$/u)
  const normalized = commaGroups ? compact.replace(/,/gu, '') : compact.replace(/,/gu, '.')
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

export interface NumberEvidence {
  verified: boolean
  evidence: string
}

export function verifyNumberInText(amount: number, originalText: string): NumberEvidence {
  const normalizedText = normalizeForVerification(originalText)
  const rawNumberPattern = /(?<![\p{L}\p{N}])([+\-−]?[\d\u0966-\u096f\u09e6-\u09ef\u0be6-\u0bef\u0c66-\u0c6f]+(?:[.,][\d\u0966-\u096f\u09e6-\u09ef\u0be6-\u0bef\u0c66-\u0c6f]+)*)(?![\p{L}\p{N}])/gu
  for (const match of originalText.matchAll(rawNumberPattern)) {
    const rawToken = match[1]
    const normalizedToken = normalizeForVerification(rawToken)
    const parsed = numericValue(normalizedToken.replace('−', '-'))
    if (parsed === null || parsed !== amount) continue

    const start = match.index ?? 0
    const end = start + match[0].length
    const evidence = originalText.slice(Math.max(0, start - 30), Math.min(originalText.length, end + 30))
    const normalizedEvidence = normalizeForVerification(evidence)
    if (normalizedText.includes(normalizedEvidence)) return { verified: true, evidence }
    return { verified: true, evidence: originalText.slice(start, end) }
  }
  return { verified: false, evidence: '' }
}
