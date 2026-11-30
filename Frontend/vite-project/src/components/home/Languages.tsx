import { supportedLanguages } from '../../config/languages'
import { homeCopy } from '../../content/homepage'
import { Card } from '../common/Card'
import { Container } from '../common/Container'
import { Section } from '../common/Section'

export function Languages() {
  return (
    <Section id="languages" aria-labelledby="languages-title" tone="tint">
      <Container>
        <div className="section-heading">
          <h2 id="languages-title">{homeCopy.languagesTitle}</h2>
          <p>{homeCopy.languagesDescription}</p>
        </div>
        <div className="language-grid">
          {supportedLanguages.map((language) => (
            <Card className="language-card" key={language.code}>
              <span className="language-native" lang={language.bcp47Tag}>
                {language.nativeName}
              </span>
              <span className="language-english">{language.englishName}</span>
            </Card>
          ))}
        </div>
        <p className="language-note">{homeCopy.languageNote}</p>
      </Container>
    </Section>
  )
}
