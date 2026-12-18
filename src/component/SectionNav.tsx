import { Link, useNavigation } from 'react-router-dom'
import type { Category } from '../content/catalog'
import { categoryLinks, mainLinks } from '../lib/navLinks'
import { normalizeRoute } from '../lib/pageRoutes'

export default function SectionNav({ category }: { category: Category }) {
  const pending = useNavigation().location?.pathname
  const pendingPath = pending && normalizeRoute(pending)
  return <div className="section-navigation">
    <nav className="nav-sub" aria-label="内容栏目">
      {mainLinks.map(link => <Link key={link.id} to={link.to}
        data-pending={pendingPath === link.to || undefined} aria-current={link.id === category.section ? 'location' : undefined}>{link.label}</Link>)}
    </nav>
    <nav className="nav-small" aria-label="文章分类">
      {categoryLinks(category.section).map(item => <Link key={item.id} to={item.path}
        data-pending={pendingPath === item.path || undefined}
        aria-current={item.id === category.id ? 'page' : undefined}>{item.label}</Link>)}
    </nav>
  </div>
}
