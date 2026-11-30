import { homeCopy } from '../../content/homepage'
import { ButtonLink } from '../common/Button'
import { Container } from '../common/Container'
import { siteCopy } from '../../content/site'

export function FinalCTA() {
  return (
    <section className="final-cta" aria-labelledby="final-cta-title">
      <Container className="final-cta-layout">
        <div>
          <h2 id="final-cta-title">{homeCopy.finalTitle}</h2>
          <p>{homeCopy.finalDescription}</p>
        </div>
        <ButtonLink to="/setup" variant="secondary">
          {siteCopy.startLabel}
        </ButtonLink>
      </Container>
    </section>
  )
}
