import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { SiteLayout } from './components/layout/SiteLayout'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
import { SetupPage } from './pages/SetupPage'
import { NegotiationWorkspace } from './pages/NegotiationWorkspace'
import { DealReviewPage } from './pages/DealReviewPage'
import { AgreementPage } from './pages/AgreementPage'
import { HistoryPage } from './pages/HistoryPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/setup" element={<SetupPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/negotiation/:sessionId" element={<NegotiationWorkspace />} />
          <Route path="/negotiation/:sessionId/review" element={<DealReviewPage />} />
          <Route path="/negotiation/:sessionId/agreement" element={<AgreementPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
