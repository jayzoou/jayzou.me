import { useEffect, useRef, useState } from 'react'
import { Link, useNavigation } from 'react-router-dom'
import type { Category } from '../content/catalog'
import { categoryLinks, mainLinks } from '../lib/navLinks'
import { normalizeRoute } from '../lib/pageRoutes'

const SectionNav = ({ category }: { category: Category }) => {
  const rail = useRef<HTMLElement>(null)
  const current = useRef<HTMLAnchorElement>(null)
  const [moreBefore, setMoreBefore] = useState(false)
  const [moreAfter, setMoreAfter] = useState(false)
  const pending = useNavigation().location?.pathname
  const pendingPath = pending && normalizeRoute(pending)

  useEffect(() => {
    const nav = rail.current
    const active = current.current
    if (!nav || !active) return

    const updateEdges = () => {
      setMoreBefore(nav.scrollLeft > 1)
      setMoreAfter(nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1)
    }
    const revealCurrent = () => {
      const container = nav.getBoundingClientRect()
      const item = active.getBoundingClientRect()
      if (item.left < container.left) nav.scrollLeft -= container.left - item.left
      if (item.right > container.right) nav.scrollLeft += item.right - container.right
      updateEdges()
    }
    revealCurrent()
    const observer = new ResizeObserver(revealCurrent)
    observer.observe(nav)
    nav.addEventListener('scroll', updateEdges, { passive: true })
    return () => {
      observer.disconnect()
      nav.removeEventListener('scroll', updateEdges)
    }
  }, [category.id])

  return <div className="section-navigation">
    <nav className="nav-sub" aria-label="内容栏目">
      {mainLinks.map(link => <Link key={link.id} to={link.to}
        data-pending={pendingPath === link.to || undefined} aria-current={link.id === category.section ? 'location' : undefined}>{link.label}</Link>)}
    </nav>
    <div className="category-rail" data-more-before={moreBefore} data-more-after={moreAfter}>
      <nav className="nav-small" aria-label="文章分类" ref={rail}>
        {categoryLinks(category.section).map(item => <Link key={item.id} to={item.path}
          ref={item.id === category.id ? current : undefined} data-pending={pendingPath === item.path || undefined}
          aria-current={item.id === category.id ? 'page' : undefined}>{item.label}</Link>)}
      </nav>
    </div>
  </div>
}

export default SectionNav
