import { lazy, Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Link, Route, Routes } from 'react-router'
import { AppShell } from './components/app-shell'
import { TripsPage } from './pages/trips'
import { ActivityPage, RecoveryPage, SettingsPage, TestLabPage } from './pages/operations'
import './dashboard.css'

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 5_000 } } })
const OverviewPage = lazy(() => import('./pages/overview'))

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Suspense fallback={<p className="panel empty-state" role="status">Loading Overview…</p>}><OverviewPage /></Suspense>} />
            <Route path="trips" element={<TripsPage />} />
            <Route path="transactions" element={<ActivityPage kind="Transaction" />} />
            <Route path="replication" element={<ActivityPage kind="Replication" />} />
            <Route path="recovery" element={<RecoveryPage />} />
            <Route path="test-lab" element={<TestLabPage />} />
            <Route path="activity" element={<ActivityPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<div className="panel empty-state">Page unavailable. <Link to="/">Go to Overview</Link></div>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
