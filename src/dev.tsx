import { createRoot } from 'react-dom/client'
import { createSite } from './main'

const Site = createSite('/')
createRoot(document.getElementById('app')!).render(<Site />)
