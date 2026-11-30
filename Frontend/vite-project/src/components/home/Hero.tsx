import { homeCopy } from '../../content/homepage'
import { ButtonLink } from '../common/Button'
import { Container } from '../common/Container'
import { Icon } from '../common/Icon'
import { ProductPreview } from './ProductPreview'
import { siteCopy } from '../../content/site'

export function Hero() {
  return (
    <section className="hero" aria-labelledby="home-title">
      <Container className="hero-layout">
        <div>
          <span className="prototype-note">
            <span className="prototype-dot" aria-hidden="true" />
            {siteCopy.prototypeLabel}
          </span>
          <h1 id="home-title">{homeCopy.heroTitle}</h1>
          <p className="hero-copy">{homeCopy.heroDescription}</p>
          <div className="hero-actions">
            <ButtonLink to="/setup">
              {siteCopy.startLabel} <Icon name="arrow-right" size={18} />
            </ButtonLink>
            <a className="button button--secondary" href="#how-it-works">
              {homeCopy.seeHowLabel}
            </a>
          </div>
          <p className="hero-caption">
            <Icon name="users" size={17} />
            {homeCopy.heroCaption}
          </p>
        </div>
        <ProductPreview />
      </Container>
    </section>
  )
}
