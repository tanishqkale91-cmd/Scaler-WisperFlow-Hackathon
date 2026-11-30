import { apiLanguageCodeFor } from '../config/languages'
import { aiClient, AiClientError } from '../services/aiClient'
import type { MessageAnalysis, MessageTranslation } from '../types/analysis'
import type { TermTranslation } from '../types/deal'
import type { SessionRepository } from '../repositories/sessionRepository'
import { pendingSyncWork, shouldStopSync } from './syncQueue'

export interface SyncProgress { current: number; total: number }
export interface SyncRunResult { queued: number; processed: number; rateLimited: boolean }
let currentTabRun: Promise<SyncRunResult> | null = null

export async function runPendingSync(repository: SessionRepository, onProgress: (progress: SyncProgress | null) => void): Promise<SyncRunResult> {
  if (currentTabRun) return currentTabRun
  currentTabRun = runWithLock(repository, onProgress)
  try { return await currentTabRun } finally { currentTabRun = null }
}

async function runWithLock(repository: SessionRepository, onProgress: (progress: SyncProgress | null) => void): Promise<SyncRunResult> {
  let outcome: SyncRunResult = { queued: 0, processed: 0, rateLimited: false }
  const execute = async () => { outcome = await processQueue(repository, onProgress) }
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    try {
      await navigator.locks.request('bhashini-pending-ai-work', { ifAvailable: true }, async (lock) => { if (lock) await execute() })
    } catch { await execute() }
  } else await execute()
  return outcome
}

async function processQueue(repository: SessionRepository, onProgress: (progress: SyncProgress | null) => void): Promise<SyncRunResult> {
  const listed = await repository.list()
  if (!listed.success) { onProgress(null); return { queued: 0, processed: 0, rateLimited: false } }
  const queue = pendingSyncWork(listed.value)
  let processed = 0
  let rateLimited = false
  for (const [index, item] of queue.entries()) {
    if (!navigator.onLine) break
    onProgress({ current: index + 1, total: queue.length })
    const latest = await repository.getById(item.sessionId)
    if (!latest.success || !latest.value) { processed += 1; continue }
    if (item.kind === 'message') {
      const message = latest.value.messages.find((entry) => entry.id === item.messageId)
      if (!message) { processed += 1; continue }
      const targetLanguageCode = apiLanguageCodeFor(message.speaker === 'buyer' ? latest.value.seller.languageCode : latest.value.buyer.languageCode)
      try {
        const response = await aiClient.analyzeMessage({
          messageId: message.id, speaker: message.speaker, text: message.originalText,
          sourceLanguageCode: apiLanguageCodeFor(message.originalLanguageCode), targetLanguageCode,
          session: { product: latest.value.item.product, quantity: latest.value.item.quantity, unit: latest.value.item.unit, startingPrice: latest.value.startingPrice ? { amount: latest.value.startingPrice.amount, source: latest.value.startingPrice.source } : null },
          recentMessages: latest.value.messages.filter((entry) => entry.sequence < message.sequence).slice(-6).map((entry) => ({ speaker: entry.speaker, text: entry.originalText, languageCode: apiLanguageCodeFor(entry.originalLanguageCode) })),
        }, latest.value.id)
        await repository.applyMessageSyncResult(item.sessionId, item.messageId, { translation: response.translation, analysis: response.analysis })
        if (shouldStopSync(response.translation.errorCode) || shouldStopSync(response.analysis.errorCode)) rateLimited = true
      } catch (error) {
        const code = navigator.onLine ? errorCode(error) : 'offline'
        const failureTranslation: MessageTranslation = { status: 'failed', text: null, targetLanguageCode, provider: null, simulated: false, errorCode: code }
        const failureAnalysis: MessageAnalysis = { status: 'failed', events: [], terms: [], clarifications: [], provider: null, simulated: false, errorCode: code }
        await repository.applyMessageSyncResult(item.sessionId, item.messageId, { translation: failureTranslation, analysis: failureAnalysis })
        rateLimited = isRateLimited(error)
      }
    } else {
      const session = latest.value
      const term = session.deal?.terms[item.field]
      if (!term || term.text !== item.expectedText || term.languageCode !== item.sourceLanguage) { processed += 1; continue }
      const targetLanguage = term.languageCode === session.buyer.languageCode ? session.seller.languageCode : session.buyer.languageCode
      const pending: TermTranslation = { status: 'pending', text: null, targetLanguageCode: targetLanguage, provider: null, simulated: false, errorCode: null }
      try {
        if (term.languageCode === targetLanguage) {
          await repository.applyTermTranslationIfPending(item.sessionId, item.field, term.text, term.languageCode, { ...pending, status: 'not_needed' })
        } else {
          const response = await aiClient.translateText({ items: [{ id: item.field, text: term.text }], sourceLanguageCode: apiLanguageCodeFor(term.languageCode), targetLanguageCode: apiLanguageCodeFor(targetLanguage) })
          const result = response.items.find((entry) => entry.id === item.field)
          if (!result) throw new AiClientError('ai_bad_response')
          await repository.applyTermTranslationIfPending(item.sessionId, item.field, term.text, term.languageCode, { ...result, targetLanguageCode: targetLanguage })
          if (shouldStopSync(result?.errorCode)) rateLimited = true
        }
      } catch (error) {
        const code = navigator.onLine ? errorCode(error) : 'offline'
        await repository.applyTermTranslationIfPending(item.sessionId, item.field, term.text, term.languageCode, {
          status: 'failed', text: null, targetLanguageCode: targetLanguage, provider: null, simulated: false, errorCode: code,
        })
        rateLimited = isRateLimited(error)
      }
    }
    processed += 1
    if (rateLimited) {
      await deferRemaining(repository, queue.slice(index + 1))
      break
    }
    if (index < queue.length - 1) await delay(250)
  }
  onProgress(null)
  return { queued: queue.length, processed, rateLimited }
}

