import { lazy, Suspense, useEffect } from 'react'
import { Toaster } from 'react-hot-toast'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AlertWatcher } from './components/AlertWatcher'
import { CoinSearch } from './components/CoinSearch'
import Home from './pages/Home'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const CoinPage = lazy(() => import('./pages/CoinPage'))
const ComparePage = lazy(() => import('./pages/ComparePage'))
const Play = lazy(() => import('./pages/Play'))
const Saved =lazy(() => import('./pages/Saved'))
const Portfolio = lazy(() => import('./pages/Portfolio'))
const Alerts = lazy(() => import('./pages/Alerts'))
const News = lazy(() => import('./pages/News'))
const NotFound = lazy(() => import('./pages/NotFound'))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<div className="min-h-dvh" />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/coin/:id" element={<CoinPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/play" element={<Play />} />
          <Route path="/saved"element={<Saved />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/latest_news" element={<News />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <CoinSearch />
      <AlertWatcher />
      <Toaster position="bottom-center" toastOptions={{ style: { background: '#171200', color: '#FFD700', borderRadius: 0, fontWeight: 700, maxWidth: 420 } }} />
    </BrowserRouter>
  )
}
