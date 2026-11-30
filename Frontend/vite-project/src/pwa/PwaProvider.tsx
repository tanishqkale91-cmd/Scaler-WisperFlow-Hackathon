import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}
interface PwaState {
  supported: boolean
  ready: boolean
  updateWaiting: boolean
  canInstall: boolean
  install: () => Promise<void>
  reloadToUpdate: () => void
}
const PwaContext = createContext<PwaState | null>(null)

function canUseServiceWorker(): boolean {
  return import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const [supported, setSupported] = useState(canUseServiceWorker)
  const [ready, setReady] = useState(false)
  const [updateWaiting, setUpdateWaiting] = useState(false)
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null)
  const reloadRequested = useRef(false)

  useEffect(() => {
    const secureAndSupported = canUseServiceWorker()
    const beforeInstall = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPromptEvent) }
    const installed = () => setPrompt(null)
    const onMessage = (event: MessageEvent<{ type?: string; ready?: boolean }>) => {
      if (event.data?.type === 'PRECACHE_COMPLETE' || (event.data?.type === 'PRECACHE_STATUS' && event.data.ready)) setReady(true)
      if (event.data?.type === 'PRECACHE_STATUS' && !event.data.ready) setReady(false)
    }
    const onControllerChange = () => { if (reloadRequested.current) window.location.reload() }
    window.addEventListener('beforeinstallprompt', beforeInstall)
    window.addEventListener('appinstalled', installed)
    if (secureAndSupported) {
      navigator.serviceWorker.addEventListener('message', onMessage)
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
      void navigator.serviceWorker.register('/sw.js', { scope: '/' }).then((value) => {
        setUpdateWaiting(Boolean(value.waiting && navigator.serviceWorker.controller))
        value.addEventListener('updatefound', () => {
          const installing = value.installing
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) setUpdateWaiting(true)
          })
        })
        void navigator.serviceWorker.ready.then((activeRegistration) => activeRegistration.active?.postMessage({ type: 'CHECK_READY' }))
      }).catch(() => { setSupported(false); setReady(false) })
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', beforeInstall)
      window.removeEventListener('appinstalled', installed)
      if (secureAndSupported) {
        navigator.serviceWorker.removeEventListener('message', onMessage)
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
      }
    }
  }, [])

  const install = useCallback(async () => {
    if (!prompt) return
    await prompt.prompt()
    const choice = await prompt.userChoice
    if (choice.outcome === 'accepted' || choice.outcome === 'dismissed') setPrompt(null)
  }, [prompt])
  const reloadToUpdate = useCallback(() => {
    if (!('serviceWorker' in navigator)) return
    reloadRequested.current = true
    void navigator.serviceWorker.getRegistration('/').then((registration) => {
      if (!registration?.waiting) { reloadRequested.current = false; return }
      registration.waiting.postMessage({ type: 'SKIP_WAITING' })
    }).catch(() => { reloadRequested.current = false })
  }, [])

  return <PwaContext.Provider value={{ supported, ready, updateWaiting, canInstall: Boolean(prompt), install, reloadToUpdate }}>{children}</PwaContext.Provider>
}

export function usePwa(): PwaState {
  const value = useContext(PwaContext)
  if (!value) throw new Error('PwaProvider is missing.')
  return value
}
