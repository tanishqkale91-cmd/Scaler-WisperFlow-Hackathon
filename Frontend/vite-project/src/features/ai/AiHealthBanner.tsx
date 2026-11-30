import { Button } from '../../components/common/Button'
import type { AiHealthState } from './useAiHealth'

export function AiHealthBanner({ state, onRetry }: { state: AiHealthState; onRetry: () => void }) {
  if (state === 'checking') return <p className="ai-health-banner" role="status">Checking AI service…</p>
  if (state === 'sarvam') return <p className="ai-health-banner ai-health-banner--connected" role="status">Sarvam AI connected</p>
  if (state === 'demo') return <p className="ai-health-banner ai-health-banner--demo" role="status">Demo mode: translations are simulated and limited to a few sample phrases.</p>
  return <div className="ai-health-banner ai-health-banner--error" role="alert"><span>The AI service is not reachable. Messages are saved, but translation is unavailable. Try again.</span><Button variant="secondary" type="button" onClick={onRetry}>Retry connection</Button></div>
}
