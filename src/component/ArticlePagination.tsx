import { Link } from 'react-router-dom'
import { getSeries, readingLink, type Article, type Category } from '../content/catalog'
import { seriesPath } from '../lib/pageRoutes'
import { points, rank } from '../lib/articleTopics'
import ArticleReturnLink from './ArticleReturnLink'
import { SeriesLink } from './ArticleSeries'

export default function ArticlePagination({ article, category }: { article: Article; category: Category }) {
  const series = article.series && getSeries(article.series.id)
  const work = category.section === 'work'
  const singles = category.articles.filter(item => item.status === 'published' && !item.series)
  const neighbors = series?.members ?? singles
  const index = neighbors.indexOf(article)
  const previous = neighbors[index - 1]
  const next = neighbors.at(index + 1)
  const end = !next && series
  const followUp = end && end.followUp && getSeries(end.followUp.id)

  const point = !work && points.find(row => row.article.path === article.path)
  const related = point ? rank({ kind: 'near', point }).slice(1) : []

  return <nav className="article-pagination" aria-label="继续阅读">
    {(previous || next) && <div className="article-neighbors" data-independent={!series && !work || undefined}>
      {previous && <SeriesLink to={readingLink(previous)} rel="prev">
        <span>{work ? '← 上一步' : '← 上一篇'}</span><strong>{previous.part ?? previous.title}</strong>
      </SeriesLink>}
      {next && <SeriesLink to={readingLink(next)} rel="next">
        <span>{work ? '下一步 →' : '下一篇 →'}</span><strong>{next.part ?? next.title}</strong>
      </SeriesLink>}
    </div>}
    {end && <div className="series-end">
      <Link to={seriesPath(category.id, end.id)}>
        {end.title} · {end.countLabel}{end.status === 'completed' && '，已完结'}
      </Link>
      {singles[0] && <Link to={singles[0].path + '/'}>
        <span>独立文章</span>{singles[0].title}<span aria-hidden="true">→</span>
      </Link>}
      {followUp && followUp.members[0] && <Link to={followUp.members[0].path + '/'}>
        <span>{end.followUp?.label}</span>{followUp.title}<span aria-hidden="true">→</span>
      </Link>}
    </div>}
    {point && related.length > 0 && <details key={point.id} className="article-related" data-knowledge-exclude="">
      <summary>相关文章 · {related.length} 篇</summary>
      {related.map(row => <Link key={row.id} to={readingLink(row.article)}>
        {row.article.title}<small>{row.reason}</small>
      </Link>)}
    </details>}
    <ArticleReturnLink category={category} footer />
  </nav>
}
