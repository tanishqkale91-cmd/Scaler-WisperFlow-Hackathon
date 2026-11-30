import type { Speaker } from '../types/session'

export const speakerLabels: Record<Speaker, string> = { buyer: 'Buyer', seller: 'Seller' }

export function speakerNameFor(speaker: Speaker, name: string | null): string {
  return name?.trim() || speakerLabels[speaker]
}
