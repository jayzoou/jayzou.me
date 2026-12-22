import { prepareStorage } from './records'
import { createRoot, hydrateRoot } from 'react-dom/client'
import '../../shared/brand/tokens.css'
import './styles.css'
import { page } from './page'
import { titleFor } from './course'
import icon from '../../shared/brand/favicon.svg?url'

async function start() {
  const target = document.getElementById('root')!
  const path = location.pathname.replace(/\/?$/, '/')
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (link) link.href = icon
  document.title = titleFor(path)
  const [app] = await Promise.all([page(path), prepareStorage(path)])
  if (target.firstElementChild) hydrateRoot(target, app)
  else {
    createRoot(target).render(app)
  }
}
void start()
