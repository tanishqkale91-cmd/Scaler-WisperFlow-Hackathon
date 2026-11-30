import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Footer } from './Footer'
import { Navbar } from './Navbar'
import { siteCopy } from '../../content/site'
import { ConnectionStatus } from '../../features/offline/ConnectionStatus'

export function SiteLayout() {
  const { pathname } = useLocation()
  useEffect(() => {
    let page = 'BHASHINI Negotiation Engine'
    if (pathname === '/setup') page = 'Start a negotiation'
    else if (pathname === '/history') page = 'History'
    else if (/^\/negotiation\/[^/]+\/review$/.test(pathname)) page = 'Deal review'
    else if (/^\/negotiation\/[^/]+\/agreement$/.test(pathname)) page = 'Deal record'
    else if (/^\/negotiation\/[^/]+$/.test(pathname)) page = 'Negotiation'
    else if (pathname !== '/') page = 'Page not found'
    document.title = `${page} | BHASHINI Negotiation Engine`
  }, [pathname])

  return (
    <>
      <a className="skip-link" href="#main-content">
        {siteCopy.skipLabel}
      </a>
      <Navbar />
      <ConnectionStatus />
      <main id="main-content" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
    </>
  )
}
