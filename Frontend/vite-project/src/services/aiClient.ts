import type { AnalyzeMessageRequest, AnalyzeMessageResponse, HealthResponse, TranslateTextRequest, TranslateTextResponse } from '../types/analysis'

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

export const aiClient = {
  getHealth(): Promise<HealthResponse> {
    return requestJson<HealthResponse>('/health', { method: 'GET' })
  },
  analyzeMessage(request: AnalyzeMessageRequest): Promise<AnalyzeMessageResponse> {
    return requestJson<AnalyzeMessageResponse>('/analyze-message', { method: 'POST', body: JSON.stringify(request) })
  },
  translateText(request: TranslateTextRequest): Promise<TranslateTextResponse> {
    return requestJson<TranslateTextResponse>('/translate-text', { method: 'POST', body: JSON.stringify(request) })
  },
}
