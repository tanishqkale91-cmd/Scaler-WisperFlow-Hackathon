export interface SpeechOutputProvider {
  isSupported(): boolean
  hasVoice(languageTag: string): boolean
  speak(text: string, languageTag: string): boolean
  cancel(): void
  subscribe(callback: () => void): () => void
}

export class BrowserSpeechOutputProvider implements SpeechOutputProvider {
  isSupported(): boolean { return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window }
  hasVoice(languageTag: string): boolean { return this.isSupported() && this.findVoice(languageTag) !== undefined }
  speak(text: string, languageTag: string): boolean {
    if (!this.isSupported()) return false
    const voice = this.findVoice(languageTag)
    if (!voice) return false
    this.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = languageTag
    window.speechSynthesis.speak(utterance)
    return true
  }
  cancel(): void { if (this.isSupported()) window.speechSynthesis.cancel() }
  subscribe(callback: () => void): () => void {
    if (!this.isSupported()) return () => undefined
    window.speechSynthesis.addEventListener('voiceschanged', callback)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', callback)
  }

  private findVoice(languageTag: string): SpeechSynthesisVoice | undefined {
    const target = normalizeLanguageTag(languageTag)
    const voices = window.speechSynthesis.getVoices()
    return voices.find((voice) => normalizeLanguageTag(voice.lang) === target)
      ?? voices.find((voice) => normalizeLanguageTag(voice.lang).split('-')[0] === target.split('-')[0])
  }
}

function normalizeLanguageTag(languageTag: string): string {
  return languageTag.toLowerCase().replace(/_/g, '-')
}

export const speechOutputProvider: SpeechOutputProvider = new BrowserSpeechOutputProvider()
