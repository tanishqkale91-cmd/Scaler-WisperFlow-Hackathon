import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Button } from '../../components/common/Button'
import { Icon } from '../../components/common/Icon'
import { useVoiceRecognition } from '../voice/useVoiceRecognition'

interface Props { speakerName: string; languageTag: string; disabled: boolean; saving: boolean; onSend: (text: string, inputMethod: 'text' | 'voice') => Promise<boolean> }

export function ConversationComposer({ speakerName, languageTag, disabled, saving, onSend }: Props) {
  const [text, setText] = useState('')
  const [inputMethod, setInputMethod] = useState<'text' | 'voice'>('text')
  const [voiceUsed, setVoiceUsed] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const sending = useRef(false)
  const voice = useVoiceRecognition(languageTag, (transcript) => {
    setText((current) => `${current}${current ? ' ' : ''}${transcript}`.slice(0, 500))
    setInputMethod('voice')
    setVoiceUsed(true)
  }, disabled)
  const remaining = 500 - text.length

  async function submit(event?: FormEvent) {
    event?.preventDefault()
    if (disabled || saving || sending.current || !text.trim() || text.length > 500) return
    sending.current = true
    try { if (await onSend(text, inputMethod)) { setText(''); setInputMethod('text'); setVoiceUsed(false); inputRef.current?.focus() } }
    finally { sending.current = false }
  }
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); submit() }
  }

  return <form className="conversation-composer" onSubmit={submit} aria-label={`Message composer for ${speakerName}`}>
    <label htmlFor="message-text">Type a message as {speakerName}</label>
    <textarea ref={inputRef} id="message-text" rows={3} maxLength={500} value={text} disabled={disabled}
      onChange={(event) => { setText(event.target.value); setInputMethod('text'); setVoiceUsed(false) }}
      onKeyDown={onKeyDown} placeholder="Write what you want to say…" />
    <div className="composer-helper"><span>Enter for a new line · Ctrl/⌘ + Enter to send</span>{remaining <= 60 && <span aria-live="polite">{remaining} characters left</span>}</div>
    {voiceUsed && <p className="voice-review-help" role="status">Check the words and numbers before sending. Voice recognition can make mistakes.</p>}
    {voice.interim && <p className="voice-interim" aria-live="polite">Listening: {voice.interim}</p>}
    {(voice.error || !voice.available) && <p className="voice-note" role={voice.error ? 'alert' : 'status'}>{voice.error || (voice.status === 'unsupported' ? 'Voice input is not available in this browser. You can type instead.' : !window.isSecureContext ? 'Voice input is not available on this connection. You can type instead.' : !navigator.onLine ? 'Voice needs internet. You can still type.' : 'Voice input is not available. You can type instead.')}</p>}
    {voice.status === 'listening' && <p className="voice-state" role="status"><span className="listening-dot" />Listening in {languageTag} · select Stop speaking when you are done.</p>}
    <div className="composer-actions">
      {voice.available && <Button type="button" variant="secondary" className={`mic-button ${voice.status === 'listening' ? 'mic-button--listening' : ''}`} aria-pressed={voice.status === 'listening'} aria-label={voice.status === 'listening' ? 'Stop speaking' : 'Start speaking'} onClick={voice.toggle} disabled={disabled || saving}>
        <Icon name="mic" size={25} />{voice.status === 'listening' ? 'Stop speaking' : 'Start speaking'}
      </Button>}
      <Button type="submit" disabled={disabled || saving || !text.trim() || text.length > 500}>{saving ? 'Saving…' : 'Send message'}</Button>
    </div>
  </form>
}
