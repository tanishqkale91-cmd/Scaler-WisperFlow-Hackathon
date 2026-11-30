import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { RepositoryMetadata } from '../persistence/db'
import { createSessionRepository } from './createSessionRepository'
import type { SessionRepository } from './sessionRepository'

interface RepositoryContextValue { repository: SessionRepository; metadata: RepositoryMetadata }
const RepositoryContext = createContext<RepositoryContextValue | null>(null)

export function SessionRepositoryProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<RepositoryContextValue | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let current = true
    let unsubscribe: (() => void) | undefined
    void createSessionRepository().then((repository) => {
      if (!current) return
      setValue({ repository, metadata: repository.getMetadata() })
      unsubscribe = repository.subscribeMetadata((metadata) => setValue((previous) => previous ? { repository, metadata } : previous))
    }).catch(() => { if (current) setError('Could not open saved negotiations on this device. Reload the page to try again.') })
    return () => { current = false; unsubscribe?.() }
  }, [])
  if (!value) return error ? <main className="repository-loading" role="alert">{error}</main> : <main className="repository-loading" role="status" aria-live="polite">Loading saved negotiations…</main>
  return <RepositoryContext.Provider value={value}>{children}</RepositoryContext.Provider>
}

export function useSessionRepository(): SessionRepository {
  const value = useContext(RepositoryContext)
  if (!value) throw new Error('SessionRepositoryProvider is missing.')
  return value.repository
}

export function useRepositoryMetadata(): RepositoryMetadata {
  const value = useContext(RepositoryContext)
  if (!value) throw new Error('SessionRepositoryProvider is missing.')
  return value.metadata
}
