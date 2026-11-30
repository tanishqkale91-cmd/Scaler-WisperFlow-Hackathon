import { useCallback, useEffect, useState } from 'react'
import { aiClient, isTeamBackendCached, subscribeToTeamMode } from '../../services/aiClient'
import type { HealthResponse } from '../../types/analysis'

export type AiHealthState = 'checking' | 'sarvam' | 'demo' | 'connected' | 'unreachable' | 'team_unreachable'

export function useAiHealth() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [state, setState] = useState<AiHealthState>('checking')
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => {
    setState('checking')
    setAttempt((value) => value + 1)
  }, [])

  useEffect(() => {
    let current = true
    aiClient.getHealth().then((result) => {
      if (!current) return
      setHealth(result)
      setState(result.mode ?? 'connected')
    }).catch(() => {
      if (!current) return
      setHealth(null)
      setState(isTeamBackendCached() ? 'team_unreachable' : 'unreachable')
    })
    return () => { current = false }
  }, [attempt])

  useEffect(() => subscribeToTeamMode((mode) => {
    setHealth((current) => current?.status === 'healthy' ? { ...current, mode } : current)
    setState(mode)
  }), [])

  return { health, state, retry }
}
