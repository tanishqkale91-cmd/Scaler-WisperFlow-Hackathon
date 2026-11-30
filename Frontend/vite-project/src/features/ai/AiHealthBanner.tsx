import { Button } from '../../components/common/Button'
import type { HealthResponse } from '../../types/analysis'
import type { AiHealthState } from './useAiHealth'

export function AiHealthBanner({ state, health, onRetry }: { state: AiHealthState; health: HealthResponse | null; onRetry: () => void }) {
  if (state === 'checking') return <p className="ai-health-banner" role="status">Checking AI service…</p>
  if (state === 'sarvam') return <p className="ai-health-banner ai-health-banner--connected" role="status">{health?.status === 'healthy' ? 'Sarvam AI connected. Messages sent for AI processing are stored by the AI server.' : 'Sarvam AI connected'}</p>
  if (state === 'connected') return <p className="ai-health-banner ai-health-banner--connected" role="status">AI service connected. Translation mode is shown after the first message. Messages sent for AI processing are stored by the AI server.</p>
  if (state === 'demo') return <p className="ai-health-banner ai-health-banner--demo" role="status">{health?.status === 'healthy' ? 'Demo mode: translation is unavailable on this AI server. Messages sent for AI processing are stored by the AI server.' : 'Demo mode: translations are simulated and limited to a few sample phrases.'}</p>
  if (state === 'team_unreachable') return <div className="ai-health-banner ai-health-banner--error" role="alert"><span>The AI service is not reachable. Messages are saved locally, but translation is unavailable. Messages previously sent for AI processing are stored by the AI server.</span><Button variant="secondary" type="button" onClick={onRetry}>Retry connection</Button></div>
  return <div className="ai-health-banner ai-health-banner--error" role="alert"><span>The AI service is not reachable. Messages are saved, but translation is unavailable. Try again.</span><Button variant="secondary" type="button" onClick={onRetry}>Retry connection</Button></div>
}
