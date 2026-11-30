import type { IconName } from '../components/common/Icon'

export interface HomeStep {
  title: string
  description: string
}

export interface PlannedFeature {
  title: string
  description: string
  icon: IconName
}

export const homeCopy = {
  heroTitle: 'Every language. Every deal. Understood.',
  heroDescription:
    'A negotiation assistant being designed to help buyers and sellers understand each other and keep track of their offers, together on one phone.',
  stepsTitle: 'A clearer way to reach an agreement',
  stepsDescription:
    'The planned flow keeps both people involved at every stage, from the first offer to the final review.',
  featuresTitle: 'Made for the way people negotiate',
  featuresDescription:
    'These capabilities are planned for the complete product. They are not available in this prototype yet.',
  languagesTitle: 'Start with the languages people use',
  languagesDescription:
    'The first version is planned around six languages, with room to add more over time.',
  finalTitle: 'Make every negotiation understandable.',
  finalDescription:
    'BHASHINI is being built to help people speak for themselves and reach a clearer agreement.',
  seeHowLabel: 'See How It Works',
  heroCaption: 'Designed for two people sharing one phone',
  previewTitle: 'Shared conversation',
  previewSubtitle: 'Both people take turns on one phone',
  plannedFlow: 'Planned flow',
  seller: 'Seller',
  buyer: 'Buyer',
  sellerMessage: 'Product and quantity are discussed here.',
  buyerMessage: 'The other person can reply in their language.',
  originalMessage: 'Seller · original message',
  buyerResponse: 'Buyer · response',
  reviewTermsTitle: 'Both people review the terms',
  reviewTermsDescription:
    'A deal is designed to need clear confirmation from each person.',
  previewDisclaimer: 'Illustrative preview · These features are not available yet',
  confirmationTitle: 'Both people must agree',
  confirmationDescription:
    'The product is designed so neither person’s agreement is assumed. Both sides review and confirm before a deal is final.',
  languageNote: 'More languages can be added as the product grows.',
  plannedLabel: 'Planned',
  previewAccessibleLabel: 'Illustrative preview of a planned shared-phone negotiation',
} as const

export const homeSteps: readonly HomeStep[] = [
  {
    title: 'Set the basics together',
    description:
      'Choose each person’s language, then enter the product and quantity you want to discuss.',
  },
  {
    title: 'Take turns and compare offers',
    description:
      'Take turns on one shared phone. The planned experience will show each message in the other person’s language and keep offers together.',
  },
  {
    title: 'Review before you agree',
    description:
      'Look over the deal summary together. The product is designed to wait for a clear confirmation from both people.',
  },
]

export const plannedFeatures: readonly PlannedFeature[] = [
  {
    title: 'Multilingual, voice-first conversations',
    description: 'Take turns speaking on one shared phone, with each person using their preferred language.',
    icon: 'mic',
  },
  {
    title: 'Offers and counteroffers',
    description: 'Keep each proposed term visible so both people can follow the discussion.',
    icon: 'offer',
  },
  {
    title: 'Neutral mediator',
    description: 'Carry words and terms between people without inventing new terms.',
    icon: 'handshake',
  },
  {
    title: 'Deal summary and mutual confirmation',
    description: 'Make final terms clear and ask both people to review and confirm before a deal is final.',
    icon: 'users',
  },
  {
    title: 'Designed for low connectivity',
    description: 'Keep the experience simple for places where network access may be limited.',
    icon: 'globe',
  },
  {
    title: 'Demo without API keys',
    description: 'The project is intended to run in a demo mode without requiring API keys.',
    icon: 'shield',
  },
]
