import { useContext, useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigation } from 'react-router-dom'

import { getCategory } from '../content/catalog'
import { ExploreEntry } from '../lib/explore/entry'
import InteractiveCat from './InteractiveCat'
import HandwrittenName from './HandwrittenName'
import { useDetailsDismissal } from '../lib/useDetailsDismissal'
import { normalizeRoute, skillsPath } from '../lib/pageRoutes'
import type { GuideActivity } from '../lib/ai/guideActivity'

const articlesPath = getCategory('ai').path

const NavBar = ({ activity }: { activity: GuideActivity }) => {
  const { pathname } = useLocation()
  const pending = useNavigation().location?.pathname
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
      <Link to="/" aria-label="Jay Zou 首页" className="site-brand">
        <InteractiveCat size={30} className="site-brand-cat" activity={activity} />
        <HandwrittenName animateUnderline={pathname === '/' && animateSignature} />
      </Link>
      <nav className="site-nav" aria-label="主导航">
        <div className="site-nav-links">
          <Link to={articlesPath} data-pending={pending && normalizeRoute(pending) === articlesPath || undefined}
            aria-current={pathname.startsWith('/posts') ? 'location' : undefined}>文章</Link>
          <NavLink to={skillsPath} data-pending={pending && normalizeRoute(pending) === normalizeRoute(skillsPath) || undefined}>技能</NavLink>
          <NavLink to="/projects" data-pending={pending && normalizeRoute(pending) === '/projects' || undefined}>项目</NavLink>
          <button type="button" className="site-explore" onClick={event => explore(event.currentTarget)}>
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 20 20" aria-hidden="true">
              <path d="m2 6 8-4 8 4-8 4zM2 10l8 4 8-4M2 14l8 4 8-4" strokeLinejoin="round" strokeLinecap="round" />
            </svg>拆开看看
          </button>
          <details key={pathname} className="site-nav-more" {...more}>
            <summary>更多</summary>
            <div className="site-nav-menu">
              <button type="button" className="site-explore" onClick={() => {
                const menu = more.ref.current
                const summary = menu?.querySelector('summary')
                if (menu && summary) { menu.open = false; explore(summary) }
              }}>拆开看看</button>
              <a href="https://asklol.com/" target="_blank" rel="noopener noreferrer">英雄联盟问答 <span aria-hidden="true">↗</span></a>
              <a href="https://pageignore.github.io/letjs/" target="_blank" rel="noopener noreferrer">letjs <span aria-hidden="true">↗</span></a>
              <a href="https://github.com/jayzoou" target="_blank" rel="noopener noreferrer">GitHub <span aria-hidden="true">↗</span></a>
            </div>
          </details>
        </div>
      </nav>
    </header>
  )
}

export default NavBar
