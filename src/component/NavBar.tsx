import { ArrowUpRight, Layers } from 'lucide-react'
import { useContext, useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigation } from 'react-router-dom'

import { getArticleEntry } from '../content/catalog'
import { ExploreEntry } from '../lib/explore/entry'
import InteractiveCat from './InteractiveCat'
import HandwrittenName from './HandwrittenName'
import { useLearnOrigin } from '../lib/useLearnOrigin'
import { useDetailsDismissal } from '../lib/useDetailsDismissal'
import { articlesPath, normalizeRoute, skillsPath } from '../lib/pageRoutes'
import type { GuideActivity } from '../lib/ai/guideActivity'

const NavBar = ({ activity }: { activity: GuideActivity }) => {
  const { pathname } = useLocation()
  const work = getArticleEntry(pathname)?.category.section === 'work'
  const destination = useNavigation().location?.pathname
  const pending = destination && normalizeRoute(destination)
  const explore = useContext(ExploreEntry)
  const learn = useLearnOrigin()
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
            aria-current={pathname.startsWith('/posts') && !work ? 'location' : undefined}>文章</Link>
          <Link to="/projects" data-pending={pending === '/projects' || undefined}
            aria-current={work ? 'location' : normalizeRoute(pathname) === '/projects' ? 'page' : undefined}>项目</Link>
          <NavLink to={skillsPath} data-pending={pending === normalizeRoute(skillsPath) || undefined}>技能</NavLink>
          <Link to="/uses/" data-pending={pending === '/uses' || undefined}
            aria-current={normalizeRoute(pathname) === '/uses' ? 'page' : undefined}>在用</Link>
          <details key={pathname} className="site-nav-more" {...more}>
            <summary>更多</summary>
            <div className="site-nav-menu">
              <button type="button" onClick={() => {
                const menu = more.ref.current
                const summary = menu?.querySelector('summary')
                if (menu && summary) { menu.open = false; explore(summary) }
              }}><Layers size={16} aria-hidden />本站幕后</button>
              {learn && <a href={learn + '/'} rel="noreferrer">
                <ArrowUpRight size={16} aria-hidden />学习站
              </a>}
              <a href="https://github.com/jayzoou" target="_blank" rel="noopener noreferrer">
                <ArrowUpRight size={16} aria-hidden />GitHub
              </a>
            </div>
          </details>
        </div>
      </nav>
    </header>
  )
}

export default NavBar
