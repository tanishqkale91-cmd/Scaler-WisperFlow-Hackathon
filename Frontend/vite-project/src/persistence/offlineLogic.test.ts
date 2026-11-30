import { describe, expect, it } from 'vitest'
import { planLegacyMigration } from './migration'
import { orderSessionSummaries, summarizeSession } from './historySummary'
import { isSyncEligible, pendingSyncWork, shouldStopSync } from './syncQueue'
import { applySessionTransform } from './sessionTransform'
import { deterministicBuildId } from '../pwa/buildId'
import { buildDealDraft } from '../features/deal/dealLogic'
import type { NegotiationSession } from '../types/session'

const createSession = (overrides: Partial<NegotiationSession> = {}): NegotiationSession => ({
  id: 'session-a', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z',
  buyer: { name: null, languageCode: 'en' }, seller: { name: null, languageCode: 'hi' },
  item: { product: 'Onions', quantity: 2, unit: 'kg' }, startingPrice: null,
  status: 'active', activeSpeaker: 'buyer', messages: [], ...overrides,
})

describe('Phase 6 pure persistence and offline logic', () => {
  it('plans valid legacy imports, invalid skips, duplicate ids and empty migrations', () => {
    const valid = createSession()
    expect(planLegacyMigration([valid, { id: 1 }, createSession({ id: 'existing' })], ['existing'])).toMatchObject({ imports: [valid], invalidCount: 1, duplicateCount: 1, skippedCount: 2 })
    expect(planLegacyMigration([], [])).toMatchObject({ imports: [], invalidCount: 0, duplicateCount: 0, skippedCount: 0 })
    expect(planLegacyMigration([valid, valid], [])).toMatchObject({ imports: [valid], duplicateCount: 1 })
  })

  it('orders eligible message and term work oldest first and retries only missing, pending or offline failures', () => {
    const sessions = [
      createSession({ id: 'newer', messages: [{ id: 'm2', sequence: 1, speaker: 'buyer', originalText: 'Hi', originalLanguageCode: 'en', inputMethod: 'text', createdAt: '2026-01-02T00:00:00.000Z', translation: { status: 'failed', text: null, targetLanguageCode: 'hi-IN', provider: null, simulated: false, errorCode: 'offline' }, analysis: { status: 'failed', provider: null, simulated: false, events: [], terms: [], clarifications: [], errorCode: 'offline' } }] }),
      createSession({ id: 'older', messages: [{ id: 'm1', sequence: 1, speaker: 'buyer', originalText: 'Hi', originalLanguageCode: 'en', inputMethod: 'text', createdAt: '2026-01-01T00:00:00.000Z', translation: { status: 'failed', text: null, targetLanguageCode: 'hi-IN', provider: null, simulated: false, errorCode: 'timeout' }, analysis: { status: 'failed', provider: null, simulated: false, events: [], terms: [], clarifications: [], errorCode: 'timeout' } }] }),
    ]
    expect(isSyncEligible(sessions[0], 'm2')).toBe(true)
    expect(isSyncEligible(sessions[1], 'm1')).toBe(false)
    expect(pendingSyncWork(sessions).map((item) => item.kind === 'message' ? item.messageId : item.field)).toEqual(['m2'])
  })

  it('derives History summaries and orders newest first', () => {
    const older = summarizeSession(createSession({ id: 'older', updatedAt: '2026-01-01T00:00:00.000Z' }))
    const newer = summarizeSession(createSession({ id: 'newer', updatedAt: '2026-01-02T00:00:00.000Z', status: 'paused' }))
    expect(orderSessionSummaries([older, newer]).map((item) => item.id)).toEqual(['newer', 'older'])
    expect(newer).toMatchObject({ product: 'Onions', status: 'paused', dealStatus: null, messageCount: 0 })
  })

  it('stops the remaining sync queue only for rate limiting', () => {
    expect(shouldStopSync('ai_rate_limited')).toBe(true)
    expect(shouldStopSync('offline')).toBe(false)
    expect(shouldStopSync('timeout', 429)).toBe(true)
    expect(shouldStopSync('timeout', 503)).toBe(false)
  })

  it('queues only missing, pending or offline-failed deal translations', () => {
    const base = createSession({ id: 'terms' })
    const draft = buildDealDraft(base, '2026-01-01T00:00:00.000Z', 'deal-terms')
    const term = { text: 'Good quality', languageCode: 'en' as const, source: { kind: 'manual' as const } }
    const withDeal = {
      ...base,
      deal: {
        ...draft,
        terms: {
          ...draft.terms,
          quality: { ...term, translation: { status: 'pending' as const, text: null, targetLanguageCode: 'hi' as const, provider: null, simulated: false, errorCode: null } },
          payment: { ...term, translation: { status: 'failed' as const, text: null, targetLanguageCode: 'hi' as const, provider: null, simulated: false, errorCode: 'offline' } },
          delivery: { ...term, translation: { status: 'failed' as const, text: null, targetLanguageCode: 'hi' as const, provider: null, simulated: false, errorCode: 'timeout' } },
          discounts: { ...term, translation: { status: 'done' as const, text: 'अच्छी गुणवत्ता', targetLanguageCode: 'hi' as const, provider: 'sarvam' as const, simulated: false, errorCode: null } },
        },
      },
    }
    expect(pendingSyncWork([withDeal]).filter((item) => item.kind === 'term').map((item) => item.field)).toEqual(['payment', 'quality'])
  })

  it('applies transaction transforms synchronously and handles missing sessions', () => {
    const session = createSession()
    expect(applySessionTransform(session, (current) => ({ success: true, session: { ...current, status: 'paused' }, value: 'saved' }))).toMatchObject({ success: true, value: 'saved', session: { status: 'paused' } })
    expect(applySessionTransform(null, (current) => ({ success: true, session: current, value: 1 }))).toMatchObject({ success: false })
  })

  it('builds a deterministic id from the asset list independent of input order', () => {
    expect(deterministicBuildId(['/assets/a.js', '/index.html'])).toBe(deterministicBuildId(['/index.html', '/assets/a.js']))
    expect(deterministicBuildId(['/assets/a.js'])).not.toBe(deterministicBuildId(['/assets/b.js']))
  })
})
