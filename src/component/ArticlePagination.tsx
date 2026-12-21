import { Link } from 'react-router-dom'
import { getSeries, type Article, type Category } from '../content/catalog'
import ArticleReturnLink from './ArticleReturnLink'
import { SeriesLink } from './ArticleSeries'

export default function ArticlePagination({ article, category }: { article: Article; category: Category }) {
  const series = article.series && getSeries(article.series.id)
  const branch = article.experiment?.branch
  const singles = category.articles.filter(item => item.status === 'published' && !item.series)
  const neighbors = series?.members ?? (branch ? singles.filter(item => item.experiment?.branch === branch) : singles)
  const index = neighbors.indexOf(article)
  const previous = neighbors[index - 1]
  const next = neighbors.at(index + 1)
  const end = !next && series
  const followUp = end && end.followUp && getSeries(end.followUp.id)

  return <nav className="article-pagination" aria-label="继续阅读">
    {(previous || next) && <div className="article-neighbors">
      {previous && <SeriesLink to={previous.path + '/'} rel="prev">
        <span>{branch ? '← 同一分支' : '← 上一篇'}</span><strong>{previous.title}</strong>
      </SeriesLink>}
      {next && <SeriesLink to={next.path + '/'} rel="next">
        <span>{branch ? '同一分支 →' : '下一篇 →'}</span><strong>{next.title}</strong>
      </SeriesLink>}
    </div>}
    {end && <div className="series-end">
      <Link to={category.path + '/#series-' + end.id}>
        {end.title} · {end.countLabel}{end.status === 'completed' && '，已完结'}
      </Link>
      {singles[0] && <Link to={singles[0].path + '/'}>
        <span>{category.supplement ? '选读' : '独立文章'}</span>{singles[0].title}<span aria-hidden="true">→</span>
      </Link>}
      {followUp && followUp.members[0] && <Link to={followUp.members[0].path + '/'}>
        <span>{end.followUp?.label}</span>{followUp.title}<span aria-hidden="true">→</span>
      </Link>}
    </div>}
    <ArticleReturnLink categoryPath={category.path} className="article-back">返回{category.label}目录</ArticleReturnLink>
  </nav>
}
