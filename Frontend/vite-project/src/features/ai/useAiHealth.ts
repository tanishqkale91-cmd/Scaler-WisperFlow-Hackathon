import { useCallback, useEffect, useState } from 'react'
import { aiClient } from '../../services/aiClient'
import type { HealthResponse } from '../../types/analysis'

export type AiHealthState = 'checking' | 'sarvam' | 'demo' | 'unreachable'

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
      setState(result.mode)
    }).catch(() => {
      if (!current) return
      setHealth(null)
      setState('unreachable')
    })
    return () => { current = false }
  }, [attempt])

  return { health, state, retry }
}
