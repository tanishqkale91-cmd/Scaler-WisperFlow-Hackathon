export interface Unit {
  code: string
  label: string
  shortLabel: string
}

export const units = [
  { code: 'kg', label: 'Kilogram', shortLabel: 'kg' },
  { code: 'quintal', label: 'Quintal', shortLabel: 'quintal' },
  { code: 'tonne', label: 'Tonne', shortLabel: 'tonne' },
  { code: 'piece', label: 'Piece', shortLabel: 'piece' },
  { code: 'dozen', label: 'Dozen', shortLabel: 'dozen' },
  { code: 'litre', label: 'Litre', shortLabel: 'litre' },
  { code: 'bag', label: 'Bag', shortLabel: 'bag' },
  { code: 'other', label: 'Other', shortLabel: 'unit' },
] as const satisfies readonly Unit[]

export type UnitCode = (typeof units)[number]['code']
