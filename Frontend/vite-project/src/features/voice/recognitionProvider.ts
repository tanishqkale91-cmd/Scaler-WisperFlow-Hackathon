export type RecognitionStatus = 'idle' | 'listening' | 'processing' | 'error' | 'unsupported'

export interface VoiceRecognitionProvider {
  isSupported(): boolean
  listen(languageTag: string, handlers: {
    onInterim(text: string): void
    onFinal(text: string): void
    onError(error: 'permission' | 'microphone' | 'network' | 'no-speech' | 'language' | 'other'): void
    onEnd(): void
  }): () => void
}

interface SpeechRecognitionAlternativeLike { transcript: string }
interface SpeechRecognitionResultLike { isFinal: boolean; length: number; [index: number]: SpeechRecognitionAlternativeLike }
interface SpeechRecognitionEventLike { resultIndex: number; results: ArrayLike<SpeechRecognitionResultLike> }
interface SpeechRecognitionErrorEventLike { error: string }
interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
interface SpeechRecognitionConstructorLike { new(): SpeechRecognitionLike }
type SpeechWindow = Window & { SpeechRecognition?: SpeechRecognitionConstructorLike; webkitSpeechRecognition?: SpeechRecognitionConstructorLike }

export class WebSpeechRecognitionProvider implements VoiceRecognitionProvider {
  isSupported(): boolean {
    const view = window as SpeechWindow
    return Boolean(view.SpeechRecognition ?? view.webkitSpeechRecognition)
  }

  listen(languageTag: string, handlers: Parameters<VoiceRecognitionProvider['listen']>[1]): () => void {
    const view = window as SpeechWindow
    const Recognition = view.SpeechRecognition ?? view.webkitSpeechRecognition
    if (!Recognition) { handlers.onError('other'); handlers.onEnd(); return () => undefined }
    const recognition = new Recognition()
    let finalText = ''
    recognition.lang = languageTag
    recognition.interimResults = true
    recognition.continuous = false
    recognition.onresult = (event) => {
      let interim = ''
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
      if (result.isFinal) finalText += result[0].transcript
        else interim += result[0].transcript
      }
      handlers.onInterim(interim || finalText)
    }
    recognition.onerror = (event) => {
      const error = event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'permission'
        : event.error === 'audio-capture' ? 'microphone'
        : event.error === 'network' ? 'network' : event.error === 'no-speech' ? 'no-speech'
          : event.error === 'language-not-supported' ? 'language' : 'other'
      handlers.onError(error)
    }
    recognition.onend = () => {
      if (finalText.trim()) handlers.onFinal(finalText.trim())
      handlers.onEnd()
    }
    try { recognition.start() } catch { handlers.onError('other'); handlers.onEnd() }
    return () => {
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      try { recognition.abort() } catch { /* already stopped */ }
    }
  }
}

export const voiceRecognitionProvider: VoiceRecognitionProvider = new WebSpeechRecognitionProvider()
