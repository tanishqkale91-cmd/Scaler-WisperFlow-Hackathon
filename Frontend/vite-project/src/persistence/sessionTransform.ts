import type { NegotiationSession } from '../types/session'

export type SessionTransform<T> = (current: NegotiationSession) => { success: true; session: NegotiationSession; value: T } | { success: false; error: string }

/** Pure part of the transaction helper; callers must invoke it synchronously in IDB request callbacks. */
export function applySessionTransform<T>(current: NegotiationSession | null, transform: SessionTransform<T>): { success: true; session: NegotiationSession; value: T } | { success: false; error: string } {
  if (!current) return { success: false, error: 'This negotiation could not be found on this device.' }
  return transform(current)
}
