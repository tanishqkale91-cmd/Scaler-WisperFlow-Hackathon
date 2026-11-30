import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { SessionRepositoryProvider } from './repositories/SessionRepositoryProvider'
import { OfflineRuntimeProvider } from './features/offline/OfflineRuntimeProvider'
import { PwaProvider } from './pwa/PwaProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessionRepositoryProvider>
      <OfflineRuntimeProvider>
        <PwaProvider><App /></PwaProvider>
      </OfflineRuntimeProvider>
    </SessionRepositoryProvider>
  </StrictMode>,
)
