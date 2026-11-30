import { useState } from 'react'
import { useRepositoryMetadata } from '../../repositories/SessionRepositoryProvider'
import { useOfflineRuntime } from './OfflineRuntimeProvider'
import { usePwa } from '../../pwa/PwaProvider'

export function ConnectionStatus() {
  const metadata = useRepositoryMetadata()
  const runtime = useOfflineRuntime()
  const pwa = usePwa()
  const [showMigrationNotice, setShowMigrationNotice] = useState(true)
  return <section className="connection-status" aria-label="Connection and storage status">
    <p role="status" aria-live="polite"><strong>{runtime.online ? 'Online' : 'Offline. You can keep typing and confirming deals. Translation and voice need internet.'}</strong></p>
    {runtime.aiReachable === false && <div className="connection-ai-warning" role="status"><span>AI service not reachable.</span><button type="button" onClick={runtime.retryHealth}>Retry connection</button></div>}
    <p role="status">{pwa.supported ? (pwa.ready ? 'Ready to use offline' : 'Not yet available offline. Open the app once with internet.') : 'Offline use is not available on this connection.'}</p>
    {metadata.notice ? <p role="status">{metadata.notice}</p> : metadata.kind === 'indexeddb' && <p role="status">{metadata.persist === 'granted' ? 'Saved on this device.' : 'Saved on this device. The browser may clear it if storage runs low.'}</p>}
    {metadata.migrationError && <p role="status">Older negotiations could not be imported. They remain in this browser&apos;s old storage.</p>}
    {!runtime.online && runtime.waitingCount > 0 && !runtime.syncing && <p role="status">{runtime.waitingCount} {runtime.waitingCount === 1 ? 'item is' : 'items are'} waiting for internet.</p>}
    {runtime.syncing && <p role="status" aria-live="polite">Sending {runtime.syncing.current} of {runtime.syncing.total}…</p>}
    {metadata.migration && showMigrationNotice && <p className="migration-notice" role="status">{metadata.migration.skipped} older {metadata.migration.skipped === 1 ? 'negotiation could' : 'negotiations could'} not be restored. They are still stored in this browser&apos;s old storage. <button type="button" aria-label="Dismiss migration notice" onClick={() => setShowMigrationNotice(false)}>Dismiss</button></p>}
    {pwa.updateWaiting && <div className="pwa-update-banner" role="status"><span>A new version is ready. Reload when you finish the current negotiation.</span><button type="button" onClick={pwa.reloadToUpdate}>Reload now</button></div>}
  </section>
}
