export interface SupportedLanguage {
  code: string
  englishName: string
  nativeName: string
  bcp47Tag: string
}

export const supportedLanguages = [
  { code: 'hi', englishName: 'Hindi', nativeName: 'हिन्दी', bcp47Tag: 'hi-IN' },
  { code: 'mr', englishName: 'Marathi', nativeName: 'मराठी', bcp47Tag: 'mr-IN' },
  { code: 'bn', englishName: 'Bengali', nativeName: 'বাংলা', bcp47Tag: 'bn-IN' },
  { code: 'ta', englishName: 'Tamil', nativeName: 'தமிழ்', bcp47Tag: 'ta-IN' },
  { code: 'te', englishName: 'Telugu', nativeName: 'తెలుగు', bcp47Tag: 'te-IN' },
  { code: 'en', englishName: 'English', nativeName: 'English', bcp47Tag: 'en-IN' },
] as const satisfies readonly SupportedLanguage[]

export type ApiLanguageCode = (typeof supportedLanguages)[number]['bcp47Tag']
export type InternalLanguageCode = (typeof supportedLanguages)[number]['code']

export function languageTagFor(code: string): string {
  return supportedLanguages.find((language) => language.code === code)?.bcp47Tag ?? supportedLanguages[0].bcp47Tag
}

export function apiLanguageCodeFor(code: InternalLanguageCode): ApiLanguageCode {
  return supportedLanguages.find((language) => language.code === code)?.bcp47Tag ?? supportedLanguages[0].bcp47Tag
}