async function deferRemaining(repository: SessionRepository, remaining: ReturnType<typeof pendingSyncWork>): Promise<void> {
  for (const item of remaining) {
    const latest = await repository.getById(item.sessionId)
    if (!latest.success || !latest.value) continue
    if (item.kind === 'message') {
      const message = latest.value.messages.find((entry) => entry.id === item.messageId)
      if (!message) continue
      const targetLanguageCode = apiLanguageCodeFor(message.speaker === 'buyer' ? latest.value.seller.languageCode : latest.value.buyer.languageCode)
      await repository.applyMessageSyncResult(item.sessionId, item.messageId, {
        translation: { status: 'failed', text: null, targetLanguageCode, provider: null, simulated: false, errorCode: 'ai_rate_limited' },
        analysis: { status: 'failed', events: [], terms: [], clarifications: [], provider: null, simulated: false, errorCode: 'ai_rate_limited' },
      })
    } else {
      const session = latest.value
      const term = session.deal?.terms[item.field]
      if (!term || term.text !== item.expectedText || term.languageCode !== item.sourceLanguage) continue
      const targetLanguageCode = term.languageCode === session.buyer.languageCode ? session.seller.languageCode : session.buyer.languageCode
      await repository.applyTermTranslationIfPending(item.sessionId, item.field, term.text, term.languageCode, {
        status: 'failed', text: null, targetLanguageCode, provider: null, simulated: false, errorCode: 'ai_rate_limited',
      })
    }
  }
}

function errorCode(error: unknown): string { return error instanceof AiClientError ? error.code : 'ai_unavailable' }
function isRateLimited(error: unknown): boolean { return error instanceof AiClientError && shouldStopSync(error.code, error.status ?? undefined) }
function delay(milliseconds: number): Promise<void> { return new Promise((resolve) => window.setTimeout(resolve, milliseconds)) }
