import { useCallback, useEffect, useRef, useState } from 'react'
import { voiceRecognitionProvider, type RecognitionStatus } from './recognitionProvider'

const messages = {
  permission: 'Microphone permission was not granted. You can type instead.',
  microphone: 'No microphone was found. You can type instead.',
  network: 'Voice needs an internet connection.',
  'no-speech': 'We did not hear anything. Try again or type your message.',
  language: 'Voice recognition is not available for this language. You can type instead.',
  other: 'Voice input could not start. You can type instead.',
} as const

export function useVoiceRecognition(languageTag: string, onTranscript: (text: string) => void, blocked: boolean) {
  const [status, setStatus] = useState<RecognitionStatus>(voiceRecognitionProvider.isSupported() ? 'idle' : 'unsupported')
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')
  const stopRef = useRef<(() => void) | null>(null)
  const transcriptRef = useRef(onTranscript)
  const available = voiceRecognitionProvider.isSupported() && navigator.onLine && window.isSecureContext && !blocked

  useEffect(() => { transcriptRef.current = onTranscript }, [onTranscript])

  const stop = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
    setInterim('')
    setStatus(voiceRecognitionProvider.isSupported() ? 'idle' : 'unsupported')
  }, [])

  const toggle = useCallback(() => {
    if (stopRef.current) { stop(); return }
    setError('')
    if (!navigator.onLine) { setError('Voice needs internet. You can still type.'); setStatus('error'); return }
    if (!window.isSecureContext) { setError('Voice input is not available on this connection. You can type instead.'); setStatus('error'); return }
    if (!voiceRecognitionProvider.isSupported()) { setStatus('unsupported'); return }
    setStatus('listening')
    stopRef.current = voiceRecognitionProvider.listen(languageTag, {
      onInterim: setInterim,
      onFinal: (text) => { setStatus('processing'); transcriptRef.current(text) },
      onError: (kind) => { setError(messages[kind]); setStatus('error') },
      onEnd: () => { stopRef.current = null; setInterim(''); setStatus((current) => current === 'error' ? current : 'idle') },
    })
  }, [languageTag, stop])

  useEffect(() => () => {
    stopRef.current?.()
    stopRef.current = null
  }, [languageTag, blocked])
  useEffect(() => {
    const updateOnline = () => {
      if (!navigator.onLine) {
        stopRef.current?.()
        stopRef.current = null
        setInterim('')
        setStatus('error')
        setError('Voice needs internet. You can still type.')
      }
      else setStatus(voiceRecognitionProvider.isSupported() ? 'idle' : 'unsupported')
    }
    window.addEventListener('offline', updateOnline)
    window.addEventListener('online', updateOnline)
    return () => {
      window.removeEventListener('offline', updateOnline)
      window.removeEventListener('online', updateOnline)
      stopRef.current?.()
      stopRef.current = null
    }
  }, [])

  return { status, interim, error, toggle, stop, available, setError }
}
