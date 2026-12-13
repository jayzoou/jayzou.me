import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigation } from 'react-router-dom'

import InteractiveCat from './InteractiveCat'
import HandwrittenName from './HandwrittenName'
import { mainLinks } from '../lib/navLinks'
import { useDetailsDismissal } from '../lib/useDetailsDismissal'
import { normalizeRoute, skillsPath } from '../lib/pageRoutes'

const NavBar = () => {
  const { pathname } = useLocation()
  const pending = useNavigation().location?.pathname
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
        <InteractiveCat size={30} className="site-brand-cat" />
        <HandwrittenName animateUnderline={pathname === '/' && animateSignature} />
      </Link>
      <nav className="site-nav" aria-label="主导航">
        <div className="site-nav-links">
          <Link to={mainLinks[0].to} data-pending={pending && normalizeRoute(pending) === mainLinks[0].to || undefined}
            aria-current={pathname.startsWith('/posts') ? 'location' : undefined}>文章</Link>
          <NavLink to={skillsPath} data-pending={pending && normalizeRoute(pending) === normalizeRoute(skillsPath) || undefined}>技能</NavLink>
          <NavLink to="/projects" data-pending={pending && normalizeRoute(pending) === '/projects' || undefined}>项目</NavLink>
          <details key={pathname} className="site-nav-more" {...more}>
            <summary>更多</summary>
            <div className="site-nav-menu">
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
