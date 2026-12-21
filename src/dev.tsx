import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createSite } from './main'

// This entry is only used by Vite's client-side dev server.
const DeskPreview = lazy(() => import('./component/DeskPreview'))

export default function DevEntry() {
  const [Page, setPage] = useState<React.ComponentType>()
  useEffect(() => {
    const preview = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
      && location.pathname === '/' && new URLSearchParams(location.search).get('desk') === 'room'
    const entry = preview ? DeskPreview : createSite('/')
    setPage(() => entry)
  }, [])
  return Page && <Suspense fallback={null}><Page /></Suspense>
}

createRoot(document.getElementById('app')!).render(<DevEntry />)
