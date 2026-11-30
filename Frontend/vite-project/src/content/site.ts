export const siteCopy = {
  brandName: 'BHASHINI',
  productName: 'Negotiation Engine',
  homeLabel: 'Home',
  howLabel: 'How it works',
  featuresLabel: 'Features',
  aboutLabel: 'About',
  footerAboutLabel: 'About the project',
  navLabel: 'Main navigation',
  footerNavLabel: 'Footer navigation',
  startLabel: 'Start Negotiation',
  skipLabel: 'Skip to content',
  prototypeLabel: 'Prototype in development',
  menuOpenLabel: 'Open navigation menu',
  menuCloseLabel: 'Close navigation menu',
  exploreLabel: 'Explore',
  plannedSupportedLanguagesLabel: 'Planned supported languages',
  footerDescription:
    'A prototype being built to help buyers and sellers understand one another across languages.',
  footerLanguageLabel: 'Planned languages',
  footerStatus: 'BHASHINI Negotiation Engine · Prototype in development',
  brandHomeLabel: 'BHASHINI Negotiation Engine home',
} as const

export const navigationLinks = [
  { label: siteCopy.homeLabel, to: '/' },
  { label: siteCopy.howLabel, to: '/#how-it-works' },
  { label: siteCopy.featuresLabel, to: '/#features' },
  { label: 'History', to: '/history' },
  { label: siteCopy.aboutLabel, to: '/#about' },
] as const

export const footerLinks = [
  { label: siteCopy.homeLabel, to: '/' },
  { label: siteCopy.howLabel, to: '/#how-it-works' },
  { label: siteCopy.featuresLabel, to: '/#features' },
  { label: 'History', to: '/history' },
  { label: siteCopy.footerAboutLabel, to: '/#about' },
] as const

export const setupCopy = {
  status: 'Prototype in development',
  title: 'Set up a negotiation',
  description: 'Add the people, languages and item you want to discuss.',
  backLabel: 'Back to home',
} as const

export const notFoundCopy = {
  title: 'This page isn’t here.',
  description: 'That address does not match a page in the BHASHINI prototype.',
  homeLabel: 'Go to home',
} as const
