import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../common/Button'
import { ButtonLink } from '../common/Button'
import { Icon } from '../common/Icon'
import { navigationLinks, siteCopy } from '../../content/site'
import { usePwa } from '../../pwa/PwaProvider'

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const pwa = usePwa()

  return (
    <header className="site-header">
      <div className="container navbar">
        <Link className="brand" to="/" aria-label={siteCopy.brandHomeLabel}>
          <span className="brand-mark" aria-hidden="true">
            <Icon name="offer" size={20} />
          </span>
          <span className="brand-copy">
            <span className="brand-name">{siteCopy.brandName}</span>
            <span className="brand-description">{siteCopy.productName}</span>
          </span>
        </Link>

        <Button
          variant="secondary"
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? siteCopy.menuCloseLabel : siteCopy.menuOpenLabel}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} size={21} />
        </Button>

        <div
          className={`nav-panel ${menuOpen ? 'nav-panel--open' : ''}`}
          id="primary-navigation"
        >
          <nav className="nav-links" aria-label={siteCopy.navLabel}>
            {navigationLinks.map((link) => (
              <Link
                className="nav-link"
                key={link.label}
                to={link.to}
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <ButtonLink
              className="nav-cta"
              to="/setup"
              onClick={() => setMenuOpen(false)}
            >
              {siteCopy.startLabel}
            </ButtonLink>
            {pwa.canInstall && <Button variant="secondary" type="button" onClick={() => void pwa.install()}>Install app</Button>}
          </nav>
        </div>
      </div>
    </header>
  )
}
