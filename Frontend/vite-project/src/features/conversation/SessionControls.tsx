import { useState } from 'react'
import type { SessionStatus, Speaker } from '../../types/session'
import { Button } from '../../components/common/Button'
import { speakerLabels, speakerNameFor } from '../../config/speakers'

interface Props { status: SessionStatus; activeSpeaker: Speaker; buyerName: string | null; sellerName: string | null; hasDeal: boolean; busy?: boolean; reviewLabel?: string; onSpeaker: (speaker: Speaker) => void; onPause: () => void; onResume: () => void; onFinish: () => Promise<boolean>; onReviewDeal: () => void }

export function SessionControls({ status, activeSpeaker, buyerName, sellerName, hasDeal, busy = false, reviewLabel = 'Review deal', onSpeaker, onPause, onResume, onFinish, onReviewDeal }: Props) {
  const [confirmFinish, setConfirmFinish] = useState(false)
  const buyer = speakerNameFor('buyer', buyerName)
  const seller = speakerNameFor('seller', sellerName)
  return <div className="session-controls">
    <div className="session-bar"><div><span className={`status-pill status-pill--${status}`}>{status === 'active' ? 'Negotiating' : status === 'paused' ? 'Paused' : 'Ended'}</span><span className="prototype-note"><span className="prototype-dot" aria-hidden="true" />Prototype in development</span></div>
      <div className="session-control-buttons">{status === 'active' && <Button variant="secondary" type="button" disabled={busy} onClick={onPause}>Pause</Button>}{status === 'paused' && <Button type="button" disabled={busy} onClick={onResume}>Resume</Button>}{status !== 'ended' && <Button type="button" disabled={busy} onClick={() => setConfirmFinish(true)}>Finish and review deal</Button>}{status === 'ended' && <Button type="button" disabled={busy} onClick={onReviewDeal}>{hasDeal ? 'Open deal' : reviewLabel}</Button>}</div>
    </div>
    {status === 'paused' && <p className="session-state-banner" role="status">This negotiation is paused. Resume to continue.</p>}
    {status === 'ended' && <p className="session-state-banner session-state-banner--ended" role="status">This negotiation has ended.</p>}
    {confirmFinish && status !== 'ended' && <div className="end-confirmation" role="group" aria-label="Confirm finishing the conversation"><p>Finish the conversation and review the deal? You will not be able to add more messages.</p><Button type="button" disabled={busy} onClick={() => { void onFinish().then((saved) => { if (saved) setConfirmFinish(false) }) }}>{busy ? 'Saving…' : 'Yes, finish'}</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => setConfirmFinish(false)}>Keep going</Button></div>}
    {status !== 'ended' && <fieldset className="turn-switcher" disabled={status === 'paused' || busy}><legend>Choose who speaks next</legend><p>Current turn: <strong>{activeSpeaker === 'buyer' ? buyer : seller}</strong></p><div className="turn-buttons"><Button type="button" variant={activeSpeaker === 'buyer' ? 'primary' : 'secondary'} aria-pressed={activeSpeaker === 'buyer'} onClick={() => onSpeaker('buyer')}>{speakerLabels.buyer} · {buyer}</Button><Button type="button" variant={activeSpeaker === 'seller' ? 'primary' : 'secondary'} aria-pressed={activeSpeaker === 'seller'} onClick={() => onSpeaker('seller')}>{speakerLabels.seller} · {seller}</Button></div></fieldset>}
  </div>
}
