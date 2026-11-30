import type { AnalyzeMessageRequest, AnalyzeMessageResponse, HealthResponse, TranslateTextRequest, TranslateTextResponse } from '../types/analysis'
import { buildTeamMessagePayload, detectBackendFlavor, mapOwnAnalyzeResponse, mapOwnHealth, mapTeamErrorCode, mapTeamHealth, mapTeamMessage, mapTeamMessageError, mapTeamTranslate, providerForTeamMode, type BackendFlavor } from './teamBackendMapper'

export class AiClientError extends Error {
  readonly code: string
  readonly status: number | null

  constructor(code: string, status: number | null = null) {
    super(code)
    this.code = code
    this.status = status
    this.name = 'AiClientError'
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
const REQUEST_TIMEOUT_MS = 15_000
const TEAM_MESSAGE_TIMEOUT_MS = 45_000
let backendFlavor: BackendFlavor | null = null
let lastTeamMode: 'demo' | 'live' | null = null
let lastTeamProvider: 'demo' | 'sarvam' | null = null
const modeListeners = new Set<(mode: 'demo' | 'sarvam') => void>()

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(`${API_BASE}${path}`, { ...init, signal: controller.signal, headers: { 'Content-Type': 'application/json', ...init.headers } })
    if (!response.ok) {
      let code = 'ai_unavailable'
      try {
        const body: unknown = await response.json()
        if (typeof body === 'object' && body !== null && 'detail' in body && typeof body.detail === 'string') code = body.detail
      } catch { /* Never expose a raw response body. */ }
      throw new AiClientError(code, response.status)
    }
    try { return await response.json() as T }
    catch { throw new AiClientError('ai_bad_response', response.status) }
  } catch (error) {
    if (error instanceof AiClientError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') throw new AiClientError('timeout')
    throw new AiClientError('ai_unavailable')
  } finally {
    window.clearTimeout(timeoutId)
  }
}

async function requestTeamJson<T>(path: string, body?: unknown): Promise<T> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), TEAM_MESSAGE_TIMEOUT_MS)
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    if (!response.ok) {
      let detail = ''
      try {
        const responseBody: unknown = await response.json()
        if (isRecord(responseBody)) {
          if (typeof responseBody.detail === 'string') detail = responseBody.detail
          else if (typeof responseBody.message === 'string') detail = responseBody.message
        }
      } catch { /* The backend body is never stored or shown. */ }
      throw new AiClientError(mapTeamErrorCode(response.status, detail), response.status)
    }
    try { return await response.json() as T }
    catch { throw new AiClientError('ai_bad_response', response.status) }
  } catch (error) {
    if (error instanceof AiClientError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') throw new AiClientError('timeout')
    throw new AiClientError('ai_unavailable')
  } finally {
    window.clearTimeout(timeoutId)
  }
}

async function detectFlavor(): Promise<BackendFlavor> {
  if (backendFlavor) return backendFlavor
  const health = await requestDetectionHealth()
  const flavor = detectBackendFlavor(health)
  if (!flavor) throw new AiClientError('ai_bad_response')
  backendFlavor = flavor
  return flavor
}

async function requestDetectionHealth(): Promise<unknown> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(`${API_BASE}/health`, { method: 'GET', signal: controller.signal, headers: { 'Content-Type': 'application/json' } })
    if (!response.ok) throw new AiClientError('ai_unavailable', response.status)
    try { return await response.json() as unknown }
    catch { throw new AiClientError('ai_bad_response', response.status) }
  } catch (error) {
    if (error instanceof AiClientError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') throw new AiClientError('timeout')
    throw new AiClientError('ai_unavailable')
  } finally {
    window.clearTimeout(timeoutId)
  }
}

async function getHealth(): Promise<HealthResponse> {
  const rawHealth = await requestJson<unknown>('/health', { method: 'GET' })
  const flavor = detectBackendFlavor(rawHealth)
  if (!flavor) throw new AiClientError('ai_bad_response')
  backendFlavor = flavor
  if (flavor === 'own') return mapOwnHealth(rawHealth)
  return mapTeamHealth(lastTeamProvider)
}

function notifyMode(mode: 'demo' | 'live'): void {
  lastTeamMode = mode
  const provider = providerForTeamMode(mode)
  lastTeamProvider = provider
  modeListeners.forEach((listener) => listener(provider))
}

export function subscribeToTeamMode(listener: (mode: 'demo' | 'sarvam') => void): () => void {
  modeListeners.add(listener)
  return () => modeListeners.delete(listener)
}

export function isTeamBackendCached(): boolean {
  return backendFlavor === 'team'
}

async function analyzeMessage(request: AnalyzeMessageRequest, localSessionId = request.messageId): Promise<AnalyzeMessageResponse> {
  const flavor = await detectFlavor()
  if (flavor === 'own') {
    return mapOwnAnalyzeResponse(await requestJson<AnalyzeMessageResponse>('/analyze-message', { method: 'POST', body: JSON.stringify(request) }))
  }

  try {
    const result = await requestTeamJson<unknown>('/negotiation/message', buildTeamMessagePayload(request, localSessionId))
    if (!isRecord(result) || (result.mode !== 'demo' && result.mode !== 'live')) throw new AiClientError('ai_bad_response')
    notifyMode(result.mode)
    try {
      return mapTeamMessage(result, { ...request, localSessionId })
    } catch {
      throw new AiClientError('ai_bad_response')
    }
  } catch (error) {
    if (!(error instanceof AiClientError)) throw new AiClientError('ai_unavailable')
    return mapTeamMessageError(error.code, request, lastTeamMode)
  }
}

async function translateText(request: TranslateTextRequest): Promise<TranslateTextResponse> {
  const flavor = await detectFlavor()
  if (flavor === 'own') return requestJson<TranslateTextResponse>('/translate-text', { method: 'POST', body: JSON.stringify(request) })
  return mapTeamTranslate(request, lastTeamProvider)
}

export const aiClient = { getHealth, analyzeMessage, translateText }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
