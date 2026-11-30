import { homeCopy, plannedFeatures } from '../../content/homepage'
import { Card } from '../common/Card'
import { Container } from '../common/Container'
import { Icon } from '../common/Icon'
import { Section } from '../common/Section'

export function Features() {
  return (
    <Section id="features" aria-labelledby="features-title">
      <Container>
        <div className="section-heading">
          <h2 id="features-title">{homeCopy.featuresTitle}</h2>
          <p>{homeCopy.featuresDescription}</p>
        </div>
        <div className="features-grid">
          {plannedFeatures.map((feature) => (
            <Card className="feature-card" key={feature.title}>
              <span className="feature-icon" aria-hidden="true">
                <Icon name={feature.icon} size={21} />
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <span className="planned-note">{homeCopy.plannedLabel}</span>
            </Card>
          ))}
        </div>
      </Container>
    </Section>
  )
}
