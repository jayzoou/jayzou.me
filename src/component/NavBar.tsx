import { ArrowUpRight, Layers } from 'lucide-react'
import { useContext, useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigation } from 'react-router-dom'

import { ExploreEntry } from '../lib/explore/entry'
import InteractiveCat from './InteractiveCat'
import HandwrittenName from './HandwrittenName'
import { useDetailsDismissal } from '../lib/useDetailsDismissal'
import { articlesPath, normalizeRoute, skillsPath } from '../lib/pageRoutes'
import type { GuideActivity } from '../lib/ai/guideActivity'

const github = <a className="site-github" href="https://github.com/jayzoou" target="_blank" rel="noopener noreferrer">
  GitHub <ArrowUpRight size={15} aria-hidden />
</a>

const inspect = <><Layers size={16} aria-hidden />拆开看看</>

const NavBar = ({ activity }: { activity: GuideActivity }) => {
  const { pathname } = useLocation()
  const destination = useNavigation().location?.pathname
  const pending = destination && normalizeRoute(destination)
  const explore = useContext(ExploreEntry)
  const more = useDetailsDismissal()
  const [animateSignature, setAnimateSignature] = useState(false)

  useEffect(() => {
    if (pathname !== '/') {
      setAnimateSignature(false)
      return
    }
    try {
      if (sessionStorage.getItem('jay-signature-seen')) return
      sessionStorage.setItem('jay-signature-seen', 'true')
      setAnimateSignature(true)
    } catch {
      // The full signature is always visible when browser storage is unavailable.
    }
  }, [pathname])

  return (
    <header className="site-header">
      <a className="skip-link" href="#page-content" onClick={event => {
        const content = document.getElementById('page-content')
        if (!content || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        content.focus({ preventScroll: true })
        content.scrollIntoView({ block: 'start' })
      }}>跳到正文</a>
      <Link to="/" aria-label="Jay Zou 首页" className="site-brand">
        <InteractiveCat size={30} className="site-brand-cat" activity={activity} />
        <HandwrittenName animateUnderline={pathname === '/' && animateSignature} />
      </Link>
      <nav className="site-nav" aria-label="主导航">
        <div className="site-nav-links">
          <Link to={articlesPath} data-pending={pending === normalizeRoute(articlesPath) || undefined}
            aria-current={pathname.startsWith('/posts') ? 'location' : undefined}>文章</Link>
          <NavLink to={skillsPath} data-pending={pending === normalizeRoute(skillsPath) || undefined}>技能</NavLink>
          <NavLink to="/projects" data-pending={pending === '/projects' || undefined}>项目</NavLink>
          <Link to="/uses/" data-pending={pending === '/uses' || undefined}
            aria-current={normalizeRoute(pathname) === '/uses' ? 'page' : undefined}>在用</Link>
          <button type="button" className="site-explore" onClick={event => explore(event.currentTarget)}>
            {inspect}
          </button>
          {github}
          <details key={pathname} className="site-nav-more" {...more}>
            <summary>更多</summary>
            <div className="site-nav-menu">
              <button type="button" className="site-explore" onClick={() => {
                const menu = more.ref.current
                const summary = menu?.querySelector('summary')
                if (menu && summary) { menu.open = false; explore(summary) }
              }}>{inspect}</button>
              {github}
            </div>
          </details>
        </div>
      </nav>
    </header>
  )
}

export default NavBar
