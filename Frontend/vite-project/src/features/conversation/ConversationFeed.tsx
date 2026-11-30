import { useEffect, useRef, useState } from 'react'
import { languageTagFor, supportedLanguages } from '../../config/languages'
import { speakerLabels, speakerNameFor } from '../../config/speakers'
import type { NegotiationMessage, Speaker } from '../../types/session'
import { speechOutputProvider } from '../voice/speechProvider'

interface Props { messages: NegotiationMessage[]; buyerName: string | null; sellerName: string | null; activeSpeaker: Speaker; busyIds: Set<string>; onRetry: (id: string) => void }

export function ConversationFeed({ messages, buyerName, sellerName, activeSpeaker, busyIds, onRetry }: Props) {
  const [, setVoicesVersion] = useState(0)
  const newestRef = useRef<HTMLLIElement>(null)
  const [playbackSupported] = useState(() => speechOutputProvider.isSupported())
  const [readAloud, setReadAloud] = useState(true)
  const playedTranslations = useRef(new Set(messages.filter((message) => message.translation?.status === 'done').map((message) => message.id)))
  useEffect(() => speechOutputProvider.subscribe(() => setVoicesVersion((value) => value + 1)), [])
  useEffect(() => () => speechOutputProvider.cancel(), [])
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    newestRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' })
  }, [messages.length])
  useEffect(() => {
    if (!readAloud || !playbackSupported) return
    const newest = [...messages].reverse().find((message) => message.translation?.status === 'done' && message.translation.text && !playedTranslations.current.has(message.id))
    if (!newest?.translation?.text || !speechOutputProvider.hasVoice(newest.translation.targetLanguageCode)) return
    playedTranslations.current.add(newest.id)
    speechOutputProvider.cancel()
    speechOutputProvider.speak(newest.translation.text, newest.translation.targetLanguageCode)
  }, [messages, playbackSupported, readAloud])

  return <section className="conversation-feed" aria-label="Conversation messages">
    <p className="translation-notice">Translations and conversation notes are AI-generated aids. Check the original words before acting.</p>
    <label className="read-aloud-toggle"><input type="checkbox" checked={readAloud} onChange={(event) => setReadAloud(event.target.checked)} /> Read translations aloud</label>
    {!playbackSupported && <p className="voice-note" role="status">Speech playback is not available in this browser.</p>}
    {messages.length === 0 ? <div className="conversation-empty"><span aria-hidden="true">✦</span><h2>No messages yet</h2><p>The {speakerLabels.buyer.toLowerCase()} can speak first.</p></div> : <ol className="message-list" aria-live="polite" aria-relevant="additions">
      {messages.map((message, index) => {
        const language = supportedLanguages.find((item) => item.code === message.originalLanguageCode)
        const languageTag = languageTagFor(message.originalLanguageCode)
        const speakerName = speakerNameFor(message.speaker, message.speaker === 'buyer' ? buyerName : sellerName)
        const hasVoice = speechOutputProvider.hasVoice(languageTag)
        const translationLanguage = supportedLanguages.find((item) => item.bcp47Tag === message.translation?.targetLanguageCode)
        return <li id={`message-${message.id}`} ref={index === messages.length - 1 ? newestRef : undefined} key={message.id} className={`message-row message-row--${message.speaker}`}>
          <article className="message-card" aria-label={`${speakerName}, ${message.inputMethod === 'text' ? 'Typed' : 'Spoken'}`}>
            <header className="message-meta"><strong>{speakerName}</strong><span lang={languageTag}>{language?.nativeName ?? message.originalLanguageCode}</span><time dateTime={message.createdAt}>{new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(message.createdAt))}</time></header>
            <p className="message-text" lang={languageTag}>{message.originalText}</p>
            {message.translation?.status === 'done' && message.translation.text && <div className="message-translation">
              <div className="translation-heading"><span>Translation · {translationLanguage?.nativeName ?? message.translation.targetLanguageCode}</span><span className="ai-badge">{message.translation.simulated ? 'Demo (simulated)' : message.translation.provider === 'sarvam' ? 'Sarvam AI' : 'AI'}</span></div>
              <p lang={message.translation.targetLanguageCode}>{message.translation.text}</p>
              {playbackSupported && speechOutputProvider.hasVoice(message.translation.targetLanguageCode) && <button className="listen-button" type="button" onClick={() => speechOutputProvider.speak(message.translation!.text!, message.translation!.targetLanguageCode)}>Listen to translation</button>}
              {playbackSupported && !speechOutputProvider.hasVoice(message.translation.targetLanguageCode) && <span className="listen-unavailable">No voice installed for this language on this device</span>}
            </div>}
            {!message.translation && (navigator.onLine ? <button type="button" className="listen-button" disabled={busyIds.has(message.id)} onClick={() => onRetry(message.id)}>{busyIds.has(message.id) ? 'Translating…' : 'Translate'}</button> : <p className="translation-status" role="status">Waiting for internet.</p>)}
            {(message.translation?.status === 'pending' || message.analysis?.status === 'pending' || busyIds.has(message.id)) && <p className="translation-status" role="status">{!navigator.onLine ? 'Waiting for internet.' : 'Translating and checking this message…'}</p>}
            {(message.translation?.status === 'failed' || message.analysis?.status === 'failed') && <div className="message-ai-error" role="status"><span>{message.translation?.errorCode === 'offline' ? 'Waiting for internet.' : message.translation?.errorCode === 'demo_phrase_unknown' ? 'Demo mode can only translate a few sample phrases. Try one of the sample phrases.' : message.translation?.errorCode === 'demo_no_translation' ? 'Demo mode has no translation. Connect a Sarvam key for real translation.' : 'AI processing could not complete.'}</span>{!['demo_phrase_unknown', 'demo_no_translation'].includes(message.translation?.errorCode ?? '') && <button type="button" disabled={busyIds.has(message.id)} onClick={() => onRetry(message.id)}>{busyIds.has(message.id) ? 'Retrying…' : 'Retry'}</button>}</div>}
            {message.translation?.status === 'not_needed' && <p className="translation-status">Both sides use the same language; translation was not needed.</p>}
            {message.analysis?.status === 'done' && message.analysis.simulated && <p className="translation-status">{message.analysis.provider === 'demo' ? 'Demo analysis is simulated; translation is unavailable on this AI server.' : 'Demo analysis is simulated and limited to sample phrases.'}</p>}
            <footer className="message-footer"><span>{message.inputMethod === 'text' ? 'Typed' : 'Spoken'} · Original message</span>
              {playbackSupported && (hasVoice ? <button className="listen-button" type="button" onClick={() => speechOutputProvider.speak(message.originalText, languageTag)}>Listen to original</button> : <span className="listen-unavailable">No voice installed for this language on this device</span>)}
            </footer>
          </article>
        </li>
      })}
    </ol>}
    <p className="turn-announcement" aria-live="polite">Now it is the {speakerLabels[activeSpeaker].toLowerCase()}’s turn.</p>
  </section>
}
