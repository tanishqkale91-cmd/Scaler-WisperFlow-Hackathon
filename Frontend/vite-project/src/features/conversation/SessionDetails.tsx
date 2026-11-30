import { useEffect, useState } from 'react'
import { supportedLanguages } from '../../config/languages'
import { speakerNameFor } from '../../config/speakers'
import { units } from '../../config/units'
import type { NegotiationSession } from '../../types/session'

export function SessionDetails({ session }: { session: NegotiationSession }) {
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)')
    const update = () => setIsMobile(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const buyerLanguage = supportedLanguages.find((language) => language.code === session.buyer.languageCode)
  const sellerLanguage = supportedLanguages.find((language) => language.code === session.seller.languageCode)
  const unit = units.find((item) => item.code === session.item.unit)
  return <details className="session-details-panel" open={!isMobile}>
    <summary>Session details</summary>
    <dl>
      <Detail label="Buyer" value={speakerNameFor('buyer', session.buyer.name)} />
      <Detail label="Buyer language" value={buyerLanguage ? `${buyerLanguage.nativeName} (${buyerLanguage.englishName})` : session.buyer.languageCode} />
      <Detail label="Seller" value={speakerNameFor('seller', session.seller.name)} />
      <Detail label="Seller language" value={sellerLanguage ? `${sellerLanguage.nativeName} (${sellerLanguage.englishName})` : session.seller.languageCode} />
      <Detail label="Product or service" value={session.item.product} />
      <Detail label="Quantity" value={`${session.item.quantity} ${unit?.label ?? session.item.unit}`} />
      {session.startingPrice && <Detail label="Starting price · context only" value={`₹${session.startingPrice.amount} per ${unit?.shortLabel ?? session.item.unit} · ${speakerNameFor(session.startingPrice.source, null)}`} />}
    </dl>
    <p>Shared context for this conversation. No agreement is recorded here.</p>
  </details>
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>
}
