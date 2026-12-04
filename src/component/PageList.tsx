import { Link } from 'react-router-dom'
import type { Article } from '../content/catalog'

const PageList = ({ pages }: { pages: readonly Article[] }) => {
  const published = pages.filter(page => page.status === 'published')
  const planned = pages.filter(page => page.status === 'planned')

  return <div className="page-list">
    {published.length > 0 && <ul aria-label="已发布文章">
      {published.map(page => <li key={page.path}>
        <Link to={page.path} className="article-row">
          <div>
            <h2>{page.title}</h2>
            <p className="page-description">{page.description}</p>
          </div>
          <span className="article-row-arrow" aria-hidden="true">→</span>
        </Link>
      </li>)}
    </ul>}
    {planned.length > 0 && <details className="planned-articles">
      <summary>待发布 <span>{planned.length} 篇</span></summary>
      <ul>{planned.map(page => <li key={page.path}>
        <div className="article-row"><div><h2>{page.title}</h2><p className="page-description">{page.description}</p></div></div>
      </li>)}</ul>
    </details>}
  </div>
}

export default PageList
