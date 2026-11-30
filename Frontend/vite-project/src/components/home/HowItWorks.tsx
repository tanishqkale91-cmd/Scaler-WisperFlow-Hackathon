import { homeCopy, homeSteps } from '../../content/homepage'
import { Card } from '../common/Card'
import { Container } from '../common/Container'
import { Icon } from '../common/Icon'
import { Section } from '../common/Section'

export function HowItWorks() {
  return (
    <Section id="how-it-works" aria-labelledby="steps-title" tone="tint">
      <Container>
        <div className="section-heading">
          <h2 id="steps-title">{homeCopy.stepsTitle}</h2>
          <p>{homeCopy.stepsDescription}</p>
        </div>
        <div className="steps-grid">
          {homeSteps.map((step, index) => (
            <Card className="step-card" key={step.title}>
              <span className="step-number" aria-label={`Step ${index + 1}`}>
                {index + 1}
              </span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </Card>
          ))}
        </div>
        <div className="confirmation-callout">
          <span className="confirmation-icon" aria-hidden="true">
            <Icon name="check" size={22} />
          </span>
          <div>
            <h3>{homeCopy.confirmationTitle}</h3>
            <p>{homeCopy.confirmationDescription}</p>
          </div>
        </div>
      </Container>
    </Section>
  )
}
