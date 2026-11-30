import { Link } from 'react-router-dom'
import { supportedLanguages } from '../../config/languages'
import { footerLinks, siteCopy } from '../../content/site'

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div className="footer-about" id="about">
            <Link className="brand" to="/" aria-label={siteCopy.brandHomeLabel}>
              <span className="brand-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 5h16v11H8l-4 4z" />
                  <path d="M8 9h8m-8 4h5" />
                </svg>
              </span>
              <span className="brand-copy">
                <span className="brand-name">{siteCopy.brandName}</span>
                <span className="brand-description">{siteCopy.productName}</span>
              </span>
            </Link>
            <p>
              {siteCopy.footerDescription}
            </p>
          </div>

          <div className="footer-column">
            <h2>{siteCopy.exploreLabel}</h2>
            <nav className="footer-links" aria-label={siteCopy.footerNavLabel}>
              {footerLinks.map((link) => (
                <Link className="footer-link" key={link.label} to={link.to}>
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="footer-column">
            <h2>{siteCopy.footerLanguageLabel}</h2>
            <div className="footer-languages" aria-label={siteCopy.plannedSupportedLanguagesLabel}>
              {supportedLanguages.map((language) => (
                <span className="footer-language" key={language.code} lang={language.bcp47Tag}>
                  {language.nativeName}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>{siteCopy.footerStatus}</span>
        </div>
      </div>
    </footer>
  )
}
